import { applyDecorators } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AccesoPolicy } from './acceso.policy.js';
import type { Modulo } from './usuario.js';

/**
 * La ruta pertenece a un módulo del dashboard: requiere sesión y que el rol
 * tenga el módulo (401 sin token, 403 con otro rol).
 */
export function RutaDeModulo(modulo: Modulo) {
  return applyDecorators(
    Can(AccesoPolicy, 'verModulo', () => [modulo]),
    ApiBearerAuth(),
  );
}
