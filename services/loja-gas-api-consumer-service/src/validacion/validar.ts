import type { ExtraccionKml, ExtraccionOdoo } from '../extraccion/tipos-fuente.js';
import type { Lote } from './lote.js';
import { clasificarProducto, leerDistancia, tipoBodega, validarCoordenada } from './reglas.js';

export const EMPRESA_PROPIA = { id: 'emp_lojagas', nombre: 'LOJAGAS', tipo: 'propia' as const };

const texto = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const entero = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null);

/** Convierte lo extraído en un lote de carga y registra cada problema como incidencia. */
export function validar(odoo: ExtraccionOdoo, kml: ExtraccionKml | null): Lote {
  const lote: Lote = {
    periodo: null,
    fechaCorte: odoo.fechaCorte,
    empresas: [EMPRESA_PROPIA],
    plantas: [],
    distribuidores: [],
    bodegas: [],
    productos: [],
    cupos: [],
    incidencias: [],
    resumen: { leidos: odoo.listados, rechazados: 0 },
  };
  const productos = new Map<string, Lote['productos'][number]>();
  const bodegasVistas = new Set<string>();

  for (const ruc of new Set(odoo.duplicados)) {
    lote.incidencias.push({ entidad: 'distribuidor', entidadId: ruc, tipo: 'duplicado', detalle: { motivo: 'RUC repetido en el listado de Odoo' }, estado: 'corregida' });
  }

  for (const r of odoo.respuestas) {
    if (!r.ok) {
      lote.resumen.rechazados++;
      lote.incidencias.push({
        entidad: 'distribuidor',
        entidadId: r.ruc,
        tipo: 'error_fuente',
        detalle: { http: r.estado, error: r.error.error ?? null, requiereCodigoCliente: r.error.codigoRequerido ?? false },
        estado: 'pendiente',
      });
      continue;
    }
    const { cliente, bodegas, periodo } = r.datos;
    const id = texto(cliente?.idCliente);
    if (!id) {
      lote.resumen.rechazados++;
      lote.incidencias.push({ entidad: 'distribuidor', entidadId: r.ruc, tipo: 'error_fuente', detalle: { error: 'Respuesta sin idCliente' }, estado: 'pendiente' });
      continue;
    }
    if (/^\d{4}-\d{2}$/.test(periodo ?? '')) lote.periodo ??= `${periodo}-01`;
    lote.distribuidores.push({
      id,
      empresaId: EMPRESA_PROPIA.id,
      empresaFuente: EMPRESA_PROPIA.nombre,
      ruc: texto(cliente.ruc) ?? r.ruc,
      razonSocial: texto(cliente.razonSocial) ?? r.razonSocial,
      odooIdCliente: id,
      estadoCartera: texto(cliente.estadoCartera),
      fuente: 'odoo',
    });

    for (const b of bodegas ?? []) {
      const idBodega = texto(b.idBodega);
      if (!idBodega || bodegasVistas.has(idBodega)) continue;
      bodegasVistas.add(idBodega);
      const coordenada = validarCoordenada(b.ubicacion?.latitud, b.ubicacion?.longitud);
      if (coordenada.incidencia) {
        lote.incidencias.push({
          entidad: 'bodega',
          entidadId: idBodega,
          tipo: coordenada.incidencia.tipo,
          detalle: { latitud: b.ubicacion?.latitud ?? null, longitud: b.ubicacion?.longitud ?? null },
          estado: coordenada.incidencia.estado,
        });
      }
      lote.bodegas.push({
        id: idBodega,
        distribuidorId: id,
        nombre: texto(b.nombre) ?? idBodega,
        direccion: texto(b.direccion),
        codigo: texto(b.codigo),
        tipo: tipoBodega(b.tipoDistribuidor),
        activa: b.activa !== false,
        bloqueada: b.bloqueada === true,
        punto: coordenada.punto,
        origen: coordenada.origen,
      });

      for (const c of b.cupos ?? []) {
        const idProducto = texto(c.idProducto);
        const clase = clasificarProducto(c.producto ?? '');
        if (!idProducto || !clase) {
          lote.incidencias.push({ entidad: 'cupo', entidadId: `${idBodega}:${idProducto ?? '?'}`, tipo: 'error_fuente', detalle: { producto: c.producto ?? null, motivo: 'Producto sin identificador o sin peso' }, estado: 'pendiente' });
          continue;
        }
        productos.set(idProducto, { id: idProducto, codigo: texto(c.codigo), nombre: c.producto.trim(), ...clase });
        const asignado = entero(c.asignado) ?? 0;
        const consumido = entero(c.consumido) ?? 0;
        const disponible = entero(c.disponible) ?? 0;
        if (asignado - consumido !== disponible) {
          lote.incidencias.push({ entidad: 'cupo', entidadId: `${idBodega}:${idProducto}`, tipo: 'cupo_inconsistente', detalle: { asignado, consumido, disponible }, estado: 'pendiente' });
        }
        lote.cupos.push({
          bodegaId: idBodega,
          productoId: idProducto,
          tipo: tipoBodega(c.tipo) ?? 'meta',
          asignado,
          consumido,
          disponible,
          inicial: entero(c.inicial),
          ajuste: entero(c.ajuste),
        });
      }
    }
  }
  lote.productos = [...productos.values()];

  if (kml) validarKml(kml, lote);
  return lote;
}

