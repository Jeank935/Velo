import { Injectable } from '@nestjs/common';
import { RepositorioAnalitico } from '../repositorio-analitico/repositorio-analitico.js';
import type { CodigoRol } from './usuario.js';

export interface UsuarioAdministrado {
  id: number;
  correo: string;
  nombre: string;
  rol: CodigoRol;
  activo: boolean;
  vinculado: boolean; // ya inició sesión al menos una vez con el proveedor de identidad
  creadoEn: string;
  ultimoAcceso: string | null;
  provincias: string[];
  cantones: string[];
}

export interface DatosUsuario {
  correo: string;
  nombre: string;
  rol: CodigoRol;
  provincias: string[];
  cantones: string[];
}

export interface CambiosUsuario {
  nombre?: string;
  rol?: CodigoRol;
  activo?: boolean;
  provincias?: string[];
  cantones?: string[];
}

const COLUMNAS = `u.id, u.correo, u.nombre, u.rol_codigo AS rol, u.activo,
  u.sub_identidad IS NOT NULL AS vinculado, u.creado_en AS "creadoEn",
  (SELECT max(a.ocurrida_en) FROM acceso.auditoria a WHERE a.usuario_id = u.id) AS "ultimoAcceso",
  coalesce((SELECT array_agg(t.provincia_codigo_dpa ORDER BY 1) FROM acceso.usuario_territorio t
            WHERE t.usuario_id = u.id AND t.provincia_codigo_dpa IS NOT NULL), '{}') AS provincias,
  coalesce((SELECT array_agg(t.canton_codigo_dpa ORDER BY 1) FROM acceso.usuario_territorio t
            WHERE t.usuario_id = u.id AND t.canton_codigo_dpa IS NOT NULL), '{}') AS cantones`;

const BORRAR_TERRITORIO = 'DELETE FROM acceso.usuario_territorio WHERE usuario_id = $1';
const INSERTAR_TERRITORIO = `
  INSERT INTO acceso.usuario_territorio (usuario_id, provincia_codigo_dpa, canton_codigo_dpa)
  SELECT $1::bigint, p, NULL FROM unnest($2::text[]) p
  UNION ALL
  SELECT $1::bigint, NULL, c FROM unnest($3::text[]) c`;

@Injectable()
export class UsuariosRepository {
  constructor(private readonly db: RepositorioAnalitico) {}

  listar() {
    return this.db.consultar<UsuarioAdministrado>(`SELECT ${COLUMNAS} FROM acceso.usuario u ORDER BY u.nombre`);
  }

  buscar(id: number) {
    return this.db.consultarUno<UsuarioAdministrado>(`SELECT ${COLUMNAS} FROM acceso.usuario u WHERE u.id = $1`, [id]);
  }

  /** Lanza el error 23505 de PostgreSQL si el correo ya existe. */
  async crear(datos: DatosUsuario): Promise<number> {
    return this.db.transaccion(async (consultar) => {
      const [{ id }] = await consultar<{ id: number }>(
        'INSERT INTO acceso.usuario (correo, nombre, rol_codigo) VALUES ($1, $2, $3) RETURNING id',
        [datos.correo, datos.nombre, datos.rol],
      );
      await consultar(INSERTAR_TERRITORIO, [id, datos.provincias, datos.cantones]);
      return id;
    });
  }

  /** Devuelve false si el usuario no existe. */
  async actualizar(id: number, cambios: CambiosUsuario): Promise<boolean> {
    return this.db.transaccion(async (consultar) => {
      const filas = await consultar(
        `UPDATE acceso.usuario
         SET nombre = coalesce($2, nombre), rol_codigo = coalesce($3, rol_codigo), activo = coalesce($4, activo)
         WHERE id = $1 RETURNING id`,
        [id, cambios.nombre ?? null, cambios.rol ?? null, cambios.activo ?? null],
      );
      if (filas.length === 0) return false;
      if (cambios.provincias || cambios.cantones) {
        const [actual] = await consultar<{ provincias: string[]; cantones: string[] }>(
          `SELECT coalesce(array_agg(provincia_codigo_dpa) FILTER (WHERE provincia_codigo_dpa IS NOT NULL), '{}') AS provincias,
                  coalesce(array_agg(canton_codigo_dpa) FILTER (WHERE canton_codigo_dpa IS NOT NULL), '{}') AS cantones
           FROM acceso.usuario_territorio WHERE usuario_id = $1`,
          [id],
        );
        await consultar(BORRAR_TERRITORIO, [id]);
        await consultar(INSERTAR_TERRITORIO, [id, cambios.provincias ?? actual.provincias, cambios.cantones ?? actual.cantones]);
      }
      return true;
    });
  }
}
