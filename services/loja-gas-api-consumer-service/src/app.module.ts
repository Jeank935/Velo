import { type DynamicModule, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { CargaService } from './carga/carga.service.js';
import { esquemaEntorno } from './config/configuracion.js';
import { ArchivosKml } from './extraccion/archivos-kml.js';
import { ClienteOdoo } from './extraccion/cliente-odoo.js';
import { SincronizacionService } from './sincronizacion/sincronizacion.service.js';

@Module({})
export class AppModule {
  /** Con `programada`, registra el cron; sin él, la sincronización se ejecuta a pedido. */
  static registrar({ programada }: { programada: boolean }): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, validationSchema: esquemaEntorno }),
        ...(programada ? [ScheduleModule.forRoot()] : []),
      ],
      providers: [ClienteOdoo, ArchivosKml, CargaService, SincronizacionService],
    };
  }
}
