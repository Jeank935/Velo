import { Injectable } from '@nestjs/common';
import { RepositorioAnalitico } from '../repositorio-analitico/repositorio-analitico.js';
import type { CodigoRol, Modulo, Usuario } from './usuario.js';

@Injectable()
export class AccesoRepository {
  constructor(private readonly db: RepositorioAnalitico) {}

  buscarPorSub(sub: string): Promise<Usuario | null> {
    return this.db.consultarUno<Usuario>(
      `SELECT u.id, u.correo, u.nombre, u.rol_codigo AS rol,
              coalesce((SELECT array_agg(rm.modulo ORDER BY rm.modulo) FROM acceso.rol_modulo rm
                        WHERE rm.rol_codigo = u.rol_codigo), '{}') AS modulos,
              coalesce((SELECT array_agg(t.provincia_codigo_dpa) FROM acceso.usuario_territorio t
                        WHERE t.usuario_id = u.id AND t.provincia_codigo_dpa IS NOT NULL), '{}') AS provincias,
              coalesce((SELECT array_agg(t.canton_codigo_dpa) FROM acceso.usuario_territorio t
                        WHERE t.usuario_id = u.id AND t.canton_codigo_dpa IS NOT NULL), '{}') AS cantones
       FROM acceso.usuario u
       WHERE u.sub_identidad = $1 AND u.activo`,
      [sub],
    );
  }

  /**
   * Primer inicio de sesión de un usuario que el Administrador registró por correo:
   * guarda el "sub" del proveedor de identidad. Solo vincula cuentas aún sin sub.
   */
  async vincularPorCorreo(sub: string, correo: string): Promise<void> {
    await this.db.consultar(
      `UPDATE acceso.usuario SET sub_identidad = $1
       WHERE lower(correo) = lower($2) AND sub_identidad IS NULL AND activo`,
      [sub, correo],
    );
  }

  matrizDeRoles() {
    return this.db.consultar<{ codigo: CodigoRol; nombre: string; modulos: Modulo[] }>(
      `SELECT r.codigo, r.nombre,
              coalesce(array_agg(rm.modulo ORDER BY rm.modulo) FILTER (WHERE rm.modulo IS NOT NULL), '{}') AS modulos
       FROM acceso.rol r LEFT JOIN acceso.rol_modulo rm ON rm.rol_codigo = r.codigo
       GROUP BY r.codigo, r.nombre
       ORDER BY array_position(ARRAY['analista','jefe','admin'], r.codigo)`,
    );
  }

  async registrarAuditoria(usuarioId: number | null, accion: string, filtros: unknown, resultado: number) {
    await this.db.consultar(
      'INSERT INTO acceso.auditoria (usuario_id, accion, filtros, resultado) VALUES ($1, $2, $3, $4)',
      [usuarioId, accion, filtros, resultado],
    );
  }
}
