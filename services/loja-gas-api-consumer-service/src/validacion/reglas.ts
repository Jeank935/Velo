import type { Punto, TipoIncidencia } from './lote.js';

// Recuadro que contiene Loja y Zamora Chinchipe con margen. La asignación fina a
// provincia y cantón la hace PostGIS en la Carga (punto en polígono).
const REGION = { oeste: -80.6, este: -78.3, sur: -5.1, norte: -3.3 };
const enRegion = (lat: number, lon: number) =>
  lat >= REGION.sur && lat <= REGION.norte && lon >= REGION.oeste && lon <= REGION.este;

export interface ResultadoCoordenada {
  punto: Punto | null;
  origen: 'fuente' | 'corregida' | null;
  incidencia: { tipo: TipoIncidencia; estado: 'pendiente' | 'corregida' } | null;
}

/**
 * Valida las coordenadas de una bodega. Corrige dos errores vistos en Odoo:
 * signos invertidos (4.0, 79.2) y números sin punto decimal (-3.73e16, -7.94e15).
 * Una coordenada fuera de la región, pero válida, se conserva: la Carga la marca
 * como fuera de la región si no cae en ninguna provincia.
 */
export function validarCoordenada(lat: unknown, lon: unknown): ResultadoCoordenada {
  if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) {
    return { punto: null, origen: null, incidencia: { tipo: 'sin_coordenadas', estado: 'pendiente' } };
  }
  if (enRegion(lat, lon)) return { punto: { lat, lon }, origen: 'fuente', incidencia: null };
  if (lat > 0 && lon > 0 && enRegion(-lat, -lon)) {
    return { punto: { lat: -lat, lon: -lon }, origen: 'corregida', incidencia: { tipo: 'signo_invertido', estado: 'corregida' } };
  }
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    // Desplaza el punto decimal hasta que la coordenada caiga en la región.
    let a = lat;
    let b = lon;
    for (let i = 0; i < 25 && (Math.abs(a) > 10 || Math.abs(b) > 100); i++) {
      if (Math.abs(a) > 10) a /= 10;
      if (Math.abs(b) > 100) b /= 10;
    }
    if (enRegion(a, b)) {
      return { punto: { lat: a, lon: b }, origen: 'corregida', incidencia: { tipo: 'coordenada_fuera_de_rango', estado: 'corregida' } };
    }
    return { punto: null, origen: null, incidencia: { tipo: 'coordenada_fuera_de_rango', estado: 'pendiente' } };
  }
  return { punto: { lat, lon }, origen: 'fuente', incidencia: null };
}

/** "CILINDRO GLP INDUSTRIAL 45 KG" → segmento y peso. null si el nombre no trae el peso. */
export function clasificarProducto(nombre: string): { segmento: 'domestico' | 'industrial' | 'montacarga'; pesoKg: number } | null {
  const peso = /(\d+(?:[.,]\d+)?)\s*KG\b/i.exec(nombre);
  if (!peso) return null;
  const texto = nombre.toUpperCase();
  const segmento = texto.includes('MONTACARGA') ? 'montacarga' : texto.includes('DOMESTICO') || texto.includes('DOMÉSTICO') ? 'domestico' : 'industrial';
  return { segmento, pesoKg: Number(peso[1].replace(',', '.')) };
}

/**
 * Distancia y tiempo a la planta desde la descripción libre del KML:
 * "3h 20min (166 km)", "380 KILOMETROS EN 7 HORAS", "232 4:30 H00", "750 14 horas".
 */
export function leerDistancia(descripcion: string | null): { distanciaKm: number | null; tiempoHoras: number | null } {
  const t = (descripcion ?? '').replace(/\n/g, ' ');
  const km = /(\d+(?:[.,]\d+)?)\s*(?:km|kms|kil[oó]metros)\b/i.exec(t) ?? /^\s*(\d{2,4})\b/.exec(t);
  const hMin = /(\d+)\s*h\s*(\d+)\s*min/i.exec(t);
  const reloj = /\b(\d{1,2}):(\d{2})\b/.exec(t);
  const horas = /(\d+(?:[.,]\d+)?)\s*(?:h\b|horas?\b)/i.exec(t.replace(/(\d+)\s*h\s*\d+\s*min/i, ''));
  const tiempo = hMin
    ? Number(hMin[1]) + Number(hMin[2]) / 60
    : reloj
      ? Number(reloj[1]) + Number(reloj[2]) / 60
      : horas
        ? Number(horas[1].replace(',', '.'))
        : null;
  return {
    distanciaKm: km ? Number(km[1].replace(',', '.')) : null,
    tiempoHoras: tiempo === null ? null : Math.round(tiempo * 100) / 100,
  };
}

/** 'meta' o 'cupo'; cualquier otro valor se trata como desconocido. */
export const tipoBodega = (valor: string | null | undefined) => (valor === 'meta' || valor === 'cupo' ? valor : null);
