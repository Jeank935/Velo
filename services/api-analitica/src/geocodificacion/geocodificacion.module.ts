import { Module } from '@nestjs/common';
import { GeocodificacionController } from './geocodificacion.controller.js';
import { GeocodificacionRepository } from './geocodificacion.repository.js';
import { GeocodificacionService } from './geocodificacion.service.js';

/** ServicioGeocodificacion: ubica con Nominatim las bodegas sin coordenadas (CU-4.x). */
@Module({
  controllers: [GeocodificacionController],
  providers: [GeocodificacionRepository, GeocodificacionService],
})
export class GeocodificacionModule {}
