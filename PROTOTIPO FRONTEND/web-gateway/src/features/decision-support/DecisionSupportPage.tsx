import { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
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
import { Card } from '@/components/ui/Card';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { useDecisionAnalysisQuery, useGisWarehousesQuery } from '@/services/api/endpoints';
import { formatNumber } from '@/shared/utils/format';
import { useFilterStore } from '@/stores/useFilterStore';

export default function DecisionSupportPage() {
  const province = useFilterStore((s) => s.province);
  const { data: gisData } = useGisWarehousesQuery();
  const { data, isLoading } = useDecisionAnalysisQuery();

  const [wPresence, setWPresence] = useState(30);
  const [wUtilization, setWUtilization] = useState(35);
  const [wFleet, setWFleet] = useState(20);
  const [wHealth, setWHealth] = useState(15);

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

  if (isLoading || !data) {
    return <LoadingSkeleton label="Cargando soporte a decisiones..." />;
  }

  return (
    <div className="grid gap-4">
      <ModuleHero
        overline="Comparación territorial (CU-5.1–5.3)"
        title="Toma de decisiones"
        description="Compara presencia registrada de bodegas, ajusta ponderaciones multicriterio y revisa recomendaciones generadas sobre el corte de Odoo."
        icon={<Sparkles className="h-6 w-6" />}
      />

      <DynamicFilterBar
        availableCantons={gisData?.availableCantons || []}
        availableProducts={gisData?.availableProducts || []}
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
              Ajusta los pesos operativos para evaluar cantones de Loja y Zamora Chinchipe según presencia instalada, presión de consumo de cupo, capacidad vehicular y salud regulatoria ARCH.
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        {/* Sliders de ponderación */}
        <Card
          title="Ponderaciones de evaluación"
          subtitle="Las ponderaciones recalculan el ranking cantonal en tiempo real"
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
                  value={val as number}
                  onChange={(e) => (setter as (n: number) => void)(Number(e.target.value))}
                  className="w-full accent-[#009DC0]"
                />
              </label>
            ))}

            <div className="mt-2 grid gap-2">
              <h3 className="m-0 text-xs font-extrabold uppercase tracking-wider text-[#53647A]">
                Ranking por localidad (Top 6)
              </h3>
              {rankedCantons.slice(0, 6).map((c, idx) => (
                <div
                  key={`${c.canton}-${c.province}`}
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
                  <strong className="text-sm font-extrabold text-[#1E3264] tabular-nums">
                    {c.score} pts
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Gráfico dispersión + evidencia */}
        <div className="grid gap-4">
          <Card
            title="Matriz Cupo Asignado vs % de Utilización"
            subtitle="Tamaño de burbuja proporcional al número de bodegas por cantón"
          >
            <div className="h-[270px] w-full">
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Card title="Evidencia disponible" subtitle="La provincia seleccionada se resalta">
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
                      aria-current={province === name ? 'true' : undefined}
                      className={`border-b border-[#EDF2F7] ${
                        province === name ? 'bg-[#FFF5DF]' : ''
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
                <li>Ventas históricas y presencia de competencia para comparar oportunidad.</li>
                <li>Validación en campo de ubicaciones y reglas de expansión con el equipo.</li>
              </ul>
            </Card>
          </div>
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

      <p className="lojagas-note m-0">
        Un mayor número de bodegas indica mayor presencia registrada. Para estimar cobertura de servicio se necesita un denominador territorial (población/hogares) y criterios de capacidad.
      </p>
    </div>
  );
}
