import { Controller, Get } from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AccesoRepository } from './acceso.repository.js';
import { RutaDeModulo } from './decoradores.js';
import type { Usuario } from './usuario.js';

@ApiTags('Acceso')
@Controller('access')
export class AccesoController {
  constructor(private readonly acceso: AccesoRepository) {}

  @Get('me')
  @Authenticate({ optional: true })
  @Can.Anyone()
  @ApiBearerAuth()
  @ApiOkResponse({ description: 'Perfil, módulos visibles y territorio. Sin token devuelve el perfil invitado.' })
  async me(@CurrentUser() usuario: Usuario | null) {
    if (usuario) {
      const { id, correo, nombre, rol, modulos, provincias, cantones } = usuario;
      return { autenticado: true, id, correo, nombre, rol, modulos, territorio: { provincias, cantones } };
    }
    const modulos = await this.acceso.modulosDeRol('invitado');
    return { autenticado: false, rol: 'invitado', modulos, territorio: { provincias: [], cantones: [] } };
  }

  @Get('profiles')
  @RutaDeModulo('m6')
  @ApiOkResponse({ description: 'Matriz de roles y módulos (M6).' })
  perfiles() {
    return this.acceso.matrizDeRoles();
  }
}
