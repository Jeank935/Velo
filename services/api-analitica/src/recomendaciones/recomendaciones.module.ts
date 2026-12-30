import { Module } from '@nestjs/common';
import { RecomendacionesController } from './recomendaciones.controller.js';
import { RecomendacionesRepository } from './recomendaciones.repository.js';

/** ServicioRecomendaciones: lee lo que deja MotorRecomendacion (CU-5.x). */
@Module({
  controllers: [RecomendacionesController],
  providers: [RecomendacionesRepository],
})
export class RecomendacionesModule {}
