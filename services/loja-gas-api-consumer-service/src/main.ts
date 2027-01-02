import { ConsoleLogger, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { SincronizacionService } from './sincronizacion/sincronizacion.service.js';

// ProcesoSincronizacion no expone HTTP: corre una vez (--una-vez) o según SYNC_CRON.
const unaVez = process.argv.includes('--una-vez');
const sinEscribir = process.argv.includes('--sin-escribir');

const app = await NestFactory.createApplicationContext(AppModule.registrar({ programada: !unaVez }), {
  logger: new ConsoleLogger({ json: process.env.NODE_ENV === 'production' }),
});

if (unaVez) {
  let codigo = 0;
  try {
    const resumen = await app.get(SincronizacionService).ejecutar({ escribir: !sinEscribir, disparadaPor: sinEscribir ? 'prueba' : 'manual' });
    Logger.log(`Resultado: ${JSON.stringify(resumen, null, 2)}`, 'ProcesoSincronizacion');
  } catch {
    codigo = 1;
  }
  await app.close();
  process.exit(codigo);
} else {
  app.enableShutdownHooks();
  Logger.log(`Sincronización programada: ${process.env.SYNC_CRON ?? '0 5 * * * *'} (America/Guayaquil)`, 'ProcesoSincronizacion');
}
