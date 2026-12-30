import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { AccesoPolicy } from './acceso.policy.js';
import { AccesoRepository } from './acceso.repository.js';
import type { Usuario } from './usuario.js';

@ApiTags('Acceso')
@ApiBearerAuth()
@Controller('access')
export class AccesoController {
  constructor(private readonly acceso: AccesoRepository) {}

  @Get('me')
  @Can.Anyone()
  @ApiOkResponse({ description: 'Perfil, módulos visibles y territorio del usuario autenticado.' })
  @ApiUnauthorizedResponse({ description: 'Sin token o con un token inválido.' })
  me(@CurrentUser() usuario: Usuario) {
    const { id, correo, nombre, rol, modulos, provincias, cantones } = usuario;
    return { id, correo, nombre, rol, modulos, territorio: { provincias, cantones } };
  }

  @Get('profiles')
  @Can(AccesoPolicy, 'administrar')
  @ApiOkResponse({ description: 'Matriz de roles y módulos (CU-6.3). Solo Administrador del sistema.' })
  perfiles() {
    return this.acceso.matrizDeRoles();
  }
}
