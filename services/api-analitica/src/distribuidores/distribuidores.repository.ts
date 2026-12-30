import { Injectable } from '@nestjs/common';
import { condicionTerritorio, Parametros } from '../comun/sql.js';
import { periodoAFecha, type Filtros } from '../comun/filtros.js';
import type { Usuario } from '../api-gateway/usuario.js';
import { RepositorioAnalitico } from '../repositorio-analitico/repositorio-analitico.js';

export interface DistribuidorResumen {
  id: string;
  razonSocial: string;
  estadoCartera: string | null;
  bodegas: number;
  bodegasActivas: number;
  cilindrosConsumidos: number;
  kgConsumidos: number;
}

export interface Bodega {
  id: string;
  nombre: string;
  tipo: string | null;
  activa: boolean;
  bloqueada: boolean;
  provincia: string | null;
  canton: string | null;
  latitud: number | null;
  longitud: number | null;
}

export interface CupoBodega {
  bodegaId: string;
  productoId: string;
  producto: string;
  tipo: string;
  asignado: number;
  consumido: number;
  disponible: number;
  kgConsumidos: number;
}

/** Solo distribuidores de Lojagas; la competencia se consulta como capa del mapa. */
@Injectable()
export class DistribuidoresRepository {
  constructor(private readonly db: RepositorioAnalitico) {}

  listar(filtros: Filtros, usuario: Usuario | null, limite: number, despues?: string) {
    const params = new Parametros();
    const periodo = params.p(periodoAFecha(filtros.periodo));
    return this.db.consultar<DistribuidorResumen>(
      `SELECT d.id, d.razon_social AS "razonSocial", d.estado_cartera AS "estadoCartera",
              count(DISTINCT b.id) AS bodegas,
              count(DISTINCT b.id) FILTER (WHERE b.activa AND NOT b.bloqueada) AS "bodegasActivas",
              coalesce(sum(c.consumido), 0) AS "cilindrosConsumidos",
              coalesce(sum(c.consumido * p.peso_kg), 0) AS "kgConsumidos"
       FROM comercial.distribuidor d
       JOIN comercial.bodega b ON b.distribuidor_id = d.id
       LEFT JOIN comercial.cupo_mensual c
              ON c.bodega_id = b.id
             AND c.periodo = coalesce(${periodo}::date, (SELECT max(periodo) FROM comercial.cupo_mensual))
             AND (${params.p(filtros.producto ?? null)}::text IS NULL OR c.producto_id = ${params.p(filtros.producto ?? null)})
       LEFT JOIN comercial.producto p ON p.id = c.producto_id
       WHERE d.empresa_id = 'emp_lojagas'
         AND ${condicionTerritorio('b', usuario, params)}
         AND (${params.p(filtros.provincia ?? null)}::text IS NULL OR b.provincia_codigo_dpa = ${params.p(filtros.provincia ?? null)})
         AND (${params.p(filtros.canton ?? null)}::text IS NULL OR b.canton_codigo_dpa = ${params.p(filtros.canton ?? null)})
         AND (${params.p(despues ?? null)}::text IS NULL OR d.id > ${params.p(despues ?? null)})
       GROUP BY d.id
       ORDER BY d.id
       LIMIT ${params.p(limite + 1)}`,
      params.valores,
    );
  }

  buscar(id: string, usuario: Usuario | null) {
    const params = new Parametros();
    return this.db.consultarUno<{ id: string; razonSocial: string; estadoCartera: string | null; actualizadoEn: string }>(
      `SELECT d.id, d.razon_social AS "razonSocial", d.estado_cartera AS "estadoCartera", d.actualizado_en AS "actualizadoEn"
       FROM comercial.distribuidor d
       WHERE d.id = ${params.p(id)} AND d.empresa_id = 'emp_lojagas'
         AND EXISTS (SELECT 1 FROM comercial.bodega b WHERE b.distribuidor_id = d.id AND ${condicionTerritorio('b', usuario, params)})`,
      params.valores,
    );
  }

  bodegas(distribuidorId: string, usuario: Usuario | null) {
    const params = new Parametros();
    return this.db.consultar<Bodega>(
      `SELECT b.id, b.nombre, b.tipo_distribuidor AS tipo, b.activa, b.bloqueada,
              b.provincia_codigo_dpa AS provincia, b.canton_codigo_dpa AS canton,
              ST_Y(b.geom) AS latitud, ST_X(b.geom) AS longitud
       FROM comercial.bodega b
       WHERE b.distribuidor_id = ${params.p(distribuidorId)} AND ${condicionTerritorio('b', usuario, params)}
       ORDER BY b.nombre`,
      params.valores,
    );
  }

  cupos(distribuidorId: string, periodo: string | undefined, usuario: Usuario | null) {
    const params = new Parametros();
    return this.db.consultar<CupoBodega>(
      `SELECT c.bodega_id AS "bodegaId", c.producto_id AS "productoId", p.nombre AS producto, c.tipo,
              c.asignado, c.consumido, c.disponible, c.consumido * p.peso_kg AS "kgConsumidos"
       FROM comercial.cupo_mensual c
       JOIN comercial.bodega b ON b.id = c.bodega_id
       JOIN comercial.producto p ON p.id = c.producto_id
       WHERE b.distribuidor_id = ${params.p(distribuidorId)}
         AND c.periodo = coalesce(${params.p(periodoAFecha(periodo))}::date, (SELECT max(periodo) FROM comercial.cupo_mensual))
         AND ${condicionTerritorio('b', usuario, params)}
       ORDER BY c.bodega_id, p.nombre`,
      params.valores,
    );
  }
}
