import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import pg from 'pg';
import type { Entorno } from '../config/configuracion.js';

// bigint (int8) y numeric llegan como texto desde pg. Los conteos y sumas de esta
// API caben en un number, así que se convierten al leer.
pg.types.setTypeParser(pg.types.builtins.INT8, (valor) => Number(valor));
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (valor) => Number(valor));

/**
 * Acceso SQL y PostGIS de ApiAnalitica. Solo consultas parametrizadas: los
 * valores van siempre en `parametros`, nunca concatenados en el texto.
 */
@Injectable()
export class RepositorioAnalitico implements OnModuleDestroy {
  private readonly pool: pg.Pool;

  constructor(config: ConfigService<Entorno, true>) {
    this.pool = new pg.Pool({ connectionString: config.get('DATABASE_URL', { infer: true }), max: 10 });
  }

  async consultar<T extends pg.QueryResultRow>(sql: string, parametros: unknown[] = []): Promise<T[]> {
    const resultado = await this.pool.query<T>(sql, parametros);
    return resultado.rows;
  }

  async consultarUno<T extends pg.QueryResultRow>(sql: string, parametros: unknown[] = []): Promise<T | null> {
    const filas = await this.consultar<T>(sql, parametros);
    return filas[0] ?? null;
  }

  /** Ejecuta varias consultas en una transacción: todas se confirman o ninguna. */
  async transaccion<T>(trabajo: (consultar: <F extends pg.QueryResultRow>(sql: string, parametros?: unknown[]) => Promise<F[]>) => Promise<T>): Promise<T> {
    const cliente = await this.pool.connect();
    try {
      await cliente.query('BEGIN');
      const resultado = await trabajo(async (sql, parametros = []) => (await cliente.query(sql, parametros)).rows);
      await cliente.query('COMMIT');
      return resultado;
    } catch (error) {
      await cliente.query('ROLLBACK');
      throw error;
    } finally {
      cliente.release();
    }
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}
