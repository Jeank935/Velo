import { useEffect, useMemo, useState } from 'react';
import { GitCompareArrows, Lock, RotateCcw, Sparkles } from 'lucide-react';
import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { DynamicFilterBar } from '@/components/filters/DynamicFilterBar';
import { ModuleHero } from '@/components/layout/ModuleHero';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { useDecisionAnalysisQuery, useGisWarehousesQuery } from '@/services/api/endpoints';
import type { ExpansionDecisionStatus } from '@/shared/contracts';
import { getRoleCapabilities, ROLES } from '@/shared/rbac/roles';
import { formatNumber } from '@/shared/utils/format';
import { useAuthStore } from '@/stores/useAuthStore';
import { useFilterStore } from '@/stores/useFilterStore';
import { useOperationalStateStore } from '@/stores/useOperationalStateStore';
import { useRbacPolicyStore } from '@/stores/useRbacPolicyStore';
import { useUiStore } from '@/stores/useUiStore';

const DEFAULT_WEIGHTS = { presence: 30, utilization: 35, fleet: 20, health: 15 };

export default function DecisionSupportPage() {
  const role = useAuthStore((s) => s.session?.role ?? 'invitado');
  const capabilities = getRoleCapabilities(role);
  const effectiveTerritory = useRbacPolicyStore((s) => s.territoryByRole[role]);

  const province = useFilterStore((s) => s.province);
  const addToast = useUiStore((s) => s.addToast);
  const { data: gisData } = useGisWarehousesQuery();
  const { data, isLoading } = useDecisionAnalysisQuery();

  const expansionDecisions = useOperationalStateStore((s) => s.expansionDecisions);
  const setExpansionDecision = useOperationalStateStore((s) => s.setExpansionDecision);

  const [wPresence, setWPresence] = useState(DEFAULT_WEIGHTS.presence);
  const [wUtilization, setWUtilization] = useState(DEFAULT_WEIGHTS.utilization);
  const [wFleet, setWFleet] = useState(DEFAULT_WEIGHTS.fleet);
  const [wHealth, setWHealth] = useState(DEFAULT_WEIGHTS.health);

  const [zoneA, setZoneA] = useState('');
  const [zoneB, setZoneB] = useState('');

  const rankedCantons = useMemo(() => {
    const metrics = data?.cantonMetrics || [];
    const maxWh = Math.max(1, ...metrics.map((m) => m.warehouses));
    const maxFleet = Math.max(1, ...metrics.map((m) => m.fleetCapacity));
    const totalWeight = Math.max(1, wPresence + wUtilization + wFleet + wHealth);

    return metrics
      .map((m) => {
        const presenceScore = (m.warehouses / maxWh) * 100;
        const utilScore = Math.min(100, m.utilizationPct);
        const fleetScore = (m.fleetCapacity / maxFleet) * 100;
        const healthScore = m.healthyRatioPct;

        const score = Math.round(
          (presenceScore * wPresence +
            utilScore * wUtilization +
            fleetScore * wFleet +
            healthScore * wHealth) /
            totalWeight
        );

        return { ...m, score };
      })
      .sort((a, b) => b.score - a.score);
  }, [data?.cantonMetrics, wPresence, wUtilization, wFleet, wHealth]);

  useEffect(() => {
    if (rankedCantons.length === 0) return;
    const keys = rankedCantons.map((c) => `${c.canton}::${c.province}`);
    if (!zoneA || !keys.includes(zoneA)) {
      setZoneA(keys[0]);
    }
    if (!zoneB || !keys.includes(zoneB)) {
      setZoneB(keys[1] || keys[0]);
    }
  }, [rankedCantons, zoneA, zoneB]);

  if (isLoading || !data) {
    return <LoadingSkeleton label="Cargando soporte a decisiones..." />;
  }

  const canPlan = capabilities.canManageExpansionPlan;
  const activeProvince = effectiveTerritory !== 'all' ? effectiveTerritory : province;

  const handleRestoreWeights = () => {
    setWPresence(DEFAULT_WEIGHTS.presence);
    setWUtilization(DEFAULT_WEIGHTS.utilization);
    setWFleet(DEFAULT_WEIGHTS.fleet);
    setWHealth(DEFAULT_WEIGHTS.health);
    addToast('Escenario multicriterio restaurado a valores base (T-09).', 'info');
  };

  const handleDecisionChange = (cantonKey: string, status: ExpansionDecisionStatus, cantonLabel: string) => {
    setExpansionDecision(cantonKey, status);
    addToast(`Decisión territorial para ${cantonLabel}: ${status}.`, 'good');
  };

  const zoneAData = rankedCantons.find((c) => `${c.canton}::${c.province}` === zoneA) || rankedCantons[0];
  const zoneBData = rankedCantons.find((c) => `${c.canton}::${c.province}` === zoneB) || rankedCantons[1];

  return (
    <div className="grid gap-4">
      <ModuleHero
        overline="Soporte a la toma de decisiones (CU-5.1–5.3)"
        title="Toma de decisiones"
        description={
          canPlan
            ? 'Simula escenarios multicriterio, compara zonas, evalúa brechas y prioriza decisiones de expansión comercial.'
            : `Consulta indicadores geográficos y comparativas cantonales (CU-5.1). La planeación estratégica corresponde a Gerencia y Jefatura Comercial.`
        }
        accentColor={ROLES[role].accentColor}
        icon={<Sparkles className="h-6 w-6" />}
      />

      <DynamicFilterBar
        availableCantons={gisData?.availableCantons || []}
        availableProducts={gisData?.availableProducts || []}
        availableDistributors={gisData?.availableDistributors || []}
        showExtendedFilters={false}
      />

      {/* Banner estratégico */}
      <section className="relative overflow-hidden rounded-[18px] border border-[#193B6A] bg-gradient-to-br from-[#142C57] to-[#1E4675] p-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-[640px]">
            <h2 className="m-0 text-xl font-extrabold tracking-tight">
              Simulador multicriterio de priorización territorial
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#C9E0F3]">
              {canPlan
                ? 'Ajusta los pesos operativos para evaluar cantones según presencia instalada, consumo de cupo, capacidad vehicular y salud ARCH.'
                : 'Modo consulta de indicadores (CU-5.1): puedes comparar zonas e inspeccionar las brechas detectadas.'}
            </p>
          </div>
          <div className="text-right">
            <span className="block text-xs uppercase tracking-wider text-[#A9EAF4]">
              Top localidad actual
            </span>
            <strong className="text-2xl font-extrabold text-[#75E6EF]">
              {rankedCantons[0]?.canton || '—'} ({rankedCantons[0]?.score ?? 0} pts)
            </strong>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[0.95fr_1.05fr]">
        {/* Sliders de ponderación + Priorización */}
        <Card
          title="Ponderaciones y priorización de expansión (CU-5.2)"
          subtitle={
            canPlan
              ? 'Recalcula el ranking en vivo y asigna estado de decisión por cantón'
              : 'Ponderaciones bloqueadas en modo consulta para este rol'
          }
          action={
            canPlan ? (
              <Button size="sm" onClick={handleRestoreWeights}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Restaurar pesos
              </Button>
            ) : (
              <Badge variant="demo">
                <Lock className="mr-1 inline h-3 w-3" aria-hidden="true" />
                Solo consulta (CU-5.1)
              </Badge>
            )
          }
        >
          <div className="grid gap-4">
            {[
              ['Presencia de bodegas', wPresence, setWPresence],
              ['Utilización de cupo (%)', wUtilization, setWUtilization],
              ['Capacidad de flota (cilindros)', wFleet, setWFleet],
              ['Salud operativa / ARCH', wHealth, setWHealth],
            ].map(([label, val, setter]) => (
              <label key={label as string} className="grid gap-1 text-xs font-bold text-[#1E3264]">
                <div className="flex justify-between">
                  <span>{label as string}</span>
                  <span className="text-[#006C82] tabular-nums">{val as number} %</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  disabled={!canPlan}
                  value={val as number}
                  onChange={(e) => (setter as (n: number) => void)(Number(e.target.value))}
                  className="w-full accent-[#009DC0] disabled:cursor-not-allowed disabled:opacity-50"
                />
              </label>
            ))}

            <div className="mt-2 grid gap-2">
              <h3 className="m-0 text-xs font-extrabold uppercase tracking-wider text-[#53647A]">
                Ranking por localidad (Top 6)
              </h3>
              {rankedCantons.slice(0, 6).map((c, idx) => {
                const key = `${c.canton}::${c.province}`;
                const decision = expansionDecisions[key] ?? 'En evaluación';
                return (
                  <div
                    key={key}
                    className="grid grid-cols-[28px_1fr_auto] items-center gap-3 rounded-xl border border-[#E5EDF4] px-3 py-2 text-xs"
                  >
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#EDF9FB] font-extrabold text-[#006C82]">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <strong className="block truncate text-[#1E3264]">{c.canton}</strong>
                      <span className="text-[11px] text-[#53647A]">
                        {c.province} · {c.warehouses} bod. · {c.utilizationPct}% uso
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {canPlan ? (
                        <select
                          aria-label={`Estado de expansión para ${c.canton}`}
                          value={decision}
                          onChange={(e) =>
                            handleDecisionChange(
                              key,
                              e.target.value as ExpansionDecisionStatus,
                              c.canton
                            )
                          }
                          className="rounded-lg border border-[#DCE5F2] bg-[#F8FBFD] px-2 py-1 text-[11px] font-bold text-[#1E3264]"
                        >
                          <option value="En evaluación">En evaluación</option>
                          <option value="Priorizada">Priorizada</option>
                          <option value="Aprobada">Aprobada</option>
                        </select>
                      ) : (
                        <Badge variant={decision === 'Aprobada' ? 'live' : decision === 'Priorizada' ? 'info' : 'gray'}>
                          {decision}
                        </Badge>
                      )}
                      <strong className="text-sm font-extrabold text-[#1E3264] tabular-nums">
                        {c.score} pts
                      </strong>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>

        {/* Gráfico dispersión + Comparador de 2 zonas (CU-5.1.4 / T-01) */}
        <div className="grid gap-4">
          <Card
            title="Comparador territorial lado a lado (CU-5.1.4 / T-01)"
            subtitle="Contrasta indicadores geográficos y operativos entre dos cantones"
            action={<GitCompareArrows className="h-4 w-4 text-[#006C82]" aria-hidden="true" />}
          >
            {rankedCantons.length === 0 ? (
              <p className="m-0 text-xs text-[#53647A]">No hay cantones disponibles con los filtros actuales.</p>
            ) : (
              <div className="grid gap-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    aria-label="Seleccionar Zona A"
                    value={zoneA}
                    onChange={(e) => setZoneA(e.target.value)}
                    className="min-h-[38px] rounded-lg border border-[#67768A] bg-white px-2.5 text-xs font-bold text-[#1E3264]"
                  >
                    {rankedCantons.map((c) => (
                      <option key={`a-${c.canton}-${c.province}`} value={`${c.canton}::${c.province}`}>
                        Zona A: {c.canton} ({c.province})
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Seleccionar Zona B"
                    value={zoneB}
                    onChange={(e) => setZoneB(e.target.value)}
                    className="min-h-[38px] rounded-lg border border-[#67768A] bg-white px-2.5 text-xs font-bold text-[#1E3264]"
                  >
                    {rankedCantons.map((c) => (
                      <option key={`b-${c.canton}-${c.province}`} value={`${c.canton}::${c.province}`}>
                        Zona B: {c.canton} ({c.province})
                      </option>
                    ))}
                  </select>
                </div>

                {zoneAData && zoneBData && (
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                        <th className="p-2">Indicador</th>
                        <th className="p-2 text-right">{zoneAData.canton}</th>
                        <th className="p-2 text-right">{zoneBData.canton}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-[#EDF2F7]">
                        <td className="p-2 font-semibold">Bodegas geolocalizadas</td>
                        <td className="p-2 text-right font-bold tabular-nums">{zoneAData.warehouses}</td>
                        <td className="p-2 text-right font-bold tabular-nums">{zoneBData.warehouses}</td>
                      </tr>
                      <tr className="border-b border-[#EDF2F7]">
                        <td className="p-2 font-semibold">Cupo asignado (cil.)</td>
                        <td className="p-2 text-right tabular-nums">
                          {formatNumber(zoneAData.assignedQuota)}
                        </td>
                        <td className="p-2 text-right tabular-nums">
                          {formatNumber(zoneBData.assignedQuota)}
                        </td>
                      </tr>
                      <tr className="border-b border-[#EDF2F7]">
                        <td className="p-2 font-semibold">Utilización de cupo</td>
                        <td className="p-2 text-right font-bold text-[#006C82] tabular-nums">
                          {zoneAData.utilizationPct} %
                        </td>
                        <td className="p-2 text-right font-bold text-[#006C82] tabular-nums">
                          {zoneBData.utilizationPct} %
                        </td>
                      </tr>
                      <tr className="border-b border-[#EDF2F7]">
                        <td className="p-2 font-semibold">Capacidad de flota (cil.)</td>
                        <td className="p-2 text-right tabular-nums">
                          {formatNumber(zoneAData.fleetCapacity)}
                        </td>
                        <td className="p-2 text-right tabular-nums">
                          {formatNumber(zoneBData.fleetCapacity)}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2 font-semibold">Puntaje multicriterio</td>
                        <td className="p-2 text-right font-extrabold text-[#1E3264] tabular-nums">
                          {zoneAData.score} pts
                        </td>
                        <td className="p-2 text-right font-extrabold text-[#1E3264] tabular-nums">
                          {zoneBData.score} pts
                        </td>
                      </tr>
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </Card>

          <Card
            title="Matriz Cupo Asignado vs % de Utilización"
            subtitle="Tamaño de burbuja proporcional al número de bodegas por cantón"
          >
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 10, right: 18, bottom: 10, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EDF5" />
                  <XAxis
                    type="number"
                    dataKey="assignedQuota"
                    name="Cupo asignado"
                    tick={{ fill: '#53647A', fontSize: 11 }}
                  />
                  <YAxis
                    type="number"
                    dataKey="utilizationPct"
                    name="Utilización %"
                    unit="%"
                    tick={{ fill: '#53647A', fontSize: 11 }}
                  />
                  <ZAxis type="number" dataKey="warehouses" range={[60, 420]} name="Bodegas" />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3' }}
                    formatter={(value: number, name: string) => [
                      name === 'Utilización %' ? `${value}%` : formatNumber(value),
                      name,
                    ]}
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.canton
                        ? `${payload[0].payload.canton} (${payload[0].payload.province})`
                        : ''
                    }
                  />
                  <Scatter name="Cantones" data={rankedCantons} fill="#009DC0" />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>

      {/* Brechas de cobertura (CU-5.3) + Evidencia */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <Card
          title="Brechas de cobertura y posicionamiento territorial (CU-5.3)"
          subtitle="Cantones con baja presencia instalada, alta presión de cupo o bloqueos operativos"
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                  <th className="p-2.5">Cantón</th>
                  <th className="p-2.5 text-right">Bodegas</th>
                  <th className="p-2.5 text-right">Uso %</th>
                  <th className="p-2.5">Brecha</th>
                  <th className="p-2.5">Diagnóstico</th>
                </tr>
              </thead>
              <tbody>
                {data.coverageGaps.map((g) => (
                  <tr key={`${g.province}-${g.canton}`} className="border-b border-[#EDF2F7]">
                    <td className="p-2.5 font-bold text-[#1E3264]">
                      {g.canton}
                      <span className="block font-normal text-[#53647A]">{g.province}</span>
                    </td>
                    <td className="p-2.5 text-right tabular-nums">{g.warehouses}</td>
                    <td className="p-2.5 text-right tabular-nums">{g.utilizationPct} %</td>
                    <td className="p-2.5">
                      <Badge variant={g.gapLevel === 'Alta' ? 'danger' : g.gapLevel === 'Media' ? 'demo' : 'info'}>
                        {g.gapLevel}
                      </Badge>
                    </td>
                    <td className="p-2.5 text-[#53647A]">{g.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="grid gap-4 content-start">
          <Card title="Evidencia provincial" subtitle="Ámbito territorial activo">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                  <th className="p-2.5">Provincia</th>
                  <th className="p-2.5 text-right">Bodegas</th>
                </tr>
              </thead>
              <tbody>
                {(['Loja', 'Zamora Chinchipe'] as const).map((name) => (
                  <tr
                    key={name}
                    aria-current={activeProvince === name ? 'true' : undefined}
                    className={`border-b border-[#EDF2F7] ${
                      activeProvince === name ? 'bg-[#FFF5DF]' : ''
                    }`}
                  >
                    <th scope="row" className="p-2.5 font-bold text-[#1E3264]">
                      {name}
                    </th>
                    <td className="p-2.5 text-right font-extrabold tabular-nums">
                      {formatNumber(data.territoryCounts[name])}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <Card title="Insumos pendientes" subtitle="Brechas identificadas para expansión">
            <ul className="m-0 list-disc space-y-2 pl-4 text-xs text-[#53647A]">
              <li>Demanda y población por territorio (INEC) para medir cobertura real.</li>
              <li>Ventas históricas y presencia de competencia verificada en campo.</li>
              <li>Validación de ubicaciones y reglas de expansión con Jefatura y Gerencia.</li>
            </ul>
          </Card>
        </div>
      </div>

      {/* Recomendaciones AI Engine */}
      <Card
        title="Recomendaciones priorizadas (ai-recommendation-engine)"
        subtitle="Acciones derivadas automáticamente de los hallazgos del corte Odoo"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {data.recommendations.map((rec) => (
            <div key={rec.id} className="rounded-xl border border-[#DCE5F2] bg-[#F8FBFD] p-4 text-xs">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <strong className="text-sm text-[#1E3264]">{rec.title}</strong>
                <Badge variant={rec.priority === 'Alta' ? 'danger' : rec.priority === 'Media' ? 'demo' : 'info'}>
                  Prioridad {rec.priority}
                </Badge>
              </div>
              <p className="m-0 leading-relaxed text-[#53647A]">{rec.detail}</p>
              <p className="mt-2 font-bold text-[#006C82]">{rec.impact}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
