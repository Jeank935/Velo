import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { esquemaFiltros, esquemaPagina } from '../comun/filtros.js';
import { RutaDeModulo } from '../api-gateway/decoradores.js';
import type { Usuario } from '../api-gateway/usuario.js';
import { DistribuidoresRepository } from './distribuidores.repository.js';

const esquemaListado = esquemaFiltros.extend(esquemaPagina.shape);
const esquemaPeriodo = esquemaFiltros.pick({ periodo: true });

@ApiTags('Distribuidores')
@Controller('distributors')
export class DistribuidoresController {
  constructor(private readonly distribuidores: DistribuidoresRepository) {}

  @Get()
  @RutaDeModulo('m3')
  @ApiOkResponse({
    description:
      'Distribuidores Lojagas con bodegas y consumo del período (último disponible si no se indica). ' +
      'Paginado por cursor: pasa `siguiente` como `despues`.',
  })
  async listar(
    @Query({ schema: esquemaListado }) consulta: z.infer<typeof esquemaListado>,
    @CurrentUser() usuario: Usuario | null,
  ) {
    const { limite, despues, ...filtros } = consulta;
    const filas = await this.distribuidores.listar(filtros, usuario, limite, despues);
    const hayMas = filas.length > limite;
    const datos = hayMas ? filas.slice(0, limite) : filas;
    return { datos, siguiente: hayMas ? datos.at(-1)!.id : null };
  }

  @Get(':id')
  @RutaDeModulo('m3')
  @ApiOkResponse({ description: 'Ficha del distribuidor con sus bodegas y los cupos del período.' })
  @ApiNotFoundResponse({ description: 'No existe o está fuera del territorio del usuario.' })
  async buscar(
    @Param('id', { schema: z.string().min(1).max(64) }) id: string,
    @Query({ schema: esquemaPeriodo }) consulta: z.infer<typeof esquemaPeriodo>,
    @CurrentUser() usuario: Usuario | null,
  ) {
    const distribuidor = await this.distribuidores.buscar(id, usuario);
    if (!distribuidor) throw new NotFoundException('Distribuidor no encontrado');
    const [bodegas, cupos] = await Promise.all([
      this.distribuidores.bodegas(id, usuario),
      this.distribuidores.cupos(id, consulta.periodo, usuario),
    ]);
    return { ...distribuidor, bodegas, cupos };
  }
}
