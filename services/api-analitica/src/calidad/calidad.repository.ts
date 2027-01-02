import { Injectable } from '@nestjs/common';
import { RepositorioAnalitico } from '../repositorio-analitico/repositorio-analitico.js';

export const ESTADOS_INCIDENCIA = ['pendiente', 'corregida', 'revisada', 'descartada'] as const;
export type EstadoIncidencia = (typeof ESTADOS_INCIDENCIA)[number];

export interface Incidencia {
  id: number;
  entidad: string;
  entidadId: string;
  tipo: string;
  detalle: unknown;
  estado: EstadoIncidencia;
  creadaEn: string;
  revisadaPor: string | null;
  revisadaEn: string | null;
}

const COLUMNAS_INCIDENCIA = `i.id, i.entidad, i.entidad_id AS "entidadId", i.tipo, i.detalle, i.estado,
  i.creada_en AS "creadaEn", u.nombre AS "revisadaPor", i.revisada_en AS "revisadaEn"`;

@Injectable()
export class CalidadRepository {
  constructor(private readonly db: RepositorioAnalitico) {}

  resumen() {
    return this.db.consultar<{ tipo: string; estado: EstadoIncidencia; casos: number }>(
      `SELECT tipo, estado, count(*) AS casos
       FROM operacion.incidencia_calidad
       GROUP BY tipo, estado
       ORDER BY tipo, estado`,
    );
  }

  listar(estado: EstadoIncidencia | undefined, limite: number, despues: number | undefined) {
    return this.db.consultar<Incidencia>(
      `SELECT ${COLUMNAS_INCIDENCIA}
       FROM operacion.incidencia_calidad i
       LEFT JOIN acceso.usuario u ON u.id = i.revisada_por
       WHERE ($1::text IS NULL OR i.estado = $1)
         AND ($2::bigint IS NULL OR i.id > $2)
       ORDER BY i.id
       LIMIT $3`,
      [estado ?? null, despues ?? null, limite + 1],
    );
  }

  /** Solo cambia incidencias pendientes: dos revisiones a la vez no se pisan. */
  revisar(id: number, estado: Exclude<EstadoIncidencia, 'pendiente'>, usuarioId: number) {
    return this.db.consultarUno<Incidencia>(
      `WITH actualizada AS (
         UPDATE operacion.incidencia_calidad
         SET estado = $2, revisada_por = $3, revisada_en = now()
         WHERE id = $1 AND estado = 'pendiente'
         RETURNING *
       )
       SELECT ${COLUMNAS_INCIDENCIA} FROM actualizada i LEFT JOIN acceso.usuario u ON u.id = i.revisada_por`,
      [id, estado, usuarioId],
    );
  }

  existe(id: number) {
    return this.db.consultarUno<{ estado: EstadoIncidencia }>(
      'SELECT estado FROM operacion.incidencia_calidad WHERE id = $1',
      [id],
    );
  }

  sincronizaciones(limite: number) {
    return this.db.consultar(
      `SELECT id, fuente, disparada_por AS "disparadaPor", inicio, fin, estado,
              leidos, insertados, actualizados, rechazados, mensaje
       FROM operacion.sincronizacion
       ORDER BY inicio DESC
       LIMIT $1`,
      [limite],
    );
  }
}
