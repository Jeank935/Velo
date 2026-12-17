import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Database,
  Home,
  Layers,
  Lock,
  Map as MapIcon,
  LineChart,
  ShieldCheck,
  Sparkles,
  Target,
  Truck,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ModuleHero } from '@/components/layout/ModuleHero';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { KpiCard } from '@/components/ui/KpiCard';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { useOverviewQuery } from '@/services/api/endpoints';
import type { ModuleDefinition, OverviewResponse, RoleViewType } from '@/shared/contracts';
import { getTerritoryScopeLabel, isModulePermitted, MODULES, ROLES } from '@/shared/rbac/roles';
import {
  formatBandText,
  formatCurrency,
  formatCutDate,
  formatNumber,
  formatPercent,
} from '@/shared/utils/format';
import { useAuthStore } from '@/stores/useAuthStore';
import { useRbacPolicyStore } from '@/stores/useRbacPolicyStore';
import { useUiStore } from '@/stores/useUiStore';

const ICONS: Record<ModuleDefinition['icon'], JSX.Element> = {
  home: <Home className="h-5 w-5" aria-hidden="true" />,
  target: <Target className="h-5 w-5" aria-hidden="true" />,
  map: <MapIcon className="h-5 w-5" aria-hidden="true" />,
  chart: <LineChart className="h-5 w-5" aria-hidden="true" />,
  database: <Database className="h-5 w-5" aria-hidden="true" />,
  spark: <Sparkles className="h-5 w-5" aria-hidden="true" />,
  shield: <ShieldCheck className="h-5 w-5" aria-hidden="true" />,
};

const ROLE_OVERVIEW_COPY: Record<RoleViewType, { overline: string; title: string; subtitle: string }> = {
  invitado: {
    overline: 'Modo demostración · Datos agregados (LOPDP)',
    title: 'Visión general (Corte agregado)',
    subtitle: 'Explora cifras consolidadas y cartografía regional sin exposición de identificadores ni saldos.',
  },
  gerencia: {
    overline: 'Vista ejecutiva global (CU-6.2 / CU-6.3.1)',
    title: 'Tablero ejecutivo — Gerencia General',
    subtitle: 'Resumen estratégico regional, situación de cartera, desempeño comercial y acceso directo a decisiones de expansión.',
  },
  jefatura: {
    overline: 'Vista de supervisión territorial (CU-6.3.2)',
    title: 'Tablero de Jefatura Comercial',
    subtitle: 'Indicadores comerciales, cartera y alertas operativas filtradas estrictamente a tu provincia asignada.',
  },
  analista: {
    overline: 'Vista analítica BI / GIS',
    title: 'Estación de Analítica BI / GIS',
    subtitle: 'Cobertura espacial, calidad de geocodificación Odoo, consumo operativo y acceso a los 7 módulos analíticos.',
  },
  operaciones: {
    overline: 'Vista operativa de red y flota',
    title: 'Centro de Control de Operaciones',
    subtitle: 'Monitoreo en solo lectura de bodegas activas/bloqueadas, autorizaciones ARCH, flota vehicular y conductores.',
  },
  administracion: {
    overline: 'Consola de gobierno y administración (CU-6.3)',
    title: 'Gobierno del Sistema y RBAC',
    subtitle: 'Estado de conectores Odoo ERP, incidencias de calidad de datos, auditoría GIS y administración de perfiles.',
  },
};