function validarKml(kml: ExtraccionKml, lote: Lote) {
  const empresas = new Set<string>([EMPRESA_PROPIA.id]);
  for (const e of kml.empresas) {
    if (e.id === EMPRESA_PROPIA.id) continue;
    empresas.add(e.id);
    lote.empresas.push({ id: e.id, nombre: e.nombre, tipo: e.tipo === 'propia' ? 'propia' : 'competidora' });
  }
  for (const p of kml.plantas) {
    const coordenada = validarCoordenada(p.ubicacion?.latitud, p.ubicacion?.longitud);
    // Las plantas están en todo el país: basta con que la coordenada sea válida.
    const punto = coordenada.punto ?? (Number.isFinite(p.ubicacion?.latitud) && Number.isFinite(p.ubicacion?.longitud) ? { lat: p.ubicacion.latitud, lon: p.ubicacion.longitud } : null);
    if (!punto || !empresas.has(p.empresa_id)) {
      lote.incidencias.push({ entidad: 'planta', entidadId: p.id, tipo: 'error_fuente', detalle: { motivo: punto ? 'Empresa no catalogada' : 'Sin coordenadas' }, estado: 'pendiente' });
      continue;
    }
    lote.plantas.push({ id: p.id, empresaId: p.empresa_id, nombre: p.nombre, localidad: p.ubicacion.nombre, punto, ...leerDistancia(p.descripcion) });
  }
  // La descripción de los distribuidores de la competencia no se guarda: mezcla
  // dirección con nombres y teléfonos de personas.
  for (const d of kml.distribuidores) {
    const empresaId = d.empresa_id && empresas.has(d.empresa_id) ? d.empresa_id : null;
    if (!empresaId) {
      lote.incidencias.push({ entidad: 'distribuidor', entidadId: d.id, tipo: 'empresa_sin_vincular', detalle: { empresaFuente: d.empresa_nombre_fuente }, estado: 'pendiente' });
    }
    const coordenada = validarCoordenada(d.latitud, d.longitud);
    if (coordenada.incidencia) {
      lote.incidencias.push({ entidad: 'bodega', entidadId: d.id, tipo: coordenada.incidencia.tipo, detalle: { latitud: d.latitud, longitud: d.longitud }, estado: coordenada.incidencia.estado });
    }
    lote.distribuidores.push({ id: d.id, empresaId, empresaFuente: d.empresa_nombre_fuente, ruc: null, razonSocial: d.nombre, odooIdCliente: null, estadoCartera: null, fuente: 'kml' });
    lote.bodegas.push({ id: d.id, distribuidorId: d.id, nombre: d.nombre, direccion: null, codigo: null, tipo: null, activa: true, bloqueada: false, punto: coordenada.punto, origen: coordenada.origen });
  }
}
