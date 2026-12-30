import { Injectable } from '@nestjs/common';
import { periodoAFecha, type Filtros } from '../comun/filtros.js';
import { Parametros } from '../comun/sql.js';
import type { Usuario } from '../api-gateway/usuario.js';
import { RepositorioAnalitico } from '../repositorio-analitico/repositorio-analitico.js';

export interface Recomendacion {
  id: number;
  canton: string;
  nombre: string;
  periodo: string;
  tipo: string;
  brecha: number;
  demanda: number;
  puntajeBase: number;
  puntoSugerido: unknown;
  motivo: string;
  versionModelo: string;
}

@Injectable()
export class RecomendacionesRepository {
  constructor(private readonly db: RepositorioAnalitico) {}

  listar(filtros: Filtros, usuario: Usuario | null) {
    const params = new Parametros();
    const territorio =
      !usuario || (usuario.provincias.length === 0 && usuario.cantones.length === 0)
        ? 'true'
        : `(c.provincia_codigo_dpa = ANY(${params.p(usuario.provincias)}::text[])
            OR c.codigo_dpa = ANY(${params.p(usuario.cantones)}::text[]))`;
    return this.db.consultar<Recomendacion>(
      `SELECT r.id, r.canton_codigo_dpa AS canton, c.nombre, to_char(r.periodo, 'YYYY-MM') AS periodo, r.tipo,
              r.brecha, r.demanda, r.puntaje_base AS "puntajeBase",
              ST_AsGeoJSON(r.punto_sugerido, 5)::json AS "puntoSugerido",
              r.motivo, r.version_modelo AS "versionModelo"
       FROM analitica.recomendacion r
       JOIN territorio.canton c ON c.codigo_dpa = r.canton_codigo_dpa
       WHERE r.periodo = coalesce(${params.p(periodoAFecha(filtros.periodo))}::date, (SELECT max(periodo) FROM analitica.recomendacion))
         AND ${territorio}
         AND (${params.p(filtros.provincia ?? null)}::text IS NULL OR c.provincia_codigo_dpa = ${params.p(filtros.provincia ?? null)})
       ORDER BY r.puntaje_base DESC`,
      params.valores,
    );
  }
}
