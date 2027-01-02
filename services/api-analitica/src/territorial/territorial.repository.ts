import { Injectable } from '@nestjs/common';
import { condicionTerritorio, Parametros } from '../comun/sql.js';
import { periodoAFecha, type Filtros } from '../comun/filtros.js';
import type { Usuario } from '../api-gateway/usuario.js';
import { RepositorioAnalitico } from '../repositorio-analitico/repositorio-analitico.js';

export interface PresenciaProvincia {
  codigo: string;
  nombre: string;
  bodegasLojagas: number;
  bodegasCompetencia: number;
}

export interface IndicadorCanton {
  codigo: string;
  provincia: string;
  nombre: string;
  periodo: string;
  hogares: number;
  bodegasLojagas: number;
  bodegasCompetencia: number;
  kgConsumidos: number;
  cobertura: number | null;
  brecha: number | null;
  demanda: number | null;
}

@Injectable()
export class TerritorialRepository {
  constructor(private readonly db: RepositorioAnalitico) {}

  presenciaPorProvincia(filtros: Filtros, usuario: Usuario | null) {
    const params = new Parametros();
    return this.db.consultar<PresenciaProvincia>(
      `SELECT p.codigo_dpa AS codigo, p.nombre,
              count(b.id) FILTER (WHERE d.empresa_id = 'emp_lojagas' AND b.activa AND NOT b.bloqueada) AS "bodegasLojagas",
              count(b.id) FILTER (WHERE d.empresa_id IS DISTINCT FROM 'emp_lojagas') AS "bodegasCompetencia"
       FROM territorio.provincia p
       LEFT JOIN comercial.bodega b
              ON b.provincia_codigo_dpa = p.codigo_dpa
             AND ${condicionTerritorio('b', usuario, params)}
             AND (${params.p(filtros.canton ?? null)}::text IS NULL OR b.canton_codigo_dpa = ${params.p(filtros.canton ?? null)})
       LEFT JOIN comercial.distribuidor d ON d.id = b.distribuidor_id
       WHERE ${params.p(filtros.provincia ?? null)}::text IS NULL OR p.codigo_dpa = ${params.p(filtros.provincia ?? null)}
       GROUP BY p.codigo_dpa, p.nombre
       ORDER BY p.nombre`,
      params.valores,
    );
  }

  indicadoresPorCanton(filtros: Filtros, usuario: Usuario | null) {
    const params = new Parametros();
    const territorio =
      !usuario || (usuario.provincias.length === 0 && usuario.cantones.length === 0)
        ? 'true'
        : `(i.provincia_codigo_dpa = ANY(${params.p(usuario.provincias)}::text[])
            OR i.canton_codigo_dpa = ANY(${params.p(usuario.cantones)}::text[]))`;
    const periodo = params.p(periodoAFecha(filtros.periodo));
    return this.db.consultar<IndicadorCanton>(
      `SELECT i.canton_codigo_dpa AS codigo, i.provincia_codigo_dpa AS provincia, i.nombre,
              to_char(i.periodo, 'YYYY-MM') AS periodo, i.hogares,
              i.bodegas_lojagas AS "bodegasLojagas", i.bodegas_competencia AS "bodegasCompetencia",
              i.kg_consumidos AS "kgConsumidos", i.cobertura, i.brecha, i.demanda
       FROM analitica.mv_indicador_canton i
       WHERE i.periodo = coalesce(${periodo}::date, (SELECT max(periodo) FROM analitica.mv_indicador_canton))
         AND ${territorio}
         AND (${params.p(filtros.provincia ?? null)}::text IS NULL OR i.provincia_codigo_dpa = ${params.p(filtros.provincia ?? null)})
         AND (${params.p(filtros.canton ?? null)}::text IS NULL OR i.canton_codigo_dpa = ${params.p(filtros.canton ?? null)})
       ORDER BY i.brecha DESC NULLS LAST, i.nombre`,
      params.valores,
    );
  }

  /** Bodegas que no se pueden ubicar en el mapa regional (M2 de v7). */
  excepcionesGeograficas(usuario: Usuario | null) {
    const params = new Parametros();
    return this.db.consultarUno<{ sinUbicacion: number; fueraDeRegion: number }>(
      `SELECT count(*) FILTER (WHERE b.geom IS NULL) AS "sinUbicacion",
              count(*) FILTER (WHERE b.geom IS NOT NULL AND b.provincia_codigo_dpa IS NULL) AS "fueraDeRegion"
       FROM comercial.bodega b
       JOIN comercial.distribuidor d ON d.id = b.distribuidor_id
       WHERE d.empresa_id = 'emp_lojagas' AND ${condicionTerritorio('b', usuario, params)}`,
      params.valores,
    );
  }
}
