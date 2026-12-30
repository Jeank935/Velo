import { Injectable } from '@nestjs/common';
import { RepositorioAnalitico } from '../repositorio-analitico/repositorio-analitico.js';

export interface Trabajo {
  id: number;
  estado: 'pendiente' | 'en_curso' | 'completado' | 'fallido';
  creadoEn: string;
  terminadoEn: string | null;
  total: number;
  ubicadas: number;
  sinUbicar: number;
}

const COLUMNAS_TRABAJO = `id, estado, creado_en AS "creadoEn", terminado_en AS "terminadoEn",
  total, ubicadas, sin_ubicar AS "sinUbicar"`;

@Injectable()
export class GeocodificacionRepository {
  constructor(private readonly db: RepositorioAnalitico) {}

  /** Crea el trabajo solo si no hay otro abierto (una sola cola contra Nominatim). */
  crear(usuarioId: number) {
    return this.db.consultarUno<Trabajo>(
      `INSERT INTO operacion.geocodificacion_trabajo (creado_por, total)
       SELECT $1, (SELECT count(*) FROM comercial.bodega b JOIN comercial.distribuidor d ON d.id = b.distribuidor_id
                   WHERE d.empresa_id = 'emp_lojagas' AND b.geom IS NULL AND b.direccion IS NOT NULL)
       WHERE NOT EXISTS (SELECT 1 FROM operacion.geocodificacion_trabajo WHERE estado IN ('pendiente', 'en_curso'))
       RETURNING ${COLUMNAS_TRABAJO}`,
      [usuarioId],
    );
  }

  buscar(id: number) {
    return this.db.consultarUno<Trabajo>(
      `SELECT ${COLUMNAS_TRABAJO} FROM operacion.geocodificacion_trabajo WHERE id = $1`,
      [id],
    );
  }

  marcar(id: number, estado: Trabajo['estado']) {
    return this.db.consultar(
      `UPDATE operacion.geocodificacion_trabajo
       SET estado = $2, terminado_en = CASE WHEN $2 IN ('completado', 'fallido') THEN now() END
       WHERE id = $1`,
      [id, estado],
    );
  }

  /** Trabajos que quedaron abiertos si la app se detuvo a mitad de camino. */
  cerrarInterrumpidos() {
    return this.db.consultar(
      `UPDATE operacion.geocodificacion_trabajo SET estado = 'fallido', terminado_en = now()
       WHERE estado IN ('pendiente', 'en_curso')`,
    );
  }

  pendientes() {
    return this.db.consultar<{ id: string; direccion: string }>(
      `SELECT b.id, b.direccion
       FROM comercial.bodega b JOIN comercial.distribuidor d ON d.id = b.distribuidor_id
       WHERE d.empresa_id = 'emp_lojagas' AND b.geom IS NULL AND b.direccion IS NOT NULL
       ORDER BY b.id`,
    );
  }

  enCache(direccion: string) {
    return this.db.consultarUno<{ lon: number | null; lat: number | null }>(
      `SELECT ST_X(geom) AS lon, ST_Y(geom) AS lat FROM operacion.geocodificacion_cache WHERE direccion_normalizada = $1`,
      [direccion],
    );
  }

  guardarEnCache(direccion: string, punto: { lon: number; lat: number } | null) {
    return this.db.consultar(
      `INSERT INTO operacion.geocodificacion_cache (direccion_normalizada, geom)
       VALUES ($1, CASE WHEN $2::float8 IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint($2, $3), 4326) END)
       ON CONFLICT (direccion_normalizada) DO UPDATE SET geom = excluded.geom, consultada_en = now()`,
      [direccion, punto?.lon ?? null, punto?.lat ?? null],
    );
  }

  /** Guarda la ubicación, asigna provincia y cantón, y cierra la incidencia de la bodega. */
  ubicarBodega(bodegaId: string, punto: { lon: number; lat: number }) {
    return this.db.consultar(
      `WITH ubicada AS (
         UPDATE comercial.bodega b
         SET geom = ST_SetSRID(ST_MakePoint($2, $3), 4326),
             geom_origen = 'geocodificada',
             provincia_codigo_dpa = (SELECT codigo_dpa FROM territorio.provincia p WHERE ST_Contains(p.geom, ST_SetSRID(ST_MakePoint($2, $3), 4326))),
             canton_codigo_dpa = (SELECT codigo_dpa FROM territorio.canton c WHERE ST_Contains(c.geom, ST_SetSRID(ST_MakePoint($2, $3), 4326))),
             actualizado_en = now()
         WHERE b.id = $1 AND b.geom IS NULL
         RETURNING b.id
       )
       UPDATE operacion.incidencia_calidad SET estado = 'corregida', revisada_en = now()
       WHERE entidad = 'bodega' AND entidad_id IN (SELECT id FROM ubicada) AND estado = 'pendiente'
         AND tipo IN ('sin_coordenadas', 'coordenada_fuera_de_rango')`,
      [bodegaId, punto.lon, punto.lat],
    );
  }

  avance(id: number, ubicadas: number, sinUbicar: number) {
    return this.db.consultar(
      'UPDATE operacion.geocodificacion_trabajo SET ubicadas = $2, sin_ubicar = $3 WHERE id = $1',
      [id, ubicadas, sinUbicar],
    );
  }
}
