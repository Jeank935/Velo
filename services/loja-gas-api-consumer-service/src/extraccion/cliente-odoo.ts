import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFile } from 'node:fs/promises';
import type { Entorno } from '../config/configuracion.js';
import type { ErrorOdoo, ExtraccionOdoo, PaginaDistribuidores, RecursosOdoo, RespuestaRecursos } from './tipos-fuente.js';

const pausa = (ms: number) => new Promise((resolver) => setTimeout(resolver, ms));
const TAMANO_PAGINA = 200;
const INTENTOS = 3;

/** Cliente de solo lectura de la API de Loja Gas. Nunca registra la clave. */
@Injectable()
export class ClienteOdoo {
  private readonly logger = new Logger(ClienteOdoo.name);
  private readonly base: string;
  private readonly clave: string;
  private readonly pausaMs: number;

  constructor(private readonly config: ConfigService<Entorno, true>) {
    this.base = config.get('ODOO_API_URL', { infer: true }).replace(/\/$/, '');
    this.clave = config.get('ODOO_API_KEY', { infer: true });
    this.pausaMs = config.get('ODOO_PAUSA_MS', { infer: true });
  }

  async extraer(): Promise<ExtraccionOdoo> {
    const codigos = await this.leerCodigos();
    const listado: { ruc: string; razonSocial: string }[] = [];
    let fechaCorte: string | null = null;
    for (let desde = 0; ; ) {
      const pagina = await this.pedir<PaginaDistribuidores>('/distribuidores', { limite: String(TAMANO_PAGINA), desde: String(desde) });
      if (!pagina.ok) throw new Error(`El listado de distribuidores respondió ${pagina.estado}: ${pagina.cuerpo.error ?? ''}`);
      fechaCorte ??= pagina.cuerpo.fechaCorte ?? null;
      listado.push(...pagina.cuerpo.datos);
      desde += pagina.cuerpo.datos.length;
      if (pagina.cuerpo.datos.length === 0 || desde >= pagina.cuerpo.total) break;
    }

    const vistos = new Set<string>();
    const duplicados: string[] = [];
    const unicos = listado.filter(({ ruc }) => {
      if (vistos.has(ruc)) return duplicados.push(ruc), false;
      return vistos.add(ruc), true;
    });
    this.logger.log(`${unicos.length} distribuidores en el listado (${duplicados.length} filas repetidas)`);

    const respuestas: RespuestaRecursos[] = [];
    for (const { ruc, razonSocial } of unicos) {
      const r = await this.pedir<RecursosOdoo>(`/distribuidores/${encodeURIComponent(ruc)}/recursos`, codigos.has(ruc) ? { codigo: codigos.get(ruc)! } : {});
      respuestas.push(r.ok ? { ruc, razonSocial, ok: true, datos: r.cuerpo } : { ruc, razonSocial, ok: false, estado: r.estado, error: r.cuerpo });
    }
    return { fechaCorte, listados: listado.length, duplicados, respuestas };
  }

  private async pedir<T>(ruta: string, parametros: Record<string, string>): Promise<{ ok: true; cuerpo: T } | { ok: false; estado: number; cuerpo: ErrorOdoo }> {
    const url = new URL(this.base + ruta);
    url.search = new URLSearchParams(parametros).toString();
    for (let intento = 1; ; intento++) {
      await pausa(this.pausaMs);
      try {
        const respuesta = await fetch(url, {
          headers: { Authorization: `Bearer ${this.clave}`, Accept: 'application/json' },
          signal: AbortSignal.timeout(30_000),
        });
        if (respuesta.status === 429 && intento < INTENTOS) {
          this.logger.warn('Límite de peticiones por minuto alcanzado; se espera 61 s');
          await pausa(61_000);
          continue;
        }
        const cuerpo = (await respuesta.json().catch(() => ({ error: 'Respuesta no JSON' }))) as T & ErrorOdoo;
        return respuesta.ok ? { ok: true, cuerpo } : { ok: false, estado: respuesta.status, cuerpo };
      } catch (error) {
        if (intento >= INTENTOS) throw new Error(`Sin conexión con la API de Odoo (${ruta}): ${(error as Error).message}`);
        await pausa(2_000 * intento);
      }
    }
  }

  private async leerCodigos(): Promise<Map<string, string>> {
    const ruta = this.config.get('ODOO_CODIGOS_CLIENTE', { infer: true });
    if (!ruta) return new Map();
    const texto = await readFile(ruta, 'utf8');
    return new Map(
      texto
        .split(/\r?\n/)
        .map((linea) => linea.split(',').map((x) => x.trim()))
        .filter(([ruc, codigo]) => ruc && codigo && ruc.toLowerCase() !== 'ruc')
        .map(([ruc, codigo]) => [ruc, /^\d{1,4}$/.test(codigo) ? codigo.padStart(5, '0') : codigo]),
    );
  }
}
