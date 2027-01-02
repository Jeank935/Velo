import { Controller, Get, Param, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { esquemaFiltros, type Filtros } from '../comun/filtros.js';
import { RutaDeModulo } from '../api-gateway/decoradores.js';
import type { Usuario } from '../api-gateway/usuario.js';
import { CAPAS, CapasRepository, type Capa } from './capas.repository.js';

const DESCRIPCION_CAPAS: Record<Capa, { titulo: string; geometria: 'Point' | 'MultiPolygon' }> = {
  bodegas: { titulo: 'Bodegas Lojagas', geometria: 'Point' },
  competencia: { titulo: 'Distribuidores de la competencia', geometria: 'Point' },
  plantas: { titulo: 'Plantas de envasado', geometria: 'Point' },
  provincias: { titulo: 'Límites provinciales', geometria: 'MultiPolygon' },
  cantones: { titulo: 'Límites cantonales', geometria: 'MultiPolygon' },
};

@ApiTags('Capas del mapa')
@Controller('geo')
export class CapasController {
  constructor(private readonly capas: CapasRepository) {}

  @Get('layers')
  @RutaDeModulo('m2')
  @ApiOkResponse({ description: 'Capas disponibles para el visor MapLibre.' })
  listar() {
    return CAPAS.map((id) => ({ id, ...DESCRIPCION_CAPAS[id], url: `/api/v1/geo/layers/${id}` }));
  }

  @Get('layers/:capa')
  @RutaDeModulo('m2')
  @ApiOkResponse({ description: 'FeatureCollection GeoJSON (WGS84) para una fuente `geojson` de MapLibre.' })
  obtener(
    @Param('capa', { schema: z.enum(CAPAS) }) capa: Capa,
    @Query({ schema: esquemaFiltros }) filtros: Filtros,
    @CurrentUser() usuario: Usuario | null,
  ) {
    return this.capas.obtener(capa, filtros, usuario);
  }
}