function renderRoleKpis(data: OverviewResponse, roleView: RoleViewType) {
  if (roleView === 'gerencia') {
    return (
      <>
        <KpiCard
          label="Consumo global de cupo"
          value={data.quotaExactPct !== null ? formatPercent(data.quotaExactPct) : formatBandText(data.quotaBandStart)}
          caption={`${formatNumber(data.totalConsumedQuota)} / ${formatNumber(data.totalAssignedQuota)} cil.`}
          icon={<LineChart className="h-[18px] w-[18px]" />}
          highlight
        />
        <KpiCard
          label="Cartera total adeudada"
          value={formatCurrency(data.totalSaldoAdeudado)}
          caption="Acceso financiero autorizado (Gerencia)"
          icon={<Wallet className="h-[18px] w-[18px]" />}
        />
        <KpiCard
          label="Parque de bodegas activas"
          value={`${formatNumber(data.activeWarehouses)} / ${formatNumber(data.warehouses)}`}
          caption={`${formatNumber(data.blockedWarehouses)} bloqueadas · ${formatNumber(data.archWarnings)} ARCH`}
          icon={<MapIcon className="h-[18px] w-[18px]" />}
        />
        <KpiCard
          label="Cobertura regional"
          value={`${formatNumber(data.territory.Loja)} / ${formatNumber(data.territory['Zamora Chinchipe'])}`}
          caption="Loja vs. Zamora Chinchipe (geolocalizadas)"
          icon={<Target className="h-[18px] w-[18px]" />}
        />
      </>
    );
  }

  if (roleView === 'jefatura') {
    const zoneLabel = data.appliedTerritory === 'all' ? 'Regional' : data.appliedTerritory;
    return (
      <>
        <KpiCard
          label={`Bodegas en ${zoneLabel}`}
          value={formatNumber(data.warehouses)}
          caption={`${formatNumber(data.activeWarehouses)} activas · ${formatNumber(data.blockedWarehouses)} bloqueadas`}
          icon={<MapIcon className="h-[18px] w-[18px]" />}
          highlight
        />
        <KpiCard
          label={`Consumo en ${zoneLabel}`}
          value={data.quotaExactPct !== null ? formatPercent(data.quotaExactPct) : formatBandText(data.quotaBandStart)}
          caption={`${formatNumber(data.totalConsumedQuota)} / ${formatNumber(data.totalAssignedQuota)} cil.`}
          icon={<LineChart className="h-[18px] w-[18px]" />}
        />
        <KpiCard
          label={`Cartera en ${zoneLabel}`}
          value={formatCurrency(data.totalSaldoAdeudado)}
          caption={`${formatNumber(data.listedUnique)} distribuidores en tu zona`}
          icon={<Wallet className="h-[18px] w-[18px]" />}
        />
        <KpiCard
          label="Alertas comerciales"
          value={formatNumber(data.blockedWarehouses + data.archWarnings)}
          caption={`${formatNumber(data.blockedWarehouses)} bloqueadas · ${formatNumber(data.archWarnings)} alertas ARCH`}
          icon={<AlertTriangle className="h-[18px] w-[18px]" />}
        />
      </>
    );
  }

  if (roleView === 'analista') {
    return (
      <>
        <KpiCard
          label="Bodegas geolocalizadas"
          value={`${formatNumber(data.geoValidCount)} / ${formatNumber(data.warehouses)}`}
          caption={`Loja: ${formatNumber(data.territory.Loja)} · Zamora: ${formatNumber(data.territory['Zamora Chinchipe'])}`}
          icon={<MapIcon className="h-[18px] w-[18px]" />}
          highlight
        />
        <KpiCard
          label="Incidencias GIS pendientes"
          value={formatNumber(data.geoAnomalyCount + data.geoMissingCount)}
          caption={`${formatNumber(data.geoAnomalyCount)} anómalas · ${formatNumber(data.geoMissingCount)} sin ubicación`}
          icon={<AlertTriangle className="h-[18px] w-[18px]" />}
        />
        <KpiCard
          label="Consumo de cupo"
          value={data.quotaExactPct !== null ? formatPercent(data.quotaExactPct) : formatBandText(data.quotaBandStart)}
          caption="Saldos financieros reservados (LOPDP)"
          icon={<LineChart className="h-[18px] w-[18px]" />}
        />
        <KpiCard
          label="Distribuidores con detalle"
          value={`${formatNumber(data.clients)} / ${formatNumber(data.listedUnique)}`}
          caption="Registros HTTP 200 listos para cruce BI"
          icon={<Layers className="h-[18px] w-[18px]" />}
        />
      </>
    );
  }

  if (roleView === 'operaciones') {
    return (
      <>
        <KpiCard
          label="Bodegas operativas"
          value={`${formatNumber(data.activeWarehouses)} / ${formatNumber(data.warehouses)}`}
          caption="Activas y habilitadas para despacho GLP"
          icon={<MapIcon className="h-[18px] w-[18px]" />}
          highlight
        />
        <KpiCard
          label="Bodegas bloqueadas"
          value={formatNumber(data.blockedWarehouses)}
          caption="Requieren seguimiento operativo / cartera"
          icon={<AlertTriangle className="h-[18px] w-[18px]" />}
        />
        <KpiCard
          label="Alertas normativas ARCH"
          value={formatNumber(data.archWarnings)}
          caption="Autorizaciones extintas o por regularizar"
          icon={<ShieldCheck className="h-[18px] w-[18px]" />}
        />
        <KpiCard
          label="Flota y conductores"
          value={`${formatNumber(data.vehicleCount)} veh.`}
          caption={`${formatNumber(data.driverCount)} conductores registrados (cédulas protegidas)`}
          icon={<Truck className="h-[18px] w-[18px]" />}
        />
      </>
    );
  }

  if (roleView === 'administracion') {
    return (
      <>
        <KpiCard
          label="Conectores Odoo ERP"
          value="1 / 2 activos"
          caption="Ambiente 2 HTTP 200 · Ambiente 1 sin DNS"
          icon={<Database className="h-[18px] w-[18px]" />}
          highlight
        />
        <KpiCard
          label="Incidencias de calidad"
          value={formatNumber(data.qualityIncidentCount)}
          caption={`${formatNumber(data.geoAnomalyCount + data.geoMissingCount)} GIS + descuadres/errores`}
          icon={<AlertTriangle className="h-[18px] w-[18px]" />}
        />
        <KpiCard
          label="Perfiles RBAC activos"
          value="6 perfiles"
          caption="Control de acceso multi-rol y territorio (CU-6.3)"
          icon={<ShieldCheck className="h-[18px] w-[18px]" />}
        />
        <KpiCard
          label="Cartera y cupo global"
          value={formatCurrency(data.totalSaldoAdeudado)}
          caption={`Consumo: ${formatPercent(data.quotaExactPct)}`}
          icon={<Wallet className="h-[18px] w-[18px]" />}
        />
      </>
    );
  }

  return (
    <>
      <KpiCard
        label="Distribuidores listados"
        value={formatNumber(data.listedUnique)}
        caption={`${formatNumber(data.listed)} filas en el listado de origen`}
        icon={<Database className="h-[18px] w-[18px]" />}
      />
      <KpiCard
        label="Detalle disponible"
        value={formatNumber(data.clients)}
        caption="Distribuidores con recursos asociados (HTTP 200)"
        icon={<Layers className="h-[18px] w-[18px]" />}
      />
      <KpiCard
        label="Bodegas registradas"
        value={formatNumber(data.warehouses)}
        caption={`${formatNumber(data.activeWarehouses)} activas · ${formatNumber(data.blockedWarehouses)} bloqueadas`}
        icon={<MapIcon className="h-[18px] w-[18px]" />}
      />
      <KpiCard
        label="Consumo de cupo"
        value={formatBandText(data.quotaBandStart)}
        caption="Banda agregada (detalle exacto reservado LOPDP)"
        icon={<LineChart className="h-[18px] w-[18px]" />}
        highlight
      />
    </>
  );
}

