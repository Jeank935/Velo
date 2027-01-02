import { z } from 'zod';

export const esquemaEntorno = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  // Opcional solo para `npm run sync:prueba`, que no escribe en la base.
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }).optional(),

  // API de Loja Gas sobre Odoo: URL base (…/api/v1/app) y clave Bearer, de solo lectura.
  ODOO_API_URL: z.url(),
  ODOO_API_KEY: z.string().min(1),
  // Límite de la API: 120 peticiones por minuto.
  ODOO_PAUSA_MS: z.coerce.number().int().min(0).default(600),
  // CSV opcional "ruc,codigo" para distribuidores que comparten RUC (la API responde 409).
  ODOO_CODIGOS_CLIENTE: z.string().optional(),

  // Carpeta local con distribuidores_competencia*.json y plantas_envasado_ecuador*.json. No se sube al repositorio.
  DATOS_KML_DIR: z.string().optional(),

  // Segundo 0, minuto 5 de cada hora, hora de Ecuador.
  SYNC_CRON: z.string().default('0 5 * * * *'),
});

export type Entorno = z.infer<typeof esquemaEntorno>;
