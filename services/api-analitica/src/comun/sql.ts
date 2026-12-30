import type { Usuario } from '../api-gateway/usuario.js';

/**
 * Acumula los parámetros de una consulta: `p(valor)` devuelve `$n` y guarda el
 * valor, así el texto SQL nunca contiene datos del usuario.
 */
export class Parametros {
  readonly valores: unknown[] = [];

  p(valor: unknown): string {
    this.valores.push(valor);
    return `$${this.valores.length}`;
  }
}

/**
 * Condición del territorio visible para el usuario sobre una tabla con
 * `provincia_codigo_dpa` y `canton_codigo_dpa` (normalmente comercial.bodega).
 * Sin restricciones asignadas, o para un invitado, no limita nada.
 */
export function condicionTerritorio(alias: string, usuario: Usuario | null, params: Parametros): string {
  if (!usuario || (usuario.provincias.length === 0 && usuario.cantones.length === 0)) return 'true';
  return `(${alias}.provincia_codigo_dpa = ANY(${params.p(usuario.provincias)}::text[])
        OR ${alias}.canton_codigo_dpa = ANY(${params.p(usuario.cantones)}::text[]))`;
}
