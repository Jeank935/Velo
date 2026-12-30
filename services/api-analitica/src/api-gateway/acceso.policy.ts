import { Policy } from '@nestjs/authorization';
import { AccesoRepository } from './acceso.repository.js';
import type { Modulo, Usuario } from './usuario.js';

/**
 * Permisos por módulo del dashboard (acceso.rol_modulo). Un invitado (sin
 * token) tiene los módulos del rol 'invitado'.
 */
@Policy()
export class AccesoPolicy {
  constructor(private readonly acceso: AccesoRepository) {}

  async verModulo(usuario: Usuario | null, modulo: Modulo) {
    const modulos = usuario ? usuario.modulos : await this.acceso.modulosDeRol('invitado');
    return modulos.includes(modulo);
  }

  /** Acciones que modifican datos: importar, geocodificar. */
  administrar(usuario: Usuario | null) {
    return usuario?.rol === 'admin';
  }

  /** Revisar incidencias de calidad (M4). */
  revisarCalidad(usuario: Usuario | null) {
    return usuario?.rol === 'admin' || usuario?.rol === 'operador' || usuario?.rol === 'analista';
  }

  /** Exportar datos requiere sesión. */
  exportar(usuario: Usuario | null) {
    return usuario !== null;
  }
}
