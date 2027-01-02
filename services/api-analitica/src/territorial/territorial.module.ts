import { Module } from '@nestjs/common';
import { CapasController } from './capas.controller.js';
import { CapasRepository } from './capas.repository.js';
import { TerritorialController } from './territorial.controller.js';
import { TerritorialRepository } from './territorial.repository.js';

/** ServicioTerritorial: cobertura, presencia y capas del mapa (CU-1.x y 2.x). */
@Module({
  controllers: [TerritorialController, CapasController],
  providers: [TerritorialRepository, CapasRepository],
})
export class TerritorialModule {}
