import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ApiOkResponse, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { RepositorioAnalitico } from '../repositorio-analitico/repositorio-analitico.js';

@ApiTags('Salud')
@Controller('health')
export class SaludController {
  constructor(private readonly db: RepositorioAnalitico) {}

  @Get()
  @Public()
  @ApiOkResponse({ description: 'La API y la base de datos responden.' })
  @ApiServiceUnavailableResponse({ description: 'La base de datos no responde.' })
  async revisar() {
    try {
      await this.db.consultar('SELECT 1');
    } catch {
      throw new ServiceUnavailableException({ estado: 'degradado', baseDatos: 'sin conexión' });
    }
    return { estado: 'ok', baseDatos: 'ok' };
  }
}
