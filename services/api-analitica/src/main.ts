import { ConsoleLogger, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import type { Entorno } from './config/configuracion.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  logger: new ConsoleLogger({ json: process.env.NODE_ENV === 'production', redact: ['authorization'] }),
});
const config = app.get<ConfigService<Entorno, true>>(ConfigService);

app.setGlobalPrefix('api/v1', { exclude: ['health'] });
app.useGlobalPipes(new StandardSchemaValidationPipe());
app.enableCors({
  origin: config.get('CORS_ORIGINS', { infer: true }).split(',').map((origen) => origen.trim()),
  credentials: true,
});
app.set('trust proxy', 1); // detrás del proxy Nginx
app.enableShutdownHooks();

const documento = new DocumentBuilder()
  .setTitle('ApiAnalitica · Lojagas')
  .setDescription(
    'API del dashboard de analítica geográfica. Filtros comunes: provincia y cantón (códigos DPA del INEC), ' +
      'producto y período (AAAA-MM). Cada respuesta se limita al territorio del usuario.',
  )
  .setVersion('0.1.0')
  .addBearerAuth()
  .build();
SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, documento));

await app.listen(config.get('PORT', { infer: true }), process.env.HOST ?? '0.0.0.0');
