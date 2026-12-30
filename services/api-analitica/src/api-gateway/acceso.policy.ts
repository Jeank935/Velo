import { Policy } from '@nestjs/authorization';
import type { Modulo, Usuario } from './usuario.js';

/**
 * Permisos por módulo del dashboard (acceso.rol_modulo). Sin token no hay
 * módulos: toda ruta de módulo responde 401.
 */
@Policy()
export class AccesoPolicy {
  verModulo(usuario: Usuario | null, modulo: Modulo) {
    return usuario?.modulos.includes(modulo) ?? false;
  }

  /** Acciones del Administrador del sistema: geocodificar y gestionar usuarios. */
  administrar(usuario: Usuario | null) {
    return usuario?.rol === 'admin';
  }

  /** Revisar incidencias de calidad (CU-1.3). */
  revisarCalidad(usuario: Usuario | null) {
    return usuario?.rol === 'admin';
  }

  /** Exportar datos requiere sesión. */
  exportar(usuario: Usuario | null) {
    return usuario !== null;
  }
}
