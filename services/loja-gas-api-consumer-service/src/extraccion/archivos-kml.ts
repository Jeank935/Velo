import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Entorno } from '../config/configuracion.js';
import type { ExtraccionKml } from './tipos-fuente.js';

/** Lee los JSON derivados de los KML de competencia y plantas, si la carpeta está configurada. */
@Injectable()
export class ArchivosKml {
  private readonly logger = new Logger(ArchivosKml.name);

  constructor(private readonly config: ConfigService<Entorno, true>) {}

  async extraer(): Promise<ExtraccionKml | null> {
    const carpeta = this.config.get('DATOS_KML_DIR', { infer: true });
    if (!carpeta) {
      this.logger.log('DATOS_KML_DIR no está definido: se omiten competencia y plantas');
      return null;
    }
    const archivos = await readdir(carpeta);
    const buscar = (prefijo: string) => {
      const nombre = archivos.filter((a) => a.startsWith(prefijo) && a.endsWith('.json')).sort().at(-1);
      if (!nombre) throw new Error(`No hay un archivo ${prefijo}*.json en ${carpeta}`);
      return join(carpeta, nombre);
    };
    const plantas = JSON.parse(await readFile(buscar('plantas_envasado_ecuador'), 'utf8'));
    const competencia = JSON.parse(await readFile(buscar('distribuidores_competencia'), 'utf8'));
    return { empresas: plantas.empresas, plantas: plantas.plantas, distribuidores: competencia.distribuidores };
  }
}
