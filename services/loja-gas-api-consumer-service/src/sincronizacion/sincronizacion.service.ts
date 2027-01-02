import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CargaService } from '../carga/carga.service.js';
import { ArchivosKml } from '../extraccion/archivos-kml.js';
import { ClienteOdoo } from '../extraccion/cliente-odoo.js';
import type { Lote } from '../validacion/lote.js';
import { validar } from '../validacion/validar.js';

export interface Resumen {
  estado: 'completada' | 'con_errores' | 'fallida' | 'prueba';
  distribuidores: number;
  bodegas: number;
  productos: number;
  cupos: number;
  plantas: number;
  incidencias: Record<string, number>;
  rechazados: number;
}

/** Orquesta Extracción → Validación → Carga y deja constancia en operacion.sincronizacion. */
@Injectable()
export class SincronizacionService {
  private readonly logger = new Logger(SincronizacionService.name);
  private enCurso = false;

  constructor(
    private readonly odoo: ClienteOdoo,
    private readonly kml: ArchivosKml,
    private readonly carga: CargaService,
  ) {}

  // Se programa solo cuando la app arranca sin --una-vez (ScheduleModule registrado).
  @Cron(process.env.SYNC_CRON ?? '0 5 * * * *', { name: 'sincronizacion', waitForCompletion: true, timeZone: 'America/Guayaquil' })
  async programada() {
    try {
      await this.ejecutar({ escribir: true, disparadaPor: 'programada' });
    } catch {
      // Ya quedó registrada como fallida en la bitácora.
    }
  }

  async ejecutar({ escribir, disparadaPor }: { escribir: boolean; disparadaPor: string }): Promise<Resumen> {
    if (this.enCurso) throw new Error('Ya hay una sincronización en curso');
    this.enCurso = true;
    let id: number | null = null;
    try {
      if (escribir) id = await this.carga.iniciar(disparadaPor);
      this.logger.log('Extracción: API de Odoo y archivos de competencia');
      const [odoo, kml] = await Promise.all([this.odoo.extraer(), this.kml.extraer()]);
      const lote = validar(odoo, kml);
      const resumen = resumir(lote);
      this.logger.log(`Validación: ${JSON.stringify(resumen)}`);
      if (!escribir) return { ...resumen, estado: 'prueba' };

      const { insertados, actualizados } = await this.carga.cargar(lote, id!);
      await this.carga.refrescarVistas();
      const estado = lote.resumen.rechazados > 0 ? 'con_errores' : 'completada';
      const mensaje = lote.resumen.rechazados > 0 ? `${lote.resumen.rechazados} distribuidores sin detalle; revisa la bandeja de calidad` : null;
      await this.carga.finalizar(id!, estado, { leidos: lote.resumen.leidos, insertados, actualizados, rechazados: lote.resumen.rechazados, mensaje });
      this.logger.log(`Carga ${estado}: ${insertados} insertados, ${actualizados} actualizados`);
      return { ...resumen, estado };
    } catch (error) {
      this.logger.error(`Sincronización fallida: ${(error as Error).message}`);
      if (id !== null) {
        await this.carga
          .finalizar(id, 'fallida', { leidos: 0, insertados: 0, actualizados: 0, rechazados: 0, mensaje: (error as Error).message.slice(0, 500) })
          .catch(() => undefined);
      }
      throw error;
    } finally {
      this.enCurso = false;
    }
  }
}

function resumir(lote: Lote): Omit<Resumen, 'estado'> {
  const incidencias: Record<string, number> = {};
  for (const i of lote.incidencias) incidencias[`${i.tipo}/${i.estado}`] = (incidencias[`${i.tipo}/${i.estado}`] ?? 0) + 1;
  return {
    distribuidores: lote.distribuidores.length,
    bodegas: lote.bodegas.length,
    productos: lote.productos.length,
    cupos: lote.cupos.length,
    plantas: lote.plantas.length,
    incidencias,
    rechazados: lote.resumen.rechazados,
  };
}
