import { Injectable } from '@nestjs/common';
import { condicionTerritorio, Parametros } from '../comun/sql.js';
import { periodoAFecha, type Filtros } from '../comun/filtros.js';
import type { Usuario } from '../api-gateway/usuario.js';
import { RepositorioAnalitico } from '../repositorio-analitico/repositorio-analitico.js';

export interface ResumenEjecutivo {
  corte: string | null;
  distribuidores: number;
  bodegas: number;
  bodegasActivas: number;
  bodegasEnMapa: number;
  competidores: number;
  plantas: number;
}

export interface CupoProducto {
  productoId: string;
  producto: string;
  segmento: string;
  asignado: number;
  consumido: number;
  disponible: number;
  kgConsumidos: number;
}

@Injectable()
export class RendimientoRepository {
  constructor(private readonly db: RepositorioAnalitico) {}

  resumen(filtros: Filtros, usuario: Usuario | null) {
    const params = new Parametros();
    const territorio = condicionTerritorio('b', usuario, params);
    const provincia = () => params.p(filtros.provincia ?? null);
    return this.db.consultarUno<ResumenEjecutivo>(
      `WITH visibles AS (
         SELECT b.*, d.empresa_id
         FROM comercial.bodega b JOIN comercial.distribuidor d ON d.id = b.distribuidor_id
         WHERE ${territorio}
           AND (${provincia()}::text IS NULL OR b.provincia_codigo_dpa = ${provincia()})
       )
       SELECT (SELECT max(fin) FROM operacion.sincronizacion WHERE fuente = 'odoo' AND estado <> 'fallida') AS corte,
              count(DISTINCT distribuidor_id) FILTER (WHERE empresa_id = 'emp_lojagas') AS distribuidores,
              count(*) FILTER (WHERE empresa_id = 'emp_lojagas') AS bodegas,
              count(*) FILTER (WHERE empresa_id = 'emp_lojagas' AND activa AND NOT bloqueada) AS "bodegasActivas",
              count(*) FILTER (WHERE empresa_id = 'emp_lojagas' AND provincia_codigo_dpa IS NOT NULL) AS "bodegasEnMapa",
              count(*) FILTER (WHERE empresa_id IS DISTINCT FROM 'emp_lojagas') AS competidores,
              (SELECT count(*) FROM comercial.planta) AS plantas
       FROM visibles`,
      params.valores,
    );
  }

  cuposPorProducto(filtros: Filtros, usuario: Usuario | null) {
    const params = new Parametros();
    return this.db.consultar<CupoProducto>(
      `SELECT p.id AS "productoId", p.nombre AS producto, p.segmento,
              sum(c.asignado) AS asignado, sum(c.consumido) AS consumido, sum(c.disponible) AS disponible,
              sum(c.consumido * p.peso_kg) AS "kgConsumidos"
       FROM comercial.cupo_mensual c
       JOIN comercial.producto p ON p.id = c.producto_id
       JOIN comercial.bodega b ON b.id = c.bodega_id
       WHERE c.periodo = coalesce(${params.p(periodoAFecha(filtros.periodo))}::date, (SELECT max(periodo) FROM comercial.cupo_mensual))
         AND ${condicionTerritorio('b', usuario, params)}
         AND (${params.p(filtros.provincia ?? null)}::text IS NULL OR b.provincia_codigo_dpa = ${params.p(filtros.provincia ?? null)})
         AND (${params.p(filtros.canton ?? null)}::text IS NULL OR b.canton_codigo_dpa = ${params.p(filtros.canton ?? null)})
         AND (${params.p(filtros.producto ?? null)}::text IS NULL OR p.id = ${params.p(filtros.producto ?? null)})
       GROUP BY p.id, p.nombre, p.segmento
       ORDER BY "kgConsumidos" DESC`,
      params.valores,
    );
  }

  async opcionesDeFiltro() {
    const [provincias, cantones, productos, periodos] = await Promise.all([
      this.db.consultar<{ codigo: string; nombre: string }>(
        'SELECT codigo_dpa AS codigo, nombre FROM territorio.provincia ORDER BY nombre',
      ),
      this.db.consultar<{ codigo: string; nombre: string; provincia: string }>(
        'SELECT codigo_dpa AS codigo, nombre, provincia_codigo_dpa AS provincia FROM territorio.canton ORDER BY nombre',
      ),
      this.db.consultar<{ id: string; nombre: string; segmento: string; pesoKg: number }>(
        'SELECT id, nombre, segmento, peso_kg AS "pesoKg" FROM comercial.producto ORDER BY nombre',
      ),
      this.db.consultar<{ periodo: string }>(
        `SELECT DISTINCT to_char(periodo, 'YYYY-MM') AS periodo FROM comercial.cupo_mensual ORDER BY periodo DESC`,
      ),
    ]);
    return { provincias, cantones, productos, periodos: periodos.map((p) => p.periodo) };
  }
}
