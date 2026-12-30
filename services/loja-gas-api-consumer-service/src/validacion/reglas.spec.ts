import { clasificarProducto, leerDistancia, validarCoordenada } from './reglas.js';

describe('validarCoordenada', () => {
  it('acepta una coordenada dentro de la región', () => {
    expect(validarCoordenada(-3.99, -79.2)).toEqual({ punto: { lat: -3.99, lon: -79.2 }, origen: 'fuente', incidencia: null });
  });

  it('marca la ausencia de coordenadas', () => {
    expect(validarCoordenada(null, null).incidencia).toEqual({ tipo: 'sin_coordenadas', estado: 'pendiente' });
    expect(validarCoordenada(0, 0).punto).toBeNull();
  });

  it('corrige signos invertidos', () => {
    const r = validarCoordenada(4.0012, 79.1977);
    expect(r.punto).toEqual({ lat: -4.0012, lon: -79.1977 });
    expect(r.incidencia).toEqual({ tipo: 'signo_invertido', estado: 'corregida' });
  });

  it('recupera el punto decimal perdido', () => {
    const r = validarCoordenada(-3.735230498288487e16, -7942720218845258);
    expect(r.punto!.lat).toBeCloseTo(-3.73523, 4);
    expect(r.punto!.lon).toBeCloseTo(-79.42720, 4);
    expect(r.origen).toBe('corregida');
  });

  it('deja pendiente una coordenada imposible de recuperar', () => {
    expect(validarCoordenada(9e20, 9e20)).toEqual({ punto: null, origen: null, incidencia: { tipo: 'coordenada_fuera_de_rango', estado: 'pendiente' } });
  });

  it('conserva una coordenada válida fuera de la región', () => {
    expect(validarCoordenada(-2.19, -79.95)).toEqual({ punto: { lat: -2.19, lon: -79.95 }, origen: 'fuente', incidencia: null });
  });
});

describe('clasificarProducto', () => {
  it('obtiene segmento y peso del nombre de Odoo', () => {
    expect(clasificarProducto('CILINDRO GLP DOMESTICO 15 KG')).toEqual({ segmento: 'domestico', pesoKg: 15 });
    expect(clasificarProducto('CILINDRO GLP INDUSTRIAL 45 KG')).toEqual({ segmento: 'industrial', pesoKg: 45 });
    expect(clasificarProducto('CILINDRO MONTACARGA GLP INDUSTRIAL 15 KG')).toEqual({ segmento: 'montacarga', pesoKg: 15 });
  });

  it('devuelve null sin peso', () => {
    expect(clasificarProducto('VALVULA GLP')).toBeNull();
  });
});

describe('leerDistancia', () => {
  it.each([
    ['3h 20min (166 km)', 166, 3.33],
    ['380 KILOMETROS EN 7 HORAS', 380, 7],
    ['232 4:30 H00', 232, 4.5],
    ['750 14 horas', 750, 14],
    ['PROVINCIA TUNGURAGUA\n544 km² 10horas', 544, 10],
    ['650 kms 12 horas', 650, 12],
  ])('%s', (texto, km, horas) => {
    expect(leerDistancia(texto)).toEqual({ distanciaKm: km, tiempoHoras: horas });
  });

  it('devuelve nulos sin descripción', () => {
    expect(leerDistancia(null)).toEqual({ distanciaKm: null, tiempoHoras: null });
  });
});
