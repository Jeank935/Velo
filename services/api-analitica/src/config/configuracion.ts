import { z } from 'zod';

// Variables de entorno validadas al arrancar. La app no inicia si falta alguna.
export const esquemaEntorno = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().positive().default(8082),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    CORS_ORIGINS: z.string().default('http://localhost:8080'),

    // Tokens del proveedor de identidad (producción): JWKS, emisor y audiencia.
    AUTH_JWKS_URL: z.url().optional(),
    AUTH_ISSUER: z.string().min(1),
    AUTH_AUDIENCE: z.string().min(1),
    // Solo desarrollo: clave HS256 para firmar tokens de prueba con `npm run token`.
    AUTH_DEV_SECRET: z.string().min(32).optional(),

    // Nominatim exige identificar la aplicación con un User-Agent y un contacto.
    NOMINATIM_URL: z.url().default('https://nominatim.openstreetmap.org'),
    NOMINATIM_USER_AGENT: z.string().min(1).default('lojagas-api-analitica (desarrollo)'),
  })
  .refine((e) => e.AUTH_JWKS_URL || e.AUTH_DEV_SECRET, {
    message: 'Define AUTH_JWKS_URL o, en desarrollo, AUTH_DEV_SECRET',
  })
  .refine((e) => !(e.NODE_ENV === 'production' && e.AUTH_DEV_SECRET), {
    message: 'AUTH_DEV_SECRET no se permite en producción',
  });

export type Entorno = z.infer<typeof esquemaEntorno>;
