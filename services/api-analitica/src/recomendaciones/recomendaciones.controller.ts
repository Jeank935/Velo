import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { esquemaFiltros, type Filtros } from '../comun/filtros.js';
import { RutaDeModulo } from '../api-gateway/decoradores.js';
import type { Usuario } from '../api-gateway/usuario.js';
import { RecomendacionesRepository } from './recomendaciones.repository.js';

@ApiTags('Recomendaciones')
@Controller('recommendations')
export class RecomendacionesController {
  constructor(private readonly recomendaciones: RecomendacionesRepository) {}

  @Get()
  @RutaDeModulo('m5')
  @ApiOkResponse({
    description:
      'Recomendaciones de MotorRecomendacion por cantón. El front calcula el puntaje del simulador ' +
      'como brecha × peso + demanda × (1 − peso); `puntajeBase` usa peso 0,5.',
  })
  listar(@Query({ schema: esquemaFiltros }) filtros: Filtros, @CurrentUser() usuario: Usuario | null) {
    return this.recomendaciones.listar(filtros, usuario);
  }
}
