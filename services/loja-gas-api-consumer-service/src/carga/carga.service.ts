import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import pg from 'pg';
import type { Entorno } from '../config/configuracion.js';
import type { Lote } from '../validacion/lote.js';

pg.types.setTypeParser(pg.types.builtins.INT8, (valor) => Number(valor));

export interface ResultadoCarga {
  insertados: number;
  actualizados: number;
}

type Consultar = <T extends pg.QueryResultRow>(sql: string, parametros?: unknown[]) => Promise<T[]>;

/** Escribe un lote validado en BaseDatosAnalitica. Todo el lote entra en una transacción. */
@Injectable()
export class CargaService implements OnModuleDestroy {
  private readonly logger = new Logger(CargaService.name);
  private pool: pg.Pool | null = null;

  constructor(private readonly config: ConfigService<Entorno, true>) {}

  private conexion(): pg.Pool {
    const url = this.config.get('DATABASE_URL', { infer: true });
    if (!url) throw new Error('Falta DATABASE_URL para escribir en la base');
    return (this.pool ??= new pg.Pool({ connectionString: url, max: 2 }));
  }

  async iniciar(disparadaPor: string): Promise<number> {
    const { rows } = await this.conexion().query<{ id: number }>(
      `INSERT INTO operacion.sincronizacion (fuente, disparada_por) VALUES ('odoo', $1) RETURNING id`,
      [disparadaPor],
    );
    return rows[0].id;
  }

  async finalizar(id: number, estado: 'completada' | 'con_errores' | 'fallida', datos: { leidos: number; insertados: number; actualizados: number; rechazados: number; mensaje: string | null }) {
    await this.conexion().query(
      `UPDATE operacion.sincronizacion
       SET fin = now(), estado = $2, leidos = $3, insertados = $4, actualizados = $5, rechazados = $6, mensaje = $7
       WHERE id = $1`,
      [id, estado, datos.leidos, datos.insertados, datos.actualizados, datos.rechazados, datos.mensaje],
    );
  }

  async cargar(lote: Lote, sincronizacionId: number): Promise<ResultadoCarga> {
    const cliente = await this.conexion().connect();
    const consultar: Consultar = async (sql, parametros = []) => (await cliente.query(sql, parametros)).rows;
    try {
      await cliente.query('BEGIN');
      const resultado = await this.escribir(consultar, lote, sincronizacionId);
      await cliente.query('COMMIT');
      return resultado;
    } catch (error) {
      await cliente.query('ROLLBACK');
      throw error;
    } finally {
      cliente.release();
    }
  }

  /** Recalcula las vistas de indicadores con los datos recién cargados. */
  async refrescarVistas() {
    for (const vista of ['analitica.mv_oferta_canton_producto', 'analitica.mv_indicador_canton']) {
      await this.conexion().query(`REFRESH MATERIALIZED VIEW ${vista}`);
    }
  }

