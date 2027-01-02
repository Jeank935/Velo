import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AccesoController } from './acceso.controller.js';
import { AccesoPolicy } from './acceso.policy.js';
import { AccesoRepository } from './acceso.repository.js';
import { AuditoriaInterceptor } from './auditoria.interceptor.js';
import { JwtAuth } from './jwt-auth.provider.js';
import { UsuariosController } from './usuarios.controller.js';
import { UsuariosRepository } from './usuarios.repository.js';
import { UsuariosService } from './usuarios.service.js';

/** APIGateway: autenticación, permisos por rol y territorio, y auditoría. */
@Module({
  controllers: [AccesoController, UsuariosController],
  providers: [
    AccesoRepository,
    UsuariosRepository,
    UsuariosService,
    JwtAuth,
    AccesoPolicy,
    { provide: APP_INTERCEPTOR, useClass: AuditoriaInterceptor },
  ],
})
export class ApiGatewayModule {}
