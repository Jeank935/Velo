import { LogOut, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ModuleHero } from '@/components/layout/ModuleHero';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { RoleId } from '@/shared/contracts';
import { isModulePermitted, MODULES, ROLES } from '@/shared/rbac/roles';
import { useAuthStore } from '@/stores/useAuthStore';
import { useUiStore } from '@/stores/useUiStore';

export default function AccessPage() {
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);
  const switchRole = useAuthStore((s) => s.switchRole);
  const logout = useAuthStore((s) => s.logout);

  const highContrast = useUiStore((s) => s.highContrast);
  const reduceMotion = useUiStore((s) => s.reduceMotion);
  const compactUi = useUiStore((s) => s.compactUi);
  const toggleHighContrast = useUiStore((s) => s.toggleHighContrast);
  const toggleReduceMotion = useUiStore((s) => s.toggleReduceMotion);
  const toggleCompactUi = useUiStore((s) => s.toggleCompactUi);
  const addToast = useUiStore((s) => s.addToast);

  const currentRole: RoleId = session?.role ?? 'invitado';

  const handleRoleSwitch = (role: RoleId) => {
    switchRole(role);
    addToast(`Perfil actualizado a ${ROLES[role].name}.`, 'good');
    if (!isModulePermitted(role, 'm6')) {
      navigate('/');
    }
  };

  return (
    <div className="grid gap-4">
      <ModuleHero
        overline="Perfiles, RBAC y accesibilidad (CU-6.1–6.3)"
        title="Experiencia y acceso"
        description="Consulta los recorridos previstos por perfil, la trazabilidad de casos de uso y ajusta preferencias de accesibilidad WCAG 2.2 AA."
        icon={<ShieldCheck className="h-6 w-6" />}
        actions={
          <Button
            variant="danger"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            <LogOut className="h-4 w-4" />
            Cerrar sesión
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card
          title="Sesión autenticada y cambio rápido de perfil"
          subtitle="Simulación controlada vía identity-auth-service / api-gateway"
        >
          <div className="mb-4 grid gap-1 rounded-xl border border-[#DCE5F2] bg-[#F8FBFD] p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-sm text-[#1E3264]">{ROLES[currentRole].name}</strong>
              <Badge variant={ROLES[currentRole].accessLevel === 'agregado' ? 'demo' : 'live'}>
                Nivel LOPDP: {ROLES[currentRole].accessLevel}
              </Badge>
            </div>
            <span className="text-[#53647A]">Usuario: {session?.email}</span>
            <span className="text-[#53647A]">Ámbito territorial: {ROLES[currentRole].territoryScope}</span>
            <span className="text-[#53647A]">Método auth: {session?.authMethod?.toUpperCase()}</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {Object.values(ROLES).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => handleRoleSwitch(r.id)}
                className={`min-h-[38px] rounded-[9px] border px-3 py-1.5 text-xs font-bold transition ${
                  currentRole === r.id
                    ? 'border-[#009DC0] bg-[#E3F5FB] text-[#006C82]'
                    : 'border-[#DCE5F2] bg-[#F5F9FC] text-[#1E3264] hover:bg-[#E9F6FB]'
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>
        </Card>

        <Card
          title="Preferencias de accesibilidad (WCAG 2.2 AA / ISO 9241)"
          subtitle="Opciones persistentes en tiempo real para confort visual y motor"
        >
          <div className="divide-y divide-[#E7EEF4]">
            <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-4 py-2">
              <div>
                <strong className="block text-xs text-[#1E3264]">Modo alto contraste</strong>
                <span className="text-xs text-[#53647A]">
                  Refuerza bordes de tarjetas, líneas de tabla y texto secundario.
                </span>
              </div>
              <input
                type="checkbox"
                checked={highContrast}
                onChange={toggleHighContrast}
                className="h-5 w-5 accent-[#009DC0]"
              />
            </label>

            <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-4 py-2">
              <div>
                <strong className="block text-xs text-[#1E3264]">Reducir movimiento</strong>
                <span className="text-xs text-[#53647A]">
                  Desactiva transiciones y animaciones de interfaz.
                </span>
              </div>
              <input
                type="checkbox"
                checked={reduceMotion}
                onChange={toggleReduceMotion}
                className="h-5 w-5 accent-[#009DC0]"
              />
            </label>

            <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-4 py-2">
              <div>
                <strong className="block text-xs text-[#1E3264]">Interfaz compacta</strong>
                <span className="text-xs text-[#53647A]">
                  Reduce espaciado vertical en tarjetas para pantallas de alta densidad.
                </span>
              </div>
              <input
                type="checkbox"
                checked={compactUi}
                onChange={toggleCompactUi}
                className="h-5 w-5 accent-[#009DC0]"
              />
            </label>
          </div>
        </Card>
      </div>

      <Card
        title="Matriz de permisos RBAC por perfil"
        subtitle="Control de módulos habilitados y nivel de detalle autorizado"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-center text-xs">
            <thead>
              <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                <th className="p-2.5 text-left">Perfil</th>
                <th className="p-2.5">LOPDP</th>
                {MODULES.map((m) => (
                  <th key={m.id} className="p-2.5">
                    {m.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.values(ROLES).map((r) => (
                <tr key={r.id} className="border-b border-[#EDF2F7]">
                  <th scope="row" className="p-2.5 text-left font-bold text-[#1E3264]">
                    {r.name}
                  </th>
                  <td className="p-2.5">
                    <Badge variant={r.accessLevel === 'agregado' ? 'demo' : r.accessLevel === 'operativo' ? 'info' : 'live'}>
                      {r.accessLevel}
                    </Badge>
                  </td>
                  {MODULES.map((m) => {
                    const ok = r.views.includes(m.id);
                    return (
                      <td
                        key={m.id}
                        className={`p-2.5 font-extrabold ${ok ? 'text-[#16835D]' : 'text-[#94A3B8]'}`}
                      >
                        {ok ? '✓' : '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card
        title="Tabla de trazabilidad Front-end → Backend (UX-01)"
        subtitle="Equivalencia oficial entre módulos React, Prototipo UX, códigos DAS v0.1 y servicios backend"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                <th className="p-2.5">Módulo React</th>
                <th className="p-2.5">Módulo UX</th>
                <th className="p-2.5">Código DAS v0.1</th>
                <th className="p-2.5">Formato</th>
                <th className="p-2.5">Servicio Backend (vía api-gateway)</th>
              </tr>
            </thead>
            <tbody>
              {MODULES.map((m) => (
                <tr key={m.id} className="border-b border-[#EDF2F7]">
                  <td className="p-2.5 font-mono text-[11px] font-bold text-[#006C82]">{m.reactModule}</td>
                  <td className="p-2.5 font-semibold text-[#1E3264]">{m.uxModule}</td>
                  <td className="p-2.5">{m.dasCode}</td>
                  <td className="p-2.5 text-[#53647A]">{m.format}</td>
                  <td className="p-2.5 font-mono text-[11px] text-[#53647A]">{m.backendService}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
