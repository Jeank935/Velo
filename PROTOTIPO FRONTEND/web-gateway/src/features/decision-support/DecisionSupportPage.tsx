import { ModuleHero } from '@/components/layout/ModuleHero';
import { Card } from '@/components/ui/Card';
import { ResultTable } from '@/components/ui/ResultTable';
import { useResource } from '@/services/api/endpoints';
import { useState } from 'react';
import { Target } from 'lucide-react';
import { useCatalog } from '@/services/api/endpoints';
import { useFilterStore } from '@/stores/useFilterStore';

interface Recommendation {
  nombre: string;
  periodo: string;
  tipo: string;
  brecha: number;
  demanda: number;
  motivo: string;
}
export default function DecisionSupportPage() {
  const [weight, change] = useState(50);
  const { period, province, setPeriod, setProvince } = useFilterStore();
  const catalog = useCatalog();
  const params = {
    periodo: period || undefined,
    provincia: province === 'all' ? undefined : province === 'Loja' ? '11' : '19',
  };
  const results = useResource<Recommendation[]>('/recommendations', params);
  const coverage = useResource<{
    zonas: { nombre: string; bodegasLojagas: number; bodegasCompetencia: number }[];
  }>('/territorial/coverage', params);
  const ranked = results.data
    ?.map((r) => ({ ...r, score: (weight * r.brecha + (100 - weight) * r.demanda) / 100 }))
    .sort((a, b) => b.score - a.score);
  return (
    <div className="grid gap-4">
      <ModuleHero
        title="Prioridades de expansión"
        icon={<Target />}
        overline="Soporte a decisiones"
        description="Compara la presencia por provincia y pondera la brecha y la demanda de cada recomendación disponible."
      />
      <div className="flex flex-wrap gap-5">
        <label>
          Provincia{' '}
          <select value={province} onChange={(e) => setProvince(e.target.value as typeof province)}>
            <option value="all">Todas las autorizadas</option>
            <option>Loja</option>
            <option>Zamora Chinchipe</option>
          </select>
        </label>
        <label>
          Período{' '}
          <select value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="">Último disponible</option>
            {catalog.data?.periodos.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
      </div>
      <Card title="Presencia actual por provincia">
        {coverage.data ? (
          <ResultTable
            columns={['Provincia', 'Bodegas Loja Gas', 'Competencia']}
            rows={coverage.data.zonas.map((z) => [z.nombre, z.bodegasLojagas, z.bodegasCompetencia])}
          />
        ) : (
          <p>{coverage.isError ? 'Error de cobertura' : 'Consultando…'}</p>
        )}
      </Card>
      <Card title="Recomendaciones por cantón">
        <label className="flex gap-4 p-4">
          Brecha {weight}% · Demanda {100 - weight}%
          <input type="range" value={weight} onChange={(e) => change(+e.target.value)} />
        </label>
        {ranked ? (
          <ResultTable
            columns={['Cantón', 'Período', 'Tipo', 'Puntaje', 'Motivo']}
            rows={ranked.map((r) => [r.nombre, r.periodo, r.tipo, r.score.toFixed(2), r.motivo])}
            empty="No hay recomendaciones registradas para esta selección."
          />
        ) : (
          <p>{results.isError ? 'Error de recomendaciones' : 'Consultando…'}</p>
        )}
      </Card>
    </div>
  );
}
