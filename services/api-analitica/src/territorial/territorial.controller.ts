import { Controller, ForbiddenException, Get, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { esquemaFiltros } from '../comun/filtros.js';
import { RutaDeModulo } from '../api-gateway/decoradores.js';
import type { Usuario } from '../api-gateway/usuario.js';
import { TerritorialRepository } from './territorial.repository.js';

const esquemaCobertura = esquemaFiltros.extend({
  nivel: z.enum(['provincia', 'canton']).default('provincia'),
});

@ApiTags('Territorial')
@Controller('territorial')
export class TerritorialController {
  constructor(private readonly territorial: TerritorialRepository) {}

  @Get('warehouses')
  @RutaDeModulo('m2')
  @ApiOkResponse({ description: 'Bodegas visibles y cupos del período para el visor y la analítica comercial.' })
  bodegas(
    @Query({ schema: esquemaFiltros }) filtros: z.infer<typeof esquemaFiltros>,
    @CurrentUser() usuario: Usuario,
  ) {
    if (!usuario.modulos.includes('m3')) throw new ForbiddenException('Se requiere acceso comercial');
    return this.territorial.bodegasVisibles(filtros, usuario);
  }

  @Get('coverage')
  @RutaDeModulo('m1')
  @ApiOkResponse({
    description:
      'Presencia por zona. Nivel provincia: bodegas Lojagas y de la competencia. ' +
      'Nivel cantón: además kg consumidos, hogares, cobertura, brecha y demanda (0 a 100) del período.',
  })
  async cobertura(
    @Query({ schema: esquemaCobertura }) consulta: z.infer<typeof esquemaCobertura>,
    @CurrentUser() usuario: Usuario | null,
  ) {
    const { nivel, ...filtros } = consulta;
    const zonas =
      nivel === 'provincia'
        ? await this.territorial.presenciaPorProvincia(filtros, usuario)
        : await this.territorial.indicadoresPorCanton(filtros, usuario);
    return { nivel, zonas };
  }

  @Get('data-quality/unlocated')
  @RutaDeModulo('m4')
  @ApiOkResponse({ description: 'Bodegas Lojagas sin coordenadas o con coordenadas fuera de Loja y Zamora Chinchipe.' })
  excepciones(@CurrentUser() usuario: Usuario | null) {
    return this.territorial.excepcionesGeograficas(usuario);
  }
}