export default function OverviewPage() {
  const navigate = useNavigate();
  const role = useAuthStore((s) => s.session?.role ?? 'invitado');
  const effectiveViews = useRbacPolicyStore((s) => s.viewsByRole[role]);
  const effectiveTerritory = useRbacPolicyStore((s) => s.territoryByRole[role]);
  const openWarehouseDrawer = useUiStore((s) => s.openWarehouseDrawer);
  const { data, isLoading } = useOverviewQuery();

  if (isLoading || !data) {
    return <LoadingSkeleton label="Cargando visión general..." />;
  }

  const roleInfo = ROLES[role];
  const copy = ROLE_OVERVIEW_COPY[roleInfo.viewType];
  const quickLinks = MODULES.filter((m) => m.id !== 'home' && isModulePermitted(role, m.id, effectiveViews));

  return (
    <div className="grid gap-4">
      <ModuleHero
        overline={copy.overline}
        title={copy.title}
        description={copy.subtitle}
        accentColor={roleInfo.accentColor}
        icon={ICONS.home}
      />

      {/* Banner de contexto del rol activo */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE5F2] bg-white px-4 py-3 text-xs shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant={roleInfo.accessLevel === 'agregado' ? 'demo' : effectiveTerritory !== 'all' ? 'info' : 'live'}>
            {roleInfo.name}
          </Badge>
          <span className="text-[#53647A]">
            <strong className="text-[#1E3264]">Permiso:</strong> {roleInfo.permissionLevel}
          </span>
          <span className="text-[#53647A]">
            <strong className="text-[#1E3264]">LOPDP:</strong> {roleInfo.accessLevel}
          </span>
          <span className="inline-flex items-center gap-1 text-[#53647A]">
            {effectiveTerritory !== 'all' && <Lock className="h-3.5 w-3.5 text-[#BC821B]" aria-hidden="true" />}
            <strong className="text-[#1E3264]">Alcance:</strong>{' '}
            {getTerritoryScopeLabel(effectiveTerritory, roleInfo.accessLevel)}
          </span>
        </div>
        <div className="text-[#53647A]">
          <strong className="text-[#1E3264]">Corte:</strong> {formatCutDate(data.cut)} · {data.mode}
        </div>
      </div>

      {/* KPIs específicos por rol */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {renderRoleKpis(data, roleInfo.viewType)}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.25fr_0.95fr]">
        <Card
          title="Explorar módulos autorizados"
          subtitle={`Accesos habilitados para ${roleInfo.name} (${quickLinks.length} módulos)`}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {quickLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.path)}
                className="flex min-h-[76px] items-center gap-3 rounded-xl border border-[#DCE5F2] bg-white p-3.5 text-left transition hover:border-[#009DC0] hover:bg-[#F5FBFE]"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#E7F8FB] text-[#006C82]">
                  {ICONS[item.icon]}
                </span>
                <span className="min-w-0">
                  <strong className="block text-sm font-bold text-[#1E3264]">{item.title}</strong>
                  <small className="block text-xs text-[#53647A]">{item.caption}</small>
                </span>
              </button>
            ))}
          </div>
        </Card>

        {roleInfo.viewType === 'operaciones' || roleInfo.viewType === 'jefatura' ? (
          <Card
            title={
              roleInfo.viewType === 'jefatura'
                ? `Alertas en tu territorio (${effectiveTerritory})`
                : 'Incidencias operativas prioritarias (ARCH y Bloqueos)'
            }
            subtitle="Haz clic en cualquier bodega para inspeccionar su ficha técnica"
          >
            {data.operationalAlerts.length === 0 ? (
              <p className="m-0 text-xs text-[#53647A]">Sin alertas activas en el ámbito actual.</p>
            ) : (
              <div className="grid max-h-[260px] gap-2 overflow-y-auto pr-1">
                {data.operationalAlerts.map((alert) => (
                  <button
                    key={alert.idBodega}
                    type="button"
                    onClick={() => openWarehouseDrawer(alert.idBodega)}
                    className="flex items-start justify-between gap-2 rounded-xl border border-[#DCE5F2] bg-[#F8FBFD] p-2.5 text-left text-xs transition hover:border-[#009DC0] hover:bg-[#EEF8FC]"
                  >
                    <div className="min-w-0">
                      <strong className="block truncate text-[#1E3264]">{alert.bodega}</strong>
                      <span className="block text-[11px] text-[#53647A]">
                        {alert.province || 'Sin provincia'} · {alert.canton}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-[#73500D]">{alert.reason}</span>
                    </div>
                    <Badge variant={alert.severity === 'danger' ? 'danger' : 'demo'}>
                      {alert.severity === 'danger' ? 'Bloqueada' : 'ARCH'}
                    </Badge>
                  </button>
                ))}
              </div>
            )}
          </Card>
        ) : (
          <Card
            title="Bodegas por provincia y modalidad"
            subtitle={
              effectiveTerritory === 'all'
                ? 'Comparativa territorial dentro de los polígonos ADM1'
                : `Desglose exclusivo de ${effectiveTerritory}`
            }
          >
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.provinceBreakdown} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EDF5" />
                  <XAxis dataKey="province" tick={{ fill: '#53647A', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#53647A', fontSize: 12 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="meta" name="Modalidad Meta" fill="#009DC0" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="cupo" name="Modalidad Cupo" fill="#F4A713" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="blocked" name="Bloqueadas" fill="#C83F49" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}
      </div>

      <p className="lojagas-note m-0">
        {roleInfo.description} Los datos provienen del corte real de Odoo (14 de diciembre de 2026) y se entregan filtrados por el API Gateway según tu perfil y alcance territorial.
      </p>
    </div>
  );
}
