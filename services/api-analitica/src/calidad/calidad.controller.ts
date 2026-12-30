import { Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiConflictResponse, ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { RutaDeModulo } from '../api-gateway/decoradores.js';
import { AccesoPolicy } from '../api-gateway/acceso.policy.js';
import type { Usuario } from '../api-gateway/usuario.js';
import { CalidadRepository, ESTADOS_INCIDENCIA } from './calidad.repository.js';

const esquemaIncidencias = z.object({
  estado: z.enum(ESTADOS_INCIDENCIA).optional(),
  limite: z.coerce.number().int().min(1).max(200).default(50),
  despues: z.coerce.number().int().positive().optional(),
});

const esquemaRevision = z.strictObject({
  estado: z.enum(['corregida', 'revisada', 'descartada']),
});

@ApiTags('Calidad')
@Controller('quality')
export class CalidadController {
  constructor(private readonly calidad: CalidadRepository) {}

  @Get('summary')
  @RutaDeModulo('m4')
  @ApiOkResponse({ description: 'Casos por tipo de control y estado.' })
  resumen() {
    return this.calidad.resumen();
  }

  @Get('issues')
  @RutaDeModulo('m4')
  @ApiOkResponse({ description: 'Bandeja de incidencias, paginada por cursor (`siguiente` → `despues`).' })
  async incidencias(@Query({ schema: esquemaIncidencias }) consulta: z.infer<typeof esquemaIncidencias>) {
    const filas = await this.calidad.listar(consulta.estado, consulta.limite, consulta.despues);
    const hayMas = filas.length > consulta.limite;
    const datos = hayMas ? filas.slice(0, consulta.limite) : filas;
    return { datos, siguiente: hayMas ? datos.at(-1)!.id : null };
  }

  @Patch('issues/:id')
  @Can(AccesoPolicy, 'revisarCalidad')
  @ApiBearerAuth()
  @ApiOkResponse({ description: 'Incidencia revisada (Operaciones, Analista o Administración).' })
  @ApiNotFoundResponse({ description: 'La incidencia no existe.' })
  @ApiConflictResponse({ description: 'La incidencia ya fue revisada.' })
  async revisar(
    @Param('id', { schema: z.coerce.number().int().positive() }) id: number,
    @Body({ schema: esquemaRevision }) cuerpo: z.infer<typeof esquemaRevision>,
    @CurrentUser() usuario: Usuario,
  ) {
    const incidencia = await this.calidad.revisar(id, cuerpo.estado, usuario.id);
    if (incidencia) return incidencia;
    const actual = await this.calidad.existe(id);
    if (!actual) throw new NotFoundException('Incidencia no encontrada');
    throw new ConflictException(`La incidencia ya está ${actual.estado}`);
  }

  @Get('sync-runs')
  @RutaDeModulo('m4')
  @ApiOkResponse({ description: 'Bitácora de las últimas sincronizaciones.' })
  sincronizaciones(@Query('limite', { schema: z.coerce.number().int().min(1).max(100).default(20) }) limite: number) {
    return this.calidad.sincronizaciones(limite);
  }
}