  private async escribir(consultar: Consultar, lote: Lote, sincronizacionId: number): Promise<ResultadoCarga> {
    const json = (filas: unknown[]) => JSON.stringify(filas);
    const contar = (filas: { insertado: boolean }[]) => ({
      insertados: filas.filter((f) => f.insertado).length,
      actualizados: filas.filter((f) => !f.insertado).length,
    });

    await consultar(
      `INSERT INTO comercial.empresa (id, nombre, tipo)
       SELECT x.id, x.nombre, x.tipo FROM jsonb_to_recordset($1::jsonb) AS x(id text, nombre text, tipo text)
       ON CONFLICT (id) DO UPDATE SET nombre = excluded.nombre, tipo = excluded.tipo`,
      [json(lote.empresas)],
    );

    await consultar(
      `INSERT INTO comercial.planta (id, empresa_id, nombre, localidad, geom, distancia_km, tiempo_horas, fuente)
       SELECT x.id, x."empresaId", x.nombre, x.localidad, ST_SetSRID(ST_MakePoint(x.lon, x.lat), 4326), x."distanciaKm", x."tiempoHoras", 'kml_plantas'
       FROM jsonb_to_recordset($1::jsonb) AS x(id text, "empresaId" text, nombre text, localidad text, lon float8, lat float8, "distanciaKm" numeric, "tiempoHoras" numeric)
       ON CONFLICT (id) DO UPDATE SET empresa_id = excluded.empresa_id, nombre = excluded.nombre, localidad = excluded.localidad,
         geom = excluded.geom, distancia_km = excluded.distancia_km, tiempo_horas = excluded.tiempo_horas`,
      [json(lote.plantas.map(({ punto, ...p }) => ({ ...p, lon: punto.lon, lat: punto.lat })))],
    );

    const distribuidores = await consultar<{ insertado: boolean }>(
      `INSERT INTO comercial.distribuidor (id, empresa_id, empresa_fuente, ruc, razon_social, odoo_id_cliente, estado_cartera, fuente, actualizado_en)
       SELECT x.id, x."empresaId", x."empresaFuente", x.ruc, x."razonSocial", x."odooIdCliente", x."estadoCartera", x.fuente, now()
       FROM jsonb_to_recordset($1::jsonb) AS x(id text, "empresaId" text, "empresaFuente" text, ruc text, "razonSocial" text, "odooIdCliente" text, "estadoCartera" text, fuente text)
       ON CONFLICT (id) DO UPDATE SET empresa_id = excluded.empresa_id, empresa_fuente = excluded.empresa_fuente, ruc = excluded.ruc,
         razon_social = excluded.razon_social, odoo_id_cliente = excluded.odoo_id_cliente, estado_cartera = excluded.estado_cartera, actualizado_en = now()
       RETURNING (xmax = 0) AS insertado`,
      [json(lote.distribuidores)],
    );

    // Si la fuente no trae coordenadas, se conserva la ubicación que se geocodificó o corrigió a mano.
    const bodegas = await consultar<{ insertado: boolean }>(
      `INSERT INTO comercial.bodega (id, distribuidor_id, nombre, direccion, codigo, tipo_distribuidor, activa, bloqueada, geom, geom_origen, actualizado_en)
       SELECT x.id, x."distribuidorId", x.nombre, x.direccion, x.codigo, x.tipo, x.activa, x.bloqueada,
              CASE WHEN x.lon IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint(x.lon, x.lat), 4326) END, x.origen, now()
       FROM jsonb_to_recordset($1::jsonb) AS x(id text, "distribuidorId" text, nombre text, direccion text, codigo text, tipo text,
                                               activa boolean, bloqueada boolean, lon float8, lat float8, origen text)
       ON CONFLICT (id) DO UPDATE SET distribuidor_id = excluded.distribuidor_id, nombre = excluded.nombre, direccion = excluded.direccion,
         codigo = excluded.codigo, tipo_distribuidor = excluded.tipo_distribuidor, activa = excluded.activa, bloqueada = excluded.bloqueada,
         geom = CASE WHEN excluded.geom IS NULL AND comercial.bodega.geom_origen IN ('geocodificada', 'manual') THEN comercial.bodega.geom ELSE excluded.geom END,
         geom_origen = CASE WHEN excluded.geom IS NULL AND comercial.bodega.geom_origen IN ('geocodificada', 'manual') THEN comercial.bodega.geom_origen ELSE excluded.geom_origen END,
         actualizado_en = now()
       RETURNING (xmax = 0) AS insertado`,
      [json(lote.bodegas.map(({ punto, ...b }) => ({ ...b, lon: punto?.lon ?? null, lat: punto?.lat ?? null })))],
    );

    // Provincia, cantón y parroquia por punto en polígono.
    await consultar(
      `UPDATE comercial.bodega b SET
         provincia_codigo_dpa = (SELECT p.codigo_dpa FROM territorio.provincia p WHERE ST_Contains(p.geom, b.geom) LIMIT 1),
         canton_codigo_dpa    = (SELECT c.codigo_dpa FROM territorio.canton c WHERE ST_Contains(c.geom, b.geom) LIMIT 1),
         parroquia_codigo_dpa = (SELECT q.codigo_dpa FROM territorio.parroquia q WHERE ST_Contains(q.geom, b.geom) LIMIT 1)
       WHERE b.id = ANY($1::text[])`,
      [lote.bodegas.map((b) => b.id)],
    );

    await consultar(
      `INSERT INTO comercial.producto (id, codigo, nombre, segmento, peso_kg)
       SELECT x.id, x.codigo, x.nombre, x.segmento, x."pesoKg" FROM jsonb_to_recordset($1::jsonb) AS x(id text, codigo text, nombre text, segmento text, "pesoKg" numeric)
       ON CONFLICT (id) DO UPDATE SET codigo = excluded.codigo, nombre = excluded.nombre, segmento = excluded.segmento, peso_kg = excluded.peso_kg`,
      [json(lote.productos)],
    );

    let cupos: { insertado: boolean }[] = [];
    if (lote.periodo) {
      cupos = await consultar<{ insertado: boolean }>(
        `INSERT INTO comercial.cupo_mensual (bodega_id, producto_id, periodo, tipo, asignado, consumido, disponible, inicial, ajuste, sincronizacion_id)
         SELECT x."bodegaId", x."productoId", $2::date, x.tipo, x.asignado, x.consumido, x.disponible, x.inicial, x.ajuste, $3
         FROM jsonb_to_recordset($1::jsonb) AS x("bodegaId" text, "productoId" text, tipo text, asignado int, consumido int, disponible int, inicial int, ajuste int)
         ON CONFLICT (bodega_id, producto_id, periodo) DO UPDATE SET tipo = excluded.tipo, asignado = excluded.asignado, consumido = excluded.consumido,
           disponible = excluded.disponible, inicial = excluded.inicial, ajuste = excluded.ajuste, sincronizacion_id = excluded.sincronizacion_id
         RETURNING (xmax = 0) AS insertado`,
        [json(lote.cupos), lote.periodo, sincronizacionId],
      );
    } else if (lote.cupos.length) {
      this.logger.warn('Odoo no informó el período: no se cargan los cupos');
    }

    // Una incidencia ya registrada (en cualquier estado) no se repite en cada sincronización.
    await consultar(
      `INSERT INTO operacion.incidencia_calidad (entidad, entidad_id, tipo, detalle, estado, sincronizacion_id, revisada_en)
       SELECT x.entidad, x."entidadId", x.tipo, x.detalle, x.estado, $2, CASE WHEN x.estado = 'corregida' THEN now() END
       FROM jsonb_to_recordset($1::jsonb) AS x(entidad text, "entidadId" text, tipo text, detalle jsonb, estado text)
       WHERE NOT EXISTS (SELECT 1 FROM operacion.incidencia_calidad i
                         WHERE i.entidad = x.entidad AND i.entidad_id = x."entidadId" AND i.tipo = x.tipo)`,
      [json(lote.incidencias), sincronizacionId],
    );

    // Bodegas propias con coordenadas que no caen en ninguna provincia del ámbito.
    await consultar(
      `INSERT INTO operacion.incidencia_calidad (entidad, entidad_id, tipo, detalle, sincronizacion_id)
       SELECT 'bodega', b.id, 'fuera_de_region', jsonb_build_object('latitud', ST_Y(b.geom), 'longitud', ST_X(b.geom)), $1
       FROM comercial.bodega b JOIN comercial.distribuidor d ON d.id = b.distribuidor_id
       WHERE d.empresa_id = 'emp_lojagas' AND b.geom IS NOT NULL AND b.provincia_codigo_dpa IS NULL
         AND NOT EXISTS (SELECT 1 FROM operacion.incidencia_calidad i WHERE i.entidad = 'bodega' AND i.entidad_id = b.id AND i.tipo = 'fuera_de_region')`,
      [sincronizacionId],
    );

    // Cierra lo que la fuente ya resolvió.
    await consultar(
      `UPDATE operacion.incidencia_calidad i SET estado = 'corregida', revisada_en = now()
       FROM comercial.bodega b
       WHERE i.estado = 'pendiente' AND i.entidad = 'bodega' AND i.entidad_id = b.id
         AND ((i.tipo IN ('sin_coordenadas', 'coordenada_fuera_de_rango') AND b.geom IS NOT NULL)
           OR (i.tipo = 'fuera_de_region' AND b.provincia_codigo_dpa IS NOT NULL))`,
    );

    const total = [contar(distribuidores), contar(bodegas), contar(cupos)];
    return {
      insertados: total.reduce((a, t) => a + t.insertados, 0),
      actualizados: total.reduce((a, t) => a + t.actualizados, 0),
    };
  }

  async onModuleDestroy() {
    await this.pool?.end();
  }
}
