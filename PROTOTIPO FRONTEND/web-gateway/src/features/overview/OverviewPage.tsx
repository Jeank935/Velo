import { useNavigate } from 'react-router-dom';
import {
  Database,
  Home,
  Layers,
  Map as MapIcon,
  LineChart,
  ShieldCheck,
  Sparkles,
  Target,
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
import { Card } from '@/components/ui/Card';
import { KpiCard } from '@/components/ui/KpiCard';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { useOverviewQuery } from '@/services/api/endpoints';
import type { ModuleDefinition } from '@/shared/contracts';
import { isModulePermitted, MODULES } from '@/shared/rbac/roles';
import { formatBandText, formatCutDate, formatNumber, formatPercent } from '@/shared/utils/format';
import { useAuthStore } from '@/stores/useAuthStore';

const ICONS: Record<ModuleDefinition['icon'], JSX.Element> = {
  home: <Home className="h-5 w-5" aria-hidden="true" />,
  target: <Target className="h-5 w-5" aria-hidden="true" />,
  map: <MapIcon className="h-5 w-5" aria-hidden="true" />,
  chart: <LineChart className="h-5 w-5" aria-hidden="true" />,
  database: <Database className="h-5 w-5" aria-hidden="true" />,
  spark: <Sparkles className="h-5 w-5" aria-hidden="true" />,
  shield: <ShieldCheck className="h-5 w-5" aria-hidden="true" />,
};

export default function OverviewPage() {
  const navigate = useNavigate();
  const role = useAuthStore((s) => s.session?.role ?? 'invitado');
  const { data, isLoading } = useOverviewQuery();

  if (isLoading || !data) {
    return <LoadingSkeleton label="Cargando visión general..." />;
  }

  const quickLinks = MODULES.filter((m) => m.id !== 'home' && isModulePermitted(role, m.id));

  return (
    <div className="grid gap-4">
      <ModuleHero
        overline="Analítica comercial y operativa"
        title="Visión general"
        description="Consulta el corte agregado de distribuidores y recursos operativos de Odoo y explora la presencia de bodegas por provincia."
        icon={<Home className="h-6 w-6" />}
      />

      <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#53647A] sm:text-sm">
        <span>
          <strong className="text-[#1E3264]">Corte de origen:</strong> {formatCutDate(data.cut)} (Ecuador)
        </span>
        <span>
          <strong className="text-[#1E3264]">Modalidad:</strong> {data.mode}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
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
          value={data.quotaExactPct !== null ? formatPercent(data.quotaExactPct) : formatBandText(data.quotaBandStart)}
          caption={
            data.quotaExactPct !== null
              ? `Banda ${formatBandText(data.quotaBandStart)} (98 cupos conciliados)`
              : 'Banda agregada en cupos conciliados'
          }
          icon={<LineChart className="h-[18px] w-[18px]" />}
          highlight
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_0.9fr]">
        <Card
          title="Explorar módulos"
          subtitle="Accesos habilitados según tu perfil RBAC actual"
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

        <Card
          title="Bodegas por provincia y modalidad"
          subtitle="Comparativa territorial dentro de los polígonos ADM1"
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
      </div>

      <p className="lojagas-note m-0">
        Las cifras provienen del corte real extraído de Odoo (<code>Ambiente 2</code>) el 14 de diciembre de 2026 y se consumen a través del cliente único <code>api-gateway</code> con filtrado de permisos RBAC/LOPDP.
      </p>
    </div>
  );
}
