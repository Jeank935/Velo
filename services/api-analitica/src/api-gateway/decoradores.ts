import { applyDecorators } from '@nestjs/common';
import { Authenticate } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AccesoPolicy } from './acceso.policy.js';
import type { Modulo } from './usuario.js';

/**
 * La ruta pertenece a un módulo del dashboard. El token es opcional: sin él se
 * aplican los permisos del rol invitado (401 si el módulo no es para invitados).
 */
export function RutaDeModulo(modulo: Modulo) {
  return applyDecorators(
    Authenticate({ optional: true }),
    Can(AccesoPolicy, 'verModulo', () => [modulo]),
    ApiBearerAuth(),
  );
}
