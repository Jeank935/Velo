import { ConflictException, Injectable, Logger, NotFoundException, type OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Entorno } from '../config/configuracion.js';
import { GeocodificacionRepository, type Trabajo } from './geocodificacion.repository.js';

// Política de uso de Nominatim: máximo 1 petición por segundo.
const PAUSA_MS = 1100;
// Recuadro de Loja y Zamora Chinchipe (oeste, norte, este, sur).
const RECUADRO_REGION = '-80.5,-3.3,-78.3,-5.1';

const pausa = (ms: number) => new Promise((resolver) => setTimeout(resolver, ms));
const normalizar = (texto: string) => texto.normalize('NFC').replace(/\s+/g, ' ').trim().toUpperCase();

@Injectable()
export class GeocodificacionService implements OnApplicationBootstrap {
  private readonly logger = new Logger(GeocodificacionService.name);

  constructor(
    private readonly repositorio: GeocodificacionRepository,
    private readonly config: ConfigService<Entorno, true>,
  ) {}

  async onApplicationBootstrap() {
    await this.repositorio.cerrarInterrumpidos();
  }

  async crear(usuarioId: number): Promise<Trabajo> {
    const trabajo = await this.repositorio.crear(usuarioId);
    if (!trabajo) throw new ConflictException('Ya hay un trabajo de geocodificación en curso');
    void this.procesar(trabajo.id);
    return trabajo;
  }

  async buscar(id: number): Promise<Trabajo> {
    const trabajo = await this.repositorio.buscar(id);
    if (!trabajo) throw new NotFoundException('Trabajo no encontrado');
    return trabajo;
  }

  private async procesar(id: number) {
    try {
      await this.repositorio.marcar(id, 'en_curso');
      let ubicadas = 0;
      let sinUbicar = 0;
      for (const bodega of await this.repositorio.pendientes()) {
        const punto = await this.ubicar(bodega.direccion);
        if (punto) {
          await this.repositorio.ubicarBodega(bodega.id, punto);
          ubicadas++;
        } else {
          sinUbicar++;
        }
        await this.repositorio.avance(id, ubicadas, sinUbicar);
      }
      await this.repositorio.marcar(id, 'completado');
    } catch (error) {
      this.logger.error(`Falló el trabajo de geocodificación ${id}`, error);
      await this.repositorio.marcar(id, 'fallido').catch(() => undefined);
    }
  }

  private async ubicar(direccionOriginal: string): Promise<{ lon: number; lat: number } | null> {
    const direccion = normalizar(direccionOriginal);
    const guardada = await this.repositorio.enCache(direccion);
    if (guardada) return guardada.lon === null || guardada.lat === null ? null : { lon: guardada.lon, lat: guardada.lat };

    await pausa(PAUSA_MS);
    const url = new URL('/search', this.config.get('NOMINATIM_URL', { infer: true }));
    url.search = new URLSearchParams({
      q: `${direccionOriginal}, Ecuador`,
      format: 'jsonv2',
      limit: '1',
      countrycodes: 'ec',
      viewbox: RECUADRO_REGION,
      bounded: '1',
    }).toString();
    const respuesta = await fetch(url, {
      headers: { 'User-Agent': this.config.get('NOMINATIM_USER_AGENT', { infer: true }) },
      signal: AbortSignal.timeout(10_000),
    });
    if (!respuesta.ok) throw new Error(`Nominatim respondió ${respuesta.status}`);
    const [resultado] = (await respuesta.json()) as { lat: string; lon: string }[];
    const punto = resultado ? { lon: Number(resultado.lon), lat: Number(resultado.lat) } : null;
    await this.repositorio.guardarEnCache(direccion, punto);
    return punto;
  }
}
