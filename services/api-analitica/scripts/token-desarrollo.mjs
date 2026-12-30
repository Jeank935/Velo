// Firma un JWT de prueba con AUTH_DEV_SECRET para un usuario de db/03-usuarios-desarrollo.sql.
// Uso: npm run token -- dev-admin
import { SignJWT } from 'jose';

const sub = process.argv[2];
const { AUTH_DEV_SECRET, AUTH_ISSUER, AUTH_AUDIENCE } = process.env;

if (!sub) {
  console.error('Uso: npm run token -- <sub>   (dev-gerente, dev-jefe, dev-analista, dev-operador, dev-admin)');
  process.exit(1);
}
if (!AUTH_DEV_SECRET || !AUTH_ISSUER || !AUTH_AUDIENCE) {
  console.error('Faltan AUTH_DEV_SECRET, AUTH_ISSUER o AUTH_AUDIENCE en .env');
  process.exit(1);
}

const token = await new SignJWT({})
  .setProtectedHeader({ alg: 'HS256' })
  .setSubject(sub)
  .setIssuer(AUTH_ISSUER)
  .setAudience(AUTH_AUDIENCE)
  .setIssuedAt()
  .setExpirationTime('8h')
  .sign(new TextEncoder().encode(AUTH_DEV_SECRET));

console.log(token);
