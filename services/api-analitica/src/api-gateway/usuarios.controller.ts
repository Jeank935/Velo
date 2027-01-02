import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { z } from 'zod';
import { AccesoPolicy } from './acceso.policy.js';
import { ROLES, type Usuario } from './usuario.js';
import { UsuariosService } from './usuarios.service.js';

const provincias = z.array(z.string().regex(/^\d{2}$/)).max(30);
const cantones = z.array(z.string().regex(/^\d{4}$/)).max(250);

const esquemaNuevo = z.strictObject({
  correo: z.email().max(254).transform((c) => c.toLowerCase()),
  nombre: z.string().trim().min(1).max(120),
  rol: z.enum(ROLES),
  provincias: provincias.default([]),
  cantones: cantones.default([]),
});

const esquemaCambios = z
  .strictObject({
    nombre: z.string().trim().min(1).max(120),
    rol: z.enum(ROLES),
    activo: z.boolean(),
    provincias,
    cantones,
  })
  .partial()
  .refine((c) => Object.keys(c).length > 0, 'Indica al menos un cambio');

/**
 * Gestión de usuarios del Administrador del sistema (CU-6.3). Las contraseñas
 * no pasan por esta API: las administra el proveedor de identidad. Un usuario
 * creado aquí se vincula a su identidad por correo en su primer inicio de sesión.
 */
@ApiTags('Usuarios')
@ApiBearerAuth()
@Can(AccesoPolicy, 'administrar')
@Controller('access/users')
export class UsuariosController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Get()
  @ApiOkResponse({ description: 'Usuarios con rol, territorio, estado y último acceso.' })
  listar() {
    return this.usuarios.listar();
  }

  @Post()
  @ApiCreatedResponse({ description: 'Usuario registrado; se vincula a su identidad en el primer inicio de sesión.' })
  @ApiConflictResponse({ description: 'Ya existe un usuario con ese correo.' })
  crear(@Body({ schema: esquemaNuevo }) datos: z.infer<typeof esquemaNuevo>) {
    return this.usuarios.crear(datos);
  }

  @Patch(':id')
  @ApiOkResponse({ description: 'Usuario actualizado. El territorio enviado reemplaza al anterior.' })
  @ApiNotFoundResponse({ description: 'El usuario no existe.' })
  @ApiConflictResponse({ description: 'El administrador intentó desactivarse o quitarse el rol.' })
  actualizar(
    @Param('id', { schema: z.coerce.number().int().positive() }) id: number,
    @Body({ schema: esquemaCambios }) cambios: z.infer<typeof esquemaCambios>,
    @CurrentUser() actual: Usuario,
  ) {
    return this.usuarios.actualizar(id, cambios, actual);
  }
}
