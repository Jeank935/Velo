import { Lock, LogOut, RotateCcw, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ModuleHero } from '@/components/layout/ModuleHero';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { ProvinceFilter, RoleId } from '@/shared/contracts';
import { canViewOperationalDetail } from '@/shared/lopdp/privacy';
import {
  getRoleCapabilities,
  getTerritoryScopeLabel,
  isModulePermitted,
  MODULES,
  ROLES,
} from '@/shared/rbac/roles';
import { useAuthStore } from '@/stores/useAuthStore';
import { useFilterStore } from '@/stores/useFilterStore';
import { useRbacPolicyStore } from '@/stores/useRbacPolicyStore';
import { useUiStore } from '@/stores/useUiStore';

export default function AccessPage() {
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);
  const switchRole = useAuthStore((s) => s.switchRole);
  const logout = useAuthStore((s) => s.logout);

  const viewsByRole = useRbacPolicyStore((s) => s.viewsByRole);
  const territoryByRole = useRbacPolicyStore((s) => s.territoryByRole);
  const toggleRoleModule = useRbacPolicyStore((s) => s.toggleRoleModule);
  const setRoleTerritory = useRbacPolicyStore((s) => s.setRoleTerritory);
  const resetPolicy = useRbacPolicyStore((s) => s.resetPolicy);

  const highContrast = useUiStore((s) => s.highContrast);
  const reduceMotion = useUiStore((s) => s.reduceMotion);
  const compactUi = useUiStore((s) => s.compactUi);
  const toggleHighContrast = useUiStore((s) => s.toggleHighContrast);
  const toggleReduceMotion = useUiStore((s) => s.toggleReduceMotion);
  const toggleCompactUi = useUiStore((s) => s.toggleCompactUi);
  const closeWarehouseDrawer = useUiStore((s) => s.closeWarehouseDrawer);
  const addToast = useUiStore((s) => s.addToast);

  const currentRole: RoleId = session?.role ?? 'invitado';
  const capabilities = getRoleCapabilities(currentRole);
  const effectiveTerritory = territoryByRole[currentRole] ?? ROLES[currentRole].defaultTerritory;

  const handleRoleSwitch = (role: RoleId) => {
    const nextTerritory = territoryByRole[role] ?? ROLES[role].defaultTerritory;
    const nextViews = viewsByRole[role] ?? ROLES[role].views;
    switchRole(role);
    useFilterStore.getState().syncWithTerritory(nextTerritory, canViewOperationalDetail(role));
    closeWarehouseDrawer();
    addToast(
      `Perfil activo: ${ROLES[role].name} (${getTerritoryScopeLabel(
        nextTerritory,
        ROLES[role].accessLevel
      )}).`,
      'good'
    );
    if (!isModulePermitted(role, 'm6', nextViews)) {
      navigate('/');
    }
  };

  const activeCapabilitiesList = Object.entries(capabilities)
    .filter(([, enabled]) => enabled)
    .map(([key]) => key.replace(/^can/, ''));

  return (
    <div className="grid gap-4">
      <ModuleHero
        overline="Perfiles, RBAC y accesibilidad (CU-6.1–6.3)"
        title="Experiencia y acceso"
        description={
          capabilities.canManageRoles
            ? 'Consola de Administración RBAC (CU-6.3): configura vistas habilitadas y alcance territorial por perfil, además de preferencias WCAG 2.2 AA.'
            : 'Consulta tu perfil activo, permisos asignados, trazabilidad de casos de uso y preferencias de accesibilidad WCAG 2.2 AA.'
        }
        accentColor={ROLES[currentRole].accentColor}
        icon={<ShieldCheck className="h-6 w-6" />}
        actions={
          <Button
            variant="danger"
            onClick={() => {
              closeWarehouseDrawer();
              useFilterStore.getState().resetFilters('all');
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
          title="Sesión actual y simulador rápido de perfil (Demo)"
          subtitle="Refleja en tiempo real el cambio de permisos, vistas y alcance territorial"
        >
          <div className="mb-4 grid gap-1.5 rounded-xl border border-[#DCE5F2] bg-[#F8FBFD] p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-sm text-[#1E3264]">{ROLES[currentRole].name}</strong>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="info">Permiso: {ROLES[currentRole].permissionLevel}</Badge>
                <Badge variant={ROLES[currentRole].accessLevel === 'agregado' ? 'demo' : 'live'}>
                  LOPDP: {ROLES[currentRole].accessLevel}
                </Badge>
              </div>
            </div>
            <span className="text-[#53647A]">Usuario: {session?.email}</span>
            <span className="text-[#53647A]">
              Ámbito territorial: {getTerritoryScopeLabel(effectiveTerritory, ROLES[currentRole].accessLevel)}
            </span>
            <span className="text-[#53647A]">
              Capacidades activas:{' '}
              {activeCapabilitiesList.length > 0 ? activeCapabilitiesList.join(' · ') : 'Solo consulta agregada'}
            </span>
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
        title="Matriz de permisos RBAC y alcance territorial (CU-6.3.1–6.3.4)"
        subtitle={
          capabilities.canManageRoles
            ? 'Como Administrador del Sistema puedes habilitar/deshabilitar vistas y cambiar la provincia asignada de cualquier rol en vivo.'
            : 'Matriz de solo lectura. Inicia sesión como Administración del Sistema para editar vistas y territorios.'
        }
        action={
          capabilities.canManageRoles ? (
            <Button
              size="sm"
              onClick={() => {
                resetPolicy();
                addToast('Política RBAC restablecida a la configuración base del SAD.', 'info');
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restablecer política SAD
            </Button>
          ) : (
            <Badge variant="demo">
              <Lock className="mr-1 inline h-3 w-3" aria-hidden="true" />
              Solo Administrador edita
            </Badge>
          )
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-center text-xs">
            <thead>
              <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                <th className="p-2.5 text-left">Perfil</th>
                <th className="p-2.5">Acceso</th>
                <th className="p-2.5">LOPDP</th>
                <th className="p-2.5">Territorio asignado</th>
                {MODULES.map((m) => (
                  <th key={m.id} className="p-2.5">
                    {m.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.values(ROLES).map((r) => {
                const roleViews = viewsByRole[r.id] ?? r.views;
                const roleTerr = territoryByRole[r.id] ?? r.defaultTerritory;
                const isCurrent = currentRole === r.id;
                return (
                  <tr
                    key={r.id}
                    className={`border-b border-[#EDF2F7] ${isCurrent ? 'bg-[#F0FAFF]' : ''}`}
                  >
                    <th scope="row" className="p-2.5 text-left font-bold text-[#1E3264]">
                      {r.name} {isCurrent && <span className="text-[10px] text-[#006C82]">(Activo)</span>}
                    </th>
                    <td className="p-2.5 font-semibold text-[#53647A]">{r.permissionLevel}</td>
                    <td className="p-2.5">
                      <Badge variant={r.accessLevel === 'agregado' ? 'demo' : r.accessLevel === 'operativo' ? 'info' : 'live'}>
                        {r.accessLevel}
                      </Badge>
                    </td>
                    <td className="p-2.5">
                      {capabilities.canManageRoles && r.id !== 'admin' ? (
                        <select
                          aria-label={`Territorio asignado para ${r.name}`}
                          value={roleTerr}
                          onChange={(e) => {
                            const nextTerr = e.target.value as ProvinceFilter;
                            setRoleTerritory(r.id, nextTerr);
                            addToast(`Alcance territorial de ${r.name} actualizado a ${nextTerr}.`, 'good');
                          }}
                          className="rounded-lg border border-[#67768A] bg-white px-2 py-1 text-xs font-semibold text-[#1E3264]"
                        >
                          <option value="all">Regional (Ambas)</option>
                          <option value="Loja">Solo Loja</option>
                          <option value="Zamora Chinchipe">Solo Zamora Chinchipe</option>
                        </select>
                      ) : (
                        <span className="text-[#53647A]">
                          {roleTerr === 'all' ? 'Regional (Ambas)' : `Solo ${roleTerr}`}
                        </span>
                      )}
                    </td>
                    {MODULES.map((m) => {
                      const ok = roleViews.includes(m.id);
                      const lockedCell = m.id === 'home' || (r.id === 'admin' && (m.id === 'm6' || m.id === 'm4'));
                      return (
                        <td key={m.id} className="p-2.5">
                          {capabilities.canManageRoles && !lockedCell ? (
                            <button
                              type="button"
                              onClick={() => toggleRoleModule(r.id, m.id)}
                              aria-label={`${ok ? 'Deshabilitar' : 'Habilitar'} ${m.title} para ${r.name}`}
                              className={`min-h-[30px] min-w-[34px] rounded-lg border px-2 font-extrabold transition ${
                                ok
                                  ? 'border-[#B5E2D0] bg-[#EDF9F4] text-[#16835D] hover:bg-[#DCF4EA]'
                                  : 'border-[#DCE5F2] bg-[#F8FAFC] text-[#94A3B8] hover:bg-[#EEF3FA]'
                              }`}
                            >
                              {ok ? '✓' : '—'}
                            </button>
                          ) : (
                            <span className={`font-extrabold ${ok ? 'text-[#16835D]' : 'text-[#94A3B8]'}`}>
                              {ok ? '✓' : '—'}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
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
