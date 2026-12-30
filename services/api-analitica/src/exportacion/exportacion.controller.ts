import { Controller, Get, Header, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import { esquemaFiltros, type Filtros } from '../comun/filtros.js';
import { AccesoPolicy } from '../api-gateway/acceso.policy.js';
import type { Usuario } from '../api-gateway/usuario.js';
import { aCsv } from './csv.js';
import { ExportacionRepository } from './exportacion.repository.js';

@ApiTags('Exportación')
@Controller('export')
export class ExportacionController {
  constructor(private readonly exportacion: ExportacionRepository) {}

  @Get('reports/bodegas.csv')
  @Can(AccesoPolicy, 'exportar')
  @ApiBearerAuth()
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="lojagas_bodegas.csv"')
  @ApiProduces('text/csv')
  @ApiOkResponse({ description: 'Bodegas visibles con los filtros activos y el consumo del período, en CSV (UTF-8 con BOM para Excel).' })
  async bodegas(@Query({ schema: esquemaFiltros }) filtros: Filtros, @CurrentUser() usuario: Usuario) {
    const filas = await this.exportacion.bodegas(filtros, usuario);
    return aCsv(filas);
  }
}
