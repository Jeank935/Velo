import { Module } from '@nestjs/common';
import { CalidadController } from './calidad.controller.js';
import { CalidadRepository } from './calidad.repository.js';

/** Calidad y trazabilidad (M4): incidencias y bitácora que deja ProcesoSincronizacion. */
@Module({
  controllers: [CalidadController],
  providers: [CalidadRepository],
})
export class CalidadModule {}
