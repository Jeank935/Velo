// Datos validados, con la forma de las tablas de BaseDatosAnalitica, listos para la Carga.

export type TipoIncidencia =
  | 'sin_coordenadas'
  | 'coordenada_fuera_de_rango'
  | 'signo_invertido'
  | 'empresa_sin_vincular'
  | 'duplicado'
  | 'error_fuente'
  | 'cupo_inconsistente';

export interface Incidencia {
  entidad: 'bodega' | 'distribuidor' | 'planta' | 'cupo';
  entidadId: string;
  tipo: TipoIncidencia;
  detalle: Record<string, unknown>;
  // 'corregida' cuando la Validación ya la resolvió (por ejemplo, un signo invertido).
  estado: 'pendiente' | 'corregida';
}

export interface Punto {
  lon: number;
  lat: number;
}

export interface Lote {
  periodo: string | null; // primer día del mes de los cupos (AAAA-MM-01)
  fechaCorte: string | null;
  empresas: { id: string; nombre: string; tipo: 'propia' | 'competidora' }[];
  plantas: {
    id: string;
    empresaId: string;
    nombre: string;
    localidad: string;
    punto: Punto;
    distanciaKm: number | null;
    tiempoHoras: number | null;
  }[];
  distribuidores: {
    id: string;
    empresaId: string | null;
    empresaFuente: string;
    ruc: string | null;
    razonSocial: string;
    odooIdCliente: string | null;
    estadoCartera: string | null;
    fuente: 'odoo' | 'kml';
  }[];
  bodegas: {
    id: string;
    distribuidorId: string;
    nombre: string;
    direccion: string | null;
    codigo: string | null;
    tipo: 'meta' | 'cupo' | null;
    activa: boolean;
    bloqueada: boolean;
    punto: Punto | null;
    origen: 'fuente' | 'corregida' | null;
  }[];
  productos: { id: string; codigo: string | null; nombre: string; segmento: 'domestico' | 'industrial' | 'montacarga'; pesoKg: number }[];
  cupos: {
    bodegaId: string;
    productoId: string;
    tipo: 'meta' | 'cupo';
    asignado: number;
    consumido: number;
    disponible: number;
    inicial: number | null;
    ajuste: number | null;
  }[];
  incidencias: Incidencia[];
  resumen: { leidos: number; rechazados: number };
}
