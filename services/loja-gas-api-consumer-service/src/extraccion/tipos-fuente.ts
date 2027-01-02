// Respuestas de la API de Loja Gas (Odoo), tal como llegan. Solo se tipan los campos que se usan:
// vehículos, conductores y estado de cuenta se descartan en la extracción (minimización de la LOPDP).

export interface PaginaDistribuidores {
  datos: { ruc: string; razonSocial: string }[];
  total: number;
  limite: number;
  desde: number;
  fechaCorte?: string;
}

export interface CupoOdoo {
  idProducto: string;
  codigo: string | null;
  producto: string;
  tipo: string;
  asignado: number;
  consumido: number;
  disponible: number;
  inicial: number | null;
  ajuste: number | null;
}

export interface BodegaOdoo {
  idBodega: string;
  nombre: string;
  direccion: string | null;
  codigo: string | null;
  tipoDistribuidor: string | null;
  bloqueada: boolean;
  activa: boolean;
  ubicacion: { latitud: number | null; longitud: number | null } | null;
  cupos: CupoOdoo[] | null;
}

export interface RecursosOdoo {
  cliente: { ruc: string; razonSocial: string; idCliente: string; estadoCartera: string | null };
  bodegas: BodegaOdoo[] | null;
  periodo: string; // AAAA-MM
  fechaCorte?: string;
}

export interface ErrorOdoo {
  error?: string;
  codigoRequerido?: boolean | null;
}

/** Resultado de consultar los recursos de un distribuidor del listado. */
export type RespuestaRecursos =
  | { ruc: string; razonSocial: string; ok: true; datos: RecursosOdoo }
  | { ruc: string; razonSocial: string; ok: false; estado: number; error: ErrorOdoo };

export interface ExtraccionOdoo {
  fechaCorte: string | null;
  listados: number; // filas del listado, con repetidas
  duplicados: string[]; // RUC repetidos en el listado
  respuestas: RespuestaRecursos[];
}

// Archivos derivados de los KML que entregó Lojagas.
export interface EmpresaKml {
  id: string;
  nombre: string;
  tipo: 'propia' | 'competidora';
}

export interface PlantaKml {
  id: string;
  empresa_id: string;
  nombre: string;
  ubicacion: { nombre: string; latitud: number; longitud: number };
  descripcion: string | null;
}

export interface DistribuidorKml {
  id: string;
  nombre: string;
  empresa_nombre_fuente: string;
  empresa_id: string | null;
  latitud: number | null;
  longitud: number | null;
  fuente_id: string;
}

export interface ExtraccionKml {
  empresas: EmpresaKml[];
  plantas: PlantaKml[];
  distribuidores: DistribuidorKml[];
}
