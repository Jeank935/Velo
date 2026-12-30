import { Module } from '@nestjs/common';
import { ExportacionController } from './exportacion.controller.js';
import { ExportacionRepository } from './exportacion.repository.js';

/** ServicioExportacion: descarga de los resultados consultados. */
@Module({
  controllers: [ExportacionController],
  providers: [ExportacionRepository],
})
export class ExportacionModule {}
