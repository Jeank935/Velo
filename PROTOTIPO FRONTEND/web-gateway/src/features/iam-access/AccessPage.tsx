import { ModuleHero } from '@/components/layout/ModuleHero';
import { Card } from '@/components/ui/Card';
import { ResultTable } from '@/components/ui/ResultTable';
import { useResource } from '@/services/api/endpoints';
import { ShieldCheck } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { gatewayClient } from '@/services/api/gatewayClient';
import { useAuthStore } from '@/stores/useAuthStore';
import { Button } from '@/components/ui/Button';
import { ROLES } from '@/shared/rbac/roles';

interface Account {
  id: number;
  nombre: string;
  correo: string;
  rol: 'admin' | 'jefe' | 'analista';
  activo: boolean;
  provincias: string[];
  cantones: string[];
}
export default function AccessPage() {
  const self = useAuthStore((s) => s.session?.userId);
  const users = useResource<Account[]>('/access/users');
  const cache = useQueryClient();
  const create = useMutation({
    mutationFn: (form: HTMLFormElement) => {
      const values = new FormData(form);
      const provincia = values.get('provincia');
      return gatewayClient.post('/access/users', {
        correo: values.get('correo'),
        nombre: values.get('nombre'),
        rol: values.get('rol'),
        provincias: provincia ? [provincia] : [],
      });
    },
    onSuccess: (_, form) => {
      form.reset();
      return cache.invalidateQueries();
    },
  });
  const toggle = useMutation({
    mutationFn: (u: Account) => gatewayClient.patch('/access/users/' + u.id, { activo: !u.activo }),
    onSuccess: () => cache.invalidateQueries(),
  });
  return (
    <div className="grid gap-4">
      <ModuleHero
        title="Usuarios y perfiles"
        icon={<ShieldCheck />}
        overline="Administración"
        description="Cuentas de la base de datos y territorios asignados por código DPA."
      />
      <Card
        title="Registrar cuenta"
        subtitle="El proveedor de identidad debe reconocer el correo en el primer ingreso."
      >
        <form
          className="flex flex-wrap items-end gap-4 p-4 text-sm"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate(event.currentTarget);
          }}
        >
          <label className="grid gap-1">
            Nombre
            <input name="nombre" required maxLength={120} className="rounded-lg border p-2" />
          </label>
          <label className="grid gap-1">
            Correo
            <input name="correo" required type="email" className="rounded-lg border p-2" />
          </label>
          <label className="grid gap-1">
            Perfil
            <select name="rol" className="rounded-lg border p-2">
              <option value="analista">Analista</option>
              <option value="jefe">Jefatura</option>
              <option value="admin">Administración</option>
            </select>
          </label>
          <label className="grid gap-1">
            Provincia
            <select name="provincia" required className="rounded-lg border p-2">
              <option value="">Seleccionar</option>
              <option value="11">Loja</option>
              <option value="19">Zamora Chinchipe</option>
            </select>
          </label>
          <Button type="submit" disabled={create.isPending}>
            Registrar cuenta
          </Button>
          {create.isError && (
            <p role="alert">No se pudo crear la cuenta. Verifica el correo y los permisos.</p>
          )}
          {create.isSuccess && <p role="status">Cuenta registrada.</p>}
        </form>
      </Card>
      <Card title="Acceso a la plataforma">
        {toggle.isError && <p role="alert">No se pudo actualizar la cuenta.</p>}
        {users.data ? (
          <ResultTable
            columns={['Nombre', 'Correo', 'Perfil', 'Territorio', 'Estado', 'Acción']}
            rows={users.data.map((u) => [
              u.nombre,
              u.correo,
              ROLES[u.rol].name,
              [...u.provincias, ...u.cantones].join(', ') || 'Regional',
              u.activo ? 'Activa' : 'Inactiva',
              String(u.id) === self ? (
                'Tu cuenta'
              ) : (
                <Button
                  disabled={toggle.isPending}
                  onClick={() => {
                    if (window.confirm('¿Cambiar el acceso de ' + u.nombre + '?')) toggle.mutate(u);
                  }}
                >
                  {u.activo ? 'Desactivar' : 'Activar'}
                </Button>
              ),
            ])}
          />
        ) : (
          <p>{users.isError ? 'Error al consultar las cuentas' : 'Consultando…'}</p>
        )}
      </Card>
    </div>
  );
}
