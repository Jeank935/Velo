import { Global, Module } from '@nestjs/common';
import { RepositorioAnalitico } from './repositorio-analitico.js';

// Infraestructura de base de datos: global como lo sería un módulo de ORM.
@Global()
@Module({
  providers: [RepositorioAnalitico],
  exports: [RepositorioAnalitico],
})
export class RepositorioAnaliticoModule {}
