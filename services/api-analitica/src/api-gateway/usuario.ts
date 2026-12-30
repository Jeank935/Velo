export const MODULOS = ['home', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6'] as const;
export type Modulo = (typeof MODULOS)[number];

export const ROLES = ['analista', 'jefe', 'admin'] as const;
export type CodigoRol = (typeof ROLES)[number];

/** Usuario autenticado, cargado de acceso.usuario en cada petición. */
export interface Usuario {
  id: number;
  correo: string;
  nombre: string;
  rol: CodigoRol;
  modulos: Modulo[];
  provincias: string[]; // códigos DPA visibles; vacíos junto con cantones = todo el ámbito
  cantones: string[];
}

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: Usuario;
  }
}
