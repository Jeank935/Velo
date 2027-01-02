import { Injectable, Logger, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import type { Request, Response } from 'express';
import { finalize } from 'rxjs';
import { AccesoRepository } from './acceso.repository.js';

/** Registra en acceso.auditoria cada petición de un usuario autenticado. */
@Injectable()
export class AuditoriaInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditoriaInterceptor.name);

  constructor(
    private readonly acceso: AccesoRepository,
    private readonly autenticacion: AuthenticationContext,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    const usuario = this.autenticacion.user;
    if (context.getType() !== 'http' || !usuario) return next.handle();
    const http = context.switchToHttp();
    const peticion = http.getRequest<Request>();
    return next.handle().pipe(
      finalize(() => {
        const accion = `${peticion.method} ${peticion.route?.path ?? peticion.path}`;
        const estado = http.getResponse<Response>().statusCode;
        this.acceso
          .registrarAuditoria(usuario.id, accion, { ...peticion.query, ...peticion.params }, estado)
          .catch((error: unknown) => this.logger.error('No se pudo registrar la auditoría', error));
      }),
    );
  }
}
