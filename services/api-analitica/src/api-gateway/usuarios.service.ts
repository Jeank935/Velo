import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import type { Usuario } from './usuario.js';
import { UsuariosRepository, type CambiosUsuario, type DatosUsuario } from './usuarios.repository.js';

const VIOLACION_UNICA = '23505';
const VIOLACION_FK = '23503';

@Injectable()
export class UsuariosService {
  constructor(private readonly usuarios: UsuariosRepository) {}

  listar() {
    return this.usuarios.listar();
  }

  async crear(datos: DatosUsuario) {
    try {
      const id = await this.usuarios.crear(datos);
      return this.usuarios.buscar(id);
    } catch (error) {
      throw this.traducir(error);
    }
  }

  async actualizar(id: number, cambios: CambiosUsuario, actual: Usuario) {
    // Un administrador no puede quitarse a sí mismo el acceso de administración.
    if (id === actual.id && (cambios.activo === false || (cambios.rol && cambios.rol !== 'admin'))) {
      throw new ConflictException('No puedes desactivar tu cuenta ni quitarte el rol de Administrador');
    }
    try {
      if (!(await this.usuarios.actualizar(id, cambios))) throw new NotFoundException('Usuario no encontrado');
    } catch (error) {
      throw this.traducir(error);
    }
    return this.usuarios.buscar(id);
  }

  private traducir(error: unknown) {
    const codigo = (error as { code?: string }).code;
    if (codigo === VIOLACION_UNICA) return new ConflictException('Ya existe un usuario con ese correo');
    if (codigo === VIOLACION_FK) return new UnprocessableEntityException('Provincia o cantón inexistente');
    return error;
  }
}
