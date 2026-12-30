import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { esquemaFiltros, type Filtros } from '../comun/filtros.js';
import { RutaDeModulo } from '../api-gateway/decoradores.js';
import type { Usuario } from '../api-gateway/usuario.js';
import { RendimientoRepository } from './rendimiento.repository.js';

@ApiTags('Rendimiento')
@Controller()
export class RendimientoController {
  constructor(private readonly rendimiento: RendimientoRepository) {}

  @Get('performance/dashboard/executive')
  @RutaDeModulo('home')
  @ApiOkResponse({ description: 'KPI de la visión general: fecha de corte, distribuidores, bodegas, competencia y plantas.' })
  resumen(@Query({ schema: esquemaFiltros }) filtros: Filtros, @CurrentUser() usuario: Usuario | null) {
    return this.rendimiento.resumen(filtros, usuario);
  }

  @Get('performance/quotas')
  @RutaDeModulo('m3')
  @ApiOkResponse({
    description:
      'Cupos del período por producto (último disponible si no se indica) y consumo sobre asignado en porcentaje.',
  })
  async cupos(@Query({ schema: esquemaFiltros }) filtros: Filtros, @CurrentUser() usuario: Usuario | null) {
    const productos = await this.rendimiento.cuposPorProducto(filtros, usuario);
    const asignado = productos.reduce((total, p) => total + p.asignado, 0);
    const consumido = productos.reduce((total, p) => total + p.consumido, 0);
    return {
      asignado,
      consumido,
      consumoSobreAsignado: asignado > 0 ? Math.round((consumido / asignado) * 1000) / 10 : null,
      productos,
    };
  }

  @Get('catalog/filters')
  @RutaDeModulo('home')
  @ApiOkResponse({ description: 'Opciones de los filtros: provincias, cantones, productos y períodos con datos.' })
  filtros() {
    return this.rendimiento.opcionesDeFiltro();
  }
}
