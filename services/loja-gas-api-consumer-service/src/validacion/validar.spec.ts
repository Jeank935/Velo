import type { ExtraccionKml, ExtraccionOdoo } from '../extraccion/tipos-fuente.js';
import { validar } from './validar.js';

const odoo: ExtraccionOdoo = {
  fechaCorte: '2026-12-14T23:07:42Z',
  listados: 4,
  duplicados: ['1100000001001'],
  respuestas: [
    {
      ruc: '1100000001001',
      razonSocial: 'Distribuidora Uno',
      ok: true,
      datos: {
        periodo: '2026-12',
        cliente: { ruc: '1100000001001', razonSocial: 'Distribuidora Uno', idCliente: '501', estadoCartera: 'Al Dia' },
        bodegas: [
          {
            idBodega: 'B1', nombre: 'Bodega centro', direccion: 'Av. Universitaria', codigo: '001', tipoDistribuidor: 'meta', bloqueada: false, activa: true,
            ubicacion: { latitud: 4.0, longitud: 79.2 },
            cupos: [
              { idProducto: 'P15', codigo: 'GLP15', producto: 'CILINDRO GLP DOMESTICO 15 KG', tipo: 'meta', asignado: 1000, consumido: 800, disponible: 200, inicial: 1000, ajuste: 0 },
              { idProducto: 'P45', codigo: 'GLP45', producto: 'CILINDRO GLP INDUSTRIAL 45 KG', tipo: 'meta', asignado: 100, consumido: 30, disponible: 60, inicial: 100, ajuste: 0 },
            ],
          },
          { idBodega: 'B2', nombre: 'Bodega norte', direccion: null, codigo: null, tipoDistribuidor: 'cupo', bloqueada: true, activa: true, ubicacion: null, cupos: [] },
        ],
      },
    },
    { ruc: '1100000002001', razonSocial: 'Distribuidora Dos', ok: false, estado: 409, error: { error: 'Hay varios contactos', codigoRequerido: true } },
  ],
};

const kml: ExtraccionKml = {
  empresas: [
    { id: 'emp_lojagas', nombre: 'LOJAGAS', tipo: 'propia' },
    { id: 'emp_duragas', nombre: 'DURAGAS', tipo: 'competidora' },
  ],
  plantas: [{ id: 'pla_d', empresa_id: 'emp_duragas', nombre: 'DURAGAS - BELLAVISTA', ubicacion: { nombre: 'BELLAVISTA', latitud: -3.5, longitud: -79.96 }, descripcion: '3h 20min (166 km)' }],
  distribuidores: [
    { id: 'dist_eni_1', nombre: 'Punto ENI', empresa_nombre_fuente: 'ENI', empresa_id: null, latitud: -3.94, longitud: -78.84, fuente_id: 'eni' },
    { id: 'dist_dur_1', nombre: 'Punto Duragas', empresa_nombre_fuente: 'DURAGAS', empresa_id: 'emp_duragas', latitud: -4.0, longitud: -79.2, fuente_id: 'duragas' },
  ],
};

describe('validar', () => {
  const lote = validar(odoo, kml);
  const tipos = lote.incidencias.map((i) => `${i.entidadId}:${i.tipo}:${i.estado}`);

  it('carga distribuidores, bodegas, productos y cupos de Odoo', () => {
    expect(lote.periodo).toBe('2026-12-01');
    expect(lote.distribuidores.filter((d) => d.fuente === 'odoo').map((d) => d.id)).toEqual(['501']);
    expect(lote.bodegas.find((b) => b.id === 'B1')).toMatchObject({ punto: { lat: -4.0, lon: -79.2 }, origen: 'corregida', tipo: 'meta' });
    expect(lote.bodegas.find((b) => b.id === 'B2')).toMatchObject({ punto: null, bloqueada: true });
    expect(lote.productos.map((p) => [p.id, p.segmento, p.pesoKg])).toEqual([['P15', 'domestico', 15], ['P45', 'industrial', 45]]);
    expect(lote.cupos).toHaveLength(2);
  });

  it('registra cada problema como incidencia', () => {
    expect(tipos).toEqual(expect.arrayContaining([
      '1100000001001:duplicado:corregida',
      '1100000002001:error_fuente:pendiente',
      'B1:signo_invertido:corregida',
      'B2:sin_coordenadas:pendiente',
      'B1:P45:cupo_inconsistente:pendiente',
      'dist_eni_1:empresa_sin_vincular:pendiente',
    ]));
    expect(lote.resumen).toEqual({ leidos: 4, rechazados: 1 });
  });

  it('carga competencia y plantas sin la descripción del KML', () => {
    expect(lote.empresas.map((e) => e.id)).toEqual(['emp_lojagas', 'emp_duragas']);
    expect(lote.plantas[0]).toMatchObject({ distanciaKm: 166, tiempoHoras: 3.33 });
    expect(lote.distribuidores.find((d) => d.id === 'dist_eni_1')).toMatchObject({ empresaId: null, fuente: 'kml' });
    expect(lote.bodegas.find((b) => b.id === 'dist_dur_1')).toMatchObject({ direccion: null, punto: { lat: -4.0, lon: -79.2 } });
  });
});
