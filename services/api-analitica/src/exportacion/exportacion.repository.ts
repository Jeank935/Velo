import { Injectable } from '@nestjs/common';
import { condicionTerritorio, Parametros } from '../comun/sql.js';
import { periodoAFecha, type Filtros } from '../comun/filtros.js';
import type { Usuario } from '../api-gateway/usuario.js';
import { RepositorioAnalitico } from '../repositorio-analitico/repositorio-analitico.js';

@Injectable()
export class ExportacionRepository {
  constructor(private readonly db: RepositorioAnalitico) {}

  bodegas(filtros: Filtros, usuario: Usuario) {
    const params = new Parametros();
    return this.db.consultar<Record<string, unknown>>(
      `SELECT b.id AS "ID", d.razon_social AS "Distribuidor", b.nombre AS "Bodega",
              pr.nombre AS "Provincia", ca.nombre AS "Canton",
              b.activa AS "Activa", b.bloqueada AS "Bloqueada",
              round(ST_Y(b.geom)::numeric, 6) AS "Latitud", round(ST_X(b.geom)::numeric, 6) AS "Longitud",
              coalesce(sum(c.consumido), 0) AS "Cilindros_consumidos",
              coalesce(sum(c.consumido * p.peso_kg), 0) AS "Kg_consumidos"
       FROM comercial.bodega b
       JOIN comercial.distribuidor d ON d.id = b.distribuidor_id
       LEFT JOIN territorio.provincia pr ON pr.codigo_dpa = b.provincia_codigo_dpa
       LEFT JOIN territorio.canton ca ON ca.codigo_dpa = b.canton_codigo_dpa
       LEFT JOIN comercial.cupo_mensual c
              ON c.bodega_id = b.id
             AND c.periodo = coalesce(${params.p(periodoAFecha(filtros.periodo))}::date, (SELECT max(periodo) FROM comercial.cupo_mensual))
             AND (${params.p(filtros.producto ?? null)}::text IS NULL OR c.producto_id = ${params.p(filtros.producto ?? null)})
       LEFT JOIN comercial.producto p ON p.id = c.producto_id
       WHERE d.empresa_id = 'emp_lojagas'
         AND ${condicionTerritorio('b', usuario, params)}
         AND (${params.p(filtros.provincia ?? null)}::text IS NULL OR b.provincia_codigo_dpa = ${params.p(filtros.provincia ?? null)})
         AND (${params.p(filtros.canton ?? null)}::text IS NULL OR b.canton_codigo_dpa = ${params.p(filtros.canton ?? null)})
       GROUP BY b.id, d.razon_social, pr.nombre, ca.nombre
       ORDER BY d.razon_social, b.nombre`,
      params.valores,
    );
  }
}
