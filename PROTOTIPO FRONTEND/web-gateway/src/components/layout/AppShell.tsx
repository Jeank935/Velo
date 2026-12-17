import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Database,
  HelpCircle,
  Home,
  LineChart,
  LogOut,
  Map as MapIcon,
  Menu,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { LojagasLogo } from '@/components/brand/LojagasLogo';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { ToastHost } from '@/components/ui/ToastHost';
import { WarehouseDrawer } from '@/components/map/WarehouseDrawer';
import type { ModuleDefinition, RoleId } from '@/shared/contracts';
import { canViewOperationalDetail } from '@/shared/lopdp/privacy';
import {
  getModuleByPath,
  getTerritoryScopeLabel,
  isModulePermitted,
  MODULES,
  ROLES,
} from '@/shared/rbac/roles';
import { useAuthStore } from '@/stores/useAuthStore';
import { useFilterStore } from '@/stores/useFilterStore';
import { useRbacPolicyStore } from '@/stores/useRbacPolicyStore';
import { useUiStore } from '@/stores/useUiStore';

const MODULE_ICONS: Record<ModuleDefinition['icon'], React.ReactNode> = {
  home: <Home className="h-[18px] w-[18px]" aria-hidden="true" />,
  target: <Target className="h-[18px] w-[18px]" aria-hidden="true" />,
  map: <MapIcon className="h-[18px] w-[18px]" aria-hidden="true" />,
  chart: <LineChart className="h-[18px] w-[18px]" aria-hidden="true" />,
  database: <Database className="h-[18px] w-[18px]" aria-hidden="true" />,
  spark: <Sparkles className="h-[18px] w-[18px]" aria-hidden="true" />,
  shield: <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />,
};

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);
  const switchRole = useAuthStore((s) => s.switchRole);
  const logout = useAuthStore((s) => s.logout);

  const mobileSidebarOpen = useUiStore((s) => s.mobileSidebarOpen);
  const setMobileSidebarOpen = useUiStore((s) => s.setMobileSidebarOpen);
  const closeWarehouseDrawer = useUiStore((s) => s.closeWarehouseDrawer);
  const liveAnnouncement = useUiStore((s) => s.liveAnnouncement);
  const addToast = useUiStore((s) => s.addToast);

  const [helpOpen, setHelpOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [selectedRoleDraft, setSelectedRoleDraft] = useState<RoleId>(session?.role ?? 'invitado');

  const role: RoleId = session?.role ?? 'invitado';
  const roleInfo = ROLES[role];
  const effectiveViews = useRbacPolicyStore((s) => s.viewsByRole[role]);
  const effectiveTerritory = useRbacPolicyStore((s) => s.territoryByRole[role]);
  const territoryByRole = useRbacPolicyStore((s) => s.territoryByRole);
  const viewsByRole = useRbacPolicyStore((s) => s.viewsByRole);
  const currentModule = getModuleByPath(location.pathname);
  const permittedModules = MODULES.filter((m) => isModulePermitted(role, m.id, effectiveViews));

  const handleOpenProfile = () => {
    setSelectedRoleDraft(role);
    setProfileOpen(true);
  };

  const handleApplyRole = () => {
    const nextTerritory = territoryByRole[selectedRoleDraft] ?? ROLES[selectedRoleDraft].defaultTerritory;
    const nextViews = viewsByRole[selectedRoleDraft] ?? ROLES[selectedRoleDraft].views;
    switchRole(selectedRoleDraft);
    useFilterStore
      .getState()
      .syncWithTerritory(nextTerritory, canViewOperationalDetail(selectedRoleDraft));
    closeWarehouseDrawer();
    const nextModule = getModuleByPath(location.pathname);
    if (!isModulePermitted(selectedRoleDraft, nextModule.id, nextViews)) {
      navigate('/');
    }
    setProfileOpen(false);
    addToast(
      `Perfil activo: ${ROLES[selectedRoleDraft].name} (${getTerritoryScopeLabel(
        nextTerritory,
        ROLES[selectedRoleDraft].accessLevel
      )}).`,
      'good'
    );
  };

  const handleLogout = () => {
    closeWarehouseDrawer();
    useFilterStore.getState().resetFilters('all');
    setProfileOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[252px_minmax(0,1fr)]">
      <a className="skip-link" href="#content">
        Ir al contenido principal
      </a>

      {/* Overlay móvil */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#0B1A34]/45 lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        id="sidebar"
        aria-label="Panel de navegación"
        className={`fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col gap-5 overflow-y-auto bg-gradient-to-br from-[#132752] to-[#0C1937] px-3.5 py-5 text-[#E8F0FF] transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:w-auto lg:translate-x-0 ${
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/15 px-2.5 pb-4">
          <div className="flex items-center gap-2.5">
            <LojagasLogo variant="white" className="max-h-[48px] w-[118px] object-contain object-left" />
            <span className="border-l border-white/25 pl-2 text-[10px] font-bold uppercase leading-snug tracking-wider text-[#A9BDDC]">
              Geo
              <br />
              Intelligence
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Cerrar menú"
            className="grid h-9 w-9 place-items-center rounded-lg text-white/80 hover:bg-white/10 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1">
          <div className="mb-2 px-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#A9BDDC]">
            Plataforma
          </div>
          <nav className="grid gap-1" aria-label="Navegación principal">
            {permittedModules.map((mod) => (
              <NavLink
                key={mod.id}
                to={mod.path}
                end={mod.path === '/'}
                onClick={() => setMobileSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-[44px] w-full items-center gap-2.5 rounded-[11px] border px-3 py-2.5 text-[13px] font-semibold transition ${
                    isActive
                      ? 'border-[#E2F6FF] bg-[#F0FAFF] text-[#12335A] shadow-[0_8px_22px_rgba(5,17,44,0.2)]'
                      : 'border-transparent text-[#C7D6F0] hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={isActive ? 'text-[#006C82]' : 'opacity-80'}>
                      {MODULE_ICONS[mod.icon]}
                    </span>
                    <span className="leading-snug">{mod.title}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="mt-auto rounded-[13px] border border-white/15 bg-white/[0.06] p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-white">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: roleInfo.accentColor === '#67768A' ? '#F4A713' : '#4CD9AA' }}
              aria-hidden="true"
            />
            <span>{roleInfo.name}</span>
          </div>
          <p className="my-1.5 text-xs leading-relaxed text-[#AEBEDD]">
            Permiso: <strong className="text-white">{roleInfo.permissionLevel}</strong> · LOPDP:{' '}
            <strong className="text-white">{roleInfo.accessLevel}</strong>
          </p>
          <small className="block text-[11px] text-[#93ACCE]">
            {getTerritoryScopeLabel(effectiveTerritory, roleInfo.accessLevel)}
          </small>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex min-h-[72px] flex-wrap items-center justify-between gap-3 border-b border-[#DCE5F2] bg-white/95 px-4 py-2 backdrop-blur-md sm:px-7">
          <div className="flex min-w-0 items-center gap-2.5 text-xs text-[#53647A]">
            <button
              type="button"
              id="menuBtn"
              aria-controls="sidebar"
              aria-expanded={mobileSidebarOpen}
              aria-label="Menú principal"
              onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-[10px] border border-[#DCE5F2] bg-white text-[#1E3264] hover:bg-[#E8F7FB] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="hidden sm:inline">LOJAGAS</span>
            <span className="hidden sm:inline" aria-hidden="true">
              ›
            </span>
            <strong className="truncate text-sm font-extrabold text-[#1E3264]">
              {currentModule.title}
            </strong>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant={roleInfo.accessLevel === 'agregado' ? 'demo' : effectiveTerritory !== 'all' ? 'info' : 'live'}>
              {effectiveTerritory !== 'all'
                ? `ZONA ASIGNADA: ${effectiveTerritory.toUpperCase()}`
                : roleInfo.badgeLabel}
            </Badge>

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              title="Ayuda y guía"
              aria-label="Ayuda"
              className="grid h-11 w-11 place-items-center rounded-[10px] border border-[#67768A] bg-white text-[#1E3264] hover:bg-[#E8F7FB]"
            >
              <HelpCircle className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              onClick={handleOpenProfile}
              aria-label="Cambiar perfil o cerrar sesión"
              className="flex min-h-[44px] items-center gap-2.5 rounded-xl border border-[#67768A] bg-white py-1.5 pl-1.5 pr-3 text-left hover:bg-[#F5FAFD]"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-[#DDF4F8] text-xs font-extrabold text-[#006C82]">
                {roleInfo.name.slice(0, 1)}
              </span>
              <span className="min-w-0">
                <b className="block max-w-[140px] truncate text-xs font-bold leading-tight text-[#1E3264]">
                  {roleInfo.name}
                </b>
                <small className="block text-[11px] leading-tight text-[#53647A]">
                  {session?.authMethod === 'sso'
                    ? 'Sesión SSO SAML2'
                    : session?.authMethod === 'ldap'
                    ? 'Sesión corporativa'
                    : 'Perfil simulado'}
                </small>
              </span>
              <ChevronDown className="h-4 w-4 text-[#53647A]" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main id="content" tabIndex={-1} className="mx-auto w-full max-w-[1740px] flex-1 px-4 py-6 outline-none sm:px-7">
          <div className="grid gap-4">
            <Outlet />
            <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E1E8EF] pt-4 text-xs text-[#53647A]">
              <span>LOJAGAS · Intelligence Studio (React web-gateway)</span>
              <span>Corte de origen Odoo: 14 de diciembre de 2026 · Ecuador (UTC-5)</span>
            </footer>
          </div>
        </main>
      </div>

      {/* Live region accesible */}
      <div className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      {/* Modal Perfil / Sesión */}
      <ModalDialog
        open={profileOpen}
        title="Simulador de perfiles RBAC (Demo)"
        onClose={() => setProfileOpen(false)}
      >
        <div className="grid gap-4">
          <div className="flex items-center gap-3 rounded-xl border border-[#DCE5F2] bg-[#F5F9FC] p-3">
            <LojagasLogo variant="color" className="h-10 w-24 object-contain" />
            <div className="min-w-0 text-xs text-[#53647A]">
              <p className="m-0 font-bold text-[#1E3264]">{session?.email}</p>
              <p className="m-0">
                Ámbito activo: {getTerritoryScopeLabel(effectiveTerritory, roleInfo.accessLevel)}
              </p>
            </div>
          </div>

          <p className="m-0 text-xs leading-relaxed text-[#53647A]">
            Selecciona un perfil para validar los permisos RBAC (<code>{roleInfo.permissionLevel}</code>), el nivel de detalle LOPDP y la restricción territorial aplicada en el API Gateway.
          </p>

          <label className="grid gap-1.5 text-xs font-bold text-[#1E3264]">
            <span>Perfil activo</span>
            <select
              value={selectedRoleDraft}
              onChange={(e) => setSelectedRoleDraft(e.target.value as RoleId)}
              className="min-h-[44px] w-full rounded-[9px] border border-[#67768A] bg-white px-3 text-sm text-[#19263E]"
            >
              {Object.values(ROLES).map((r) => {
                const terr = territoryByRole[r.id] ?? r.defaultTerritory;
                const terrTag = terr === 'all' ? 'Regional' : `Solo ${terr}`;
                return (
                  <option key={r.id} value={r.id}>
                    {r.name} — ({r.permissionLevel} · {r.accessLevel} · {terrTag})
                  </option>
                );
              })}
            </select>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <Button variant="danger" onClick={handleLogout}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Cerrar sesión
            </Button>
            <div className="flex gap-2">
              <Button onClick={() => setProfileOpen(false)}>Cancelar</Button>
              <Button variant="primary" onClick={handleApplyRole}>
                Aplicar perfil
              </Button>
            </div>
          </div>
        </div>
      </ModalDialog>

      {/* Modal Ayuda */}
      <ModalDialog open={helpOpen} title="Guía rápida de LOJAGAS Studio" onClose={() => setHelpOpen(false)}>
        <div className="grid gap-3 text-xs leading-relaxed text-[#53647A]">
          <p className="m-0">
            Esta aplicación implementa la capa de presentación <strong>clients/web-gateway</strong> en React, conectada a un <strong>API Gateway simulado</strong> alimentado con el corte real de Odoo (106 filas de distribuidores, 134 bodegas, 235 cupos por bodega, 136 vehículos y 228 conductores).
          </p>
          <p className="m-0">
            <strong>Contexto compartido (CU-6.1):</strong> los filtros de Provincia, Cantón, Producto y Modalidad se conservan automáticamente en Zustand al navegar entre Inteligencia Territorial, Analítica Geoespacial, Información Comercial y Toma de Decisiones.
          </p>
          <p className="m-0">
            <strong>Accesibilidad (WCAG 2.2 AA):</strong> cada mapa WebGL (MapLibre + Deck.gl) ofrece respaldo en mapa SVG interactivo por teclado y tabla equivalente (<code>T-03</code>). Haz clic en cualquier bodega para abrir su ficha detallada.
          </p>
          <div className="flex justify-end pt-2">
            <Button variant="primary" onClick={() => setHelpOpen(false)}>
              Entendido
            </Button>
          </div>
        </div>
      </ModalDialog>

      <WarehouseDrawer />
      <ToastHost />
    </div>
  );
}
