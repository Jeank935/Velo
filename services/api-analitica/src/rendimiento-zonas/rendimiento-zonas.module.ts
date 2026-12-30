import { Module } from '@nestjs/common';
import { RendimientoController } from './rendimiento.controller.js';
import { RendimientoRepository } from './rendimiento.repository.js';

/** ServicioRendimientoZonas: tablero ejecutivo, cupos y catálogo de filtros (CU-3.x, 5.x y 6.2). */
@Module({
  controllers: [RendimientoController],
  providers: [RendimientoRepository],
})
export class RendimientoZonasModule {}
