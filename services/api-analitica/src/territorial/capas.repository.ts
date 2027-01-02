import { Injectable } from '@nestjs/common';
import { condicionTerritorio, Parametros } from '../comun/sql.js';
import type { Filtros } from '../comun/filtros.js';
import type { Usuario } from '../api-gateway/usuario.js';
import { RepositorioAnalitico } from '../repositorio-analitico/repositorio-analitico.js';

export const CAPAS = ['bodegas', 'competencia', 'plantas', 'provincias', 'cantones'] as const;
export type Capa = (typeof CAPAS)[number];

export interface ColeccionGeoJson {
  type: 'FeatureCollection';
  features: unknown[];
}

// Polígonos simplificados para el visor (≈ 100 m) con 5 decimales.
const SIMPLIFICACION = 0.001;

/** Capas GeoJSON para fuentes `geojson` de MapLibre. Coordenadas en WGS84. */
@Injectable()
export class CapasRepository {
  constructor(private readonly db: RepositorioAnalitico) {}

  async obtener(capa: Capa, filtros: Filtros, usuario: Usuario | null): Promise<ColeccionGeoJson> {
    const params = new Parametros();
    const sql = this.consulta(capa, filtros, usuario, params);
    const fila = await this.db.consultarUno<{ coleccion: ColeccionGeoJson }>(
      `SELECT json_build_object('type', 'FeatureCollection',
                                'features', coalesce(json_agg(f.feature), '[]'::json)) AS coleccion
       FROM (${sql}) f`,
      params.valores,
    );
    return fila!.coleccion;
  }

  private consulta(capa: Capa, filtros: Filtros, usuario: Usuario | null, params: Parametros): string {
    const feature = (geom: string, propiedades: string) =>
      `json_build_object('type', 'Feature', 'geometry', ST_AsGeoJSON(${geom}, 5)::json, 'properties', json_build_object(${propiedades})) AS feature`;
    const provincia = () => params.p(filtros.provincia ?? null);
    const canton = () => params.p(filtros.canton ?? null);

    switch (capa) {
      case 'bodegas':
      case 'competencia': {
        const empresa = capa === 'bodegas' ? `d.empresa_id = 'emp_lojagas'` : `d.empresa_id IS DISTINCT FROM 'emp_lojagas'`;
        return `SELECT ${feature(
          'b.geom',
          `'id', b.id, 'nombre', b.nombre, 'empresa', coalesce(e.nombre, d.empresa_fuente),
           'distribuidorId', d.id, 'activa', b.activa, 'bloqueada', b.bloqueada,
           'provincia', b.provincia_codigo_dpa, 'canton', b.canton_codigo_dpa`,
        )}
        FROM comercial.bodega b
        JOIN comercial.distribuidor d ON d.id = b.distribuidor_id
        LEFT JOIN comercial.empresa e ON e.id = d.empresa_id
        WHERE b.geom IS NOT NULL AND ${empresa}
          AND ${condicionTerritorio('b', usuario, params)}
          AND (${provincia()}::text IS NULL OR b.provincia_codigo_dpa = ${provincia()})
          AND (${canton()}::text IS NULL OR b.canton_codigo_dpa = ${canton()})`;
      }
      case 'plantas':
        return `SELECT ${feature(
          'pl.geom',
          `'id', pl.id, 'nombre', pl.nombre, 'empresa', e.nombre, 'propia', e.tipo = 'propia',
           'distanciaKm', pl.distancia_km, 'tiempoHoras', pl.tiempo_horas`,
        )}
        FROM comercial.planta pl JOIN comercial.empresa e ON e.id = pl.empresa_id`;
      case 'provincias':
        return `SELECT ${feature(`ST_SimplifyPreserveTopology(p.geom, ${SIMPLIFICACION})`, `'codigo', p.codigo_dpa, 'nombre', p.nombre`)}
        FROM territorio.provincia p
        WHERE ${provincia()}::text IS NULL OR p.codigo_dpa = ${provincia()}`;
      case 'cantones':
        return `SELECT ${feature(
          `ST_SimplifyPreserveTopology(c.geom, ${SIMPLIFICACION})`,
          `'codigo', c.codigo_dpa, 'nombre', c.nombre, 'provincia', c.provincia_codigo_dpa`,
        )}
        FROM territorio.canton c
        WHERE (${provincia()}::text IS NULL OR c.provincia_codigo_dpa = ${provincia()})
          AND (${canton()}::text IS NULL OR c.codigo_dpa = ${canton()})`;
    }
  }
}
