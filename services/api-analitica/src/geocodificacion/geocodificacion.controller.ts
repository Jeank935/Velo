import { Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiAcceptedResponse, ApiBearerAuth, ApiConflictResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AccesoPolicy } from '../api-gateway/acceso.policy.js';
import type { Usuario } from '../api-gateway/usuario.js';
import { GeocodificacionService } from './geocodificacion.service.js';

@ApiTags('Geocodificación')
@ApiBearerAuth()
@Controller('geocoding/jobs')
export class GeocodificacionController {
  constructor(private readonly geocodificacion: GeocodificacionService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @Can(AccesoPolicy, 'administrar')
  @ApiAcceptedResponse({ description: 'Trabajo creado: ubica con Nominatim las bodegas sin coordenadas, una por segundo.' })
  @ApiConflictResponse({ description: 'Ya hay un trabajo en curso.' })
  crear(@CurrentUser() usuario: Usuario) {
    return this.geocodificacion.crear(usuario.id);
  }

  @Get(':id')
  @Can(AccesoPolicy, 'administrar')
  @ApiOkResponse({ description: 'Estado y avance del trabajo.' })
  buscar(@Param('id', { schema: z.coerce.number().int().positive() }) id: number) {
    return this.geocodificacion.buscar(id);
  }
}
