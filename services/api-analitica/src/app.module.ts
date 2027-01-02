import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { esquemaEntorno } from './config/configuracion.js';
import { RepositorioAnaliticoModule } from './repositorio-analitico/repositorio-analitico.module.js';
import { ApiGatewayModule } from './api-gateway/api-gateway.module.js';
import { SaludModule } from './salud/salud.module.js';
import { TerritorialModule } from './territorial/territorial.module.js';
import { DistribuidoresModule } from './distribuidores/distribuidores.module.js';
import { RendimientoZonasModule } from './rendimiento-zonas/rendimiento-zonas.module.js';
import { CalidadModule } from './calidad/calidad.module.js';
import { RecomendacionesModule } from './recomendaciones/recomendaciones.module.js';
import { ExportacionModule } from './exportacion/exportacion.module.js';
import { GeocodificacionModule } from './geocodificacion/geocodificacion.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: esquemaEntorno }),
    // Solo verifica tokens del proveedor de identidad: no emite tokens ni sesiones.
    AuthenticationModule.forRoot({ refreshToken: false }),
    AuthorizationModule.forRoot(), // después de AuthenticationModule: lee el usuario que esta deja
    RepositorioAnaliticoModule,
    ApiGatewayModule,
    SaludModule,
    TerritorialModule,
    DistribuidoresModule,
    RendimientoZonasModule,
    CalidadModule,
    RecomendacionesModule,
    ExportacionModule,
    GeocodificacionModule,
  ],
})
export class AppModule {}
