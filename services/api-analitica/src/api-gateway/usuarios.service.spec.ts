import { ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import type { Usuario } from './usuario.js';
import type { UsuariosRepository } from './usuarios.repository.js';
import { UsuariosService } from './usuarios.service.js';

const admin: Usuario = { id: 7, correo: 'a@ejemplo.test', nombre: 'A', rol: 'admin', modulos: ['home', 'm4', 'm6'], provincias: [], cantones: [] };

function servicio(repo: Partial<Record<keyof UsuariosRepository, unknown>>) {
  return new UsuariosService(repo as unknown as UsuariosRepository);
}

describe('UsuariosService', () => {
  it('impide que el administrador se desactive o se quite el rol', async () => {
    const actualizar = vi.fn();
    const s = servicio({ actualizar });
    await expect(s.actualizar(7, { activo: false }, admin)).rejects.toBeInstanceOf(ConflictException);
    await expect(s.actualizar(7, { rol: 'jefe' }, admin)).rejects.toBeInstanceOf(ConflictException);
    expect(actualizar).not.toHaveBeenCalled();
  });

  it('permite al administrador cambiar su propio nombre', async () => {
    const s = servicio({ actualizar: vi.fn().mockResolvedValue(true), buscar: vi.fn().mockResolvedValue({ id: 7 }) });
    await expect(s.actualizar(7, { nombre: 'Nuevo' }, admin)).resolves.toEqual({ id: 7 });
  });

  it('responde 404 cuando el usuario no existe', async () => {
    const s = servicio({ actualizar: vi.fn().mockResolvedValue(false) });
    await expect(s.actualizar(99, { activo: false }, admin)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('traduce correo duplicado y territorio inexistente', async () => {
    const datos = { correo: 'x@ejemplo.test', nombre: 'X', rol: 'jefe' as const, provincias: ['99'], cantones: [] };
    await expect(servicio({ crear: vi.fn().mockRejectedValue({ code: '23505' }) }).crear(datos)).rejects.toBeInstanceOf(ConflictException);
    await expect(servicio({ crear: vi.fn().mockRejectedValue({ code: '23503' }) }).crear(datos)).rejects.toBeInstanceOf(UnprocessableEntityException);
  });
});
