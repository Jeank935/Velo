import type { Usuario } from '../api-gateway/usuario.js';
import { condicionTerritorio, Parametros } from './sql.js';

const usuario = (provincias: string[], cantones: string[]): Usuario => ({
  id: 1,
  correo: 'a@ejemplo.test',
  nombre: 'A',
  rol: 'jefe',
  modulos: ['home'],
  provincias,
  cantones,
});

describe('condicionTerritorio', () => {
  it('no limita a un invitado ni a un usuario sin territorio asignado', () => {
    const params = new Parametros();
    expect(condicionTerritorio('b', null, params)).toBe('true');
    expect(condicionTerritorio('b', usuario([], []), params)).toBe('true');
    expect(params.valores).toEqual([]);
  });

  it('limita por provincias y cantones con parámetros, sin interpolar valores', () => {
    const params = new Parametros();
    params.p('previo');
    const condicion = condicionTerritorio('b', usuario(['19'], ['1101']), params);
    expect(condicion).toContain('b.provincia_codigo_dpa = ANY($2::text[])');
    expect(condicion).toContain('b.canton_codigo_dpa = ANY($3::text[])');
    expect(condicion).not.toContain('19');
    expect(params.valores).toEqual(['previo', ['19'], ['1101']]);
  });
});
