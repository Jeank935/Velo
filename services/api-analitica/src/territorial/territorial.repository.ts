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

  bodegasVisibles(filtros: Filtros, usuario: Usuario) {
    const params = new Parametros();
    return this.db.consultar(
      `SELECT b.id AS "idBodega", b.nombre AS bodega, b.direccion, b.codigo AS "codigoBodega",
              b.activa, b.bloqueada, b.tipo_distribuidor AS "tipoDistribuidor",
              d.id AS "idCliente", d.razon_social AS "razonSocial",
              CASE WHEN ${params.p(usuario.rol)} = 'jefe' THEN d.ruc
                   ELSE left(d.ruc, 4) || '•••••' || right(d.ruc, 4) END AS ruc,
              d.estado_cartera AS "estadoCartera", p.nombre AS province, t.nombre AS "cantonHint",
              ST_Y(b.geom) AS latitud, ST_X(b.geom) AS longitud,
              coalesce(q.cupos, '[]'::json) AS cupos
       FROM comercial.bodega b
       JOIN comercial.distribuidor d ON d.id = b.distribuidor_id
       LEFT JOIN territorio.provincia p ON p.codigo_dpa = b.provincia_codigo_dpa
       LEFT JOIN territorio.canton t ON t.codigo_dpa = b.canton_codigo_dpa
       LEFT JOIN LATERAL (
         SELECT json_agg(json_build_object(
           'idProducto', pr.id, 'codigo', coalesce(pr.codigo, pr.id), 'producto', pr.nombre,
           'tipo', c.tipo, 'asignado', c.asignado, 'consumido', c.consumido,
           'disponible', c.disponible, 'inicial', c.inicial, 'ajuste', c.ajuste,
           'concilia', c.asignado - c.consumido = c.disponible
         ) ORDER BY pr.id) AS cupos
         FROM comercial.cupo_mensual c JOIN comercial.producto pr ON pr.id = c.producto_id
         WHERE c.bodega_id = b.id AND c.periodo = coalesce(${params.p(periodoAFecha(filtros.periodo))}::date,
           (SELECT max(periodo) FROM comercial.cupo_mensual))
       ) q ON true
       WHERE d.empresa_id = 'emp_lojagas' AND ${condicionTerritorio('b', usuario, params)}
         AND (${params.p(filtros.provincia ?? null)}::text IS NULL OR b.provincia_codigo_dpa = ${params.p(filtros.provincia ?? null)})
         AND (${params.p(filtros.canton ?? null)}::text IS NULL OR b.canton_codigo_dpa = ${params.p(filtros.canton ?? null)})
       ORDER BY b.id`,
      params.valores,
    );
  }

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
