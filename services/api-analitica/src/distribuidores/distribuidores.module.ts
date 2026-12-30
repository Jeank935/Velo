import { Module } from '@nestjs/common';
import { DistribuidoresController } from './distribuidores.controller.js';
import { DistribuidoresRepository } from './distribuidores.repository.js';

/** ServicioDistribuidores: distribuidores, bodegas y cupos (CU-3.x). */
@Module({
  controllers: [DistribuidoresController],
  providers: [DistribuidoresRepository],
})
export class DistribuidoresModule {}
