import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';
import type { Entorno } from '../config/configuracion.js';
import { AccesoRepository } from './acceso.repository.js';
import type { Usuario } from './usuario.js';

/**
 * Verifica el JWT que emite el proveedor de identidad (JWKS, emisor y audiencia).
 * En desarrollo, sin JWKS, acepta tokens HS256 firmados con AUTH_DEV_SECRET.
 * El rol y el territorio se leen de la base en cada petición, no del token.
 */
@Injectable()
export class JwtAuth extends JwtBearerProvider<Usuario> {
  constructor(
    private readonly acceso: AccesoRepository,
    config: ConfigService<Entorno, true>,
    registry: AuthenticationRegistry,
  ) {
    const jwks = config.get('AUTH_JWKS_URL', { infer: true });
    const claims = {
      issuer: config.get('AUTH_ISSUER', { infer: true }),
      audience: config.get('AUTH_AUDIENCE', { infer: true }),
    };
    super(jwks ? { jwks, ...claims } : { key: config.get('AUTH_DEV_SECRET', { infer: true }), ...claims });
    registry.registerProvider(this);
  }

  protected async validate(claims: JwtClaims) {
    if (!claims.sub) return null;
    const usuario = await this.acceso.buscarPorSub(claims.sub);
    if (usuario || typeof claims.email !== 'string') return usuario;
    await this.acceso.vincularPorCorreo(claims.sub, claims.email);
    return this.acceso.buscarPorSub(claims.sub);
  }
}
