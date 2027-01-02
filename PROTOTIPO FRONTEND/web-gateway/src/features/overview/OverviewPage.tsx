import { ModuleHero } from '@/components/layout/ModuleHero';
import { Card } from '@/components/ui/Card';
import { ResultTable } from '@/components/ui/ResultTable';
import { useResource } from '@/services/api/endpoints';
import { Link } from 'react-router-dom';
import { ChartColumn, MapPin, Warehouse, Users, CircleCheck } from 'lucide-react';
import { KpiCard } from '@/components/ui/KpiCard';
import { MODULES } from '@/shared/rbac/roles';
import { useAuthStore } from '@/stores/useAuthStore';
import { useRbacPolicyStore } from '@/stores/useRbacPolicyStore';

interface Summary {
  corte: string | null;
  distribuidores: number;
  bodegas: number;
  bodegasActivas: number;
  bodegasEnMapa: number;
  competidores: number;
  plantas: number;
}

export default function OverviewPage() {
  const role = useAuthStore((s) => s.session?.role ?? 'invitado');
  const views = useRbacPolicyStore((s) => s.viewsByRole[role]);
  const { data, isLoading } = useResource<Summary>('/performance/dashboard/executive');
  if (!data)
    return <p role="status">{isLoading ? 'Consultando indicadores…' : 'No se pudo consultar el resumen.'}</p>;
  return (
    <div className="grid gap-5">
      <ModuleHero
        overline="Loja Gas · Inicio"
        title="Resumen territorial"
        icon={<ChartColumn />}
        description={
          data.corte
            ? 'Última carga en PostgreSQL · ' + new Date(data.corte).toLocaleString('es-EC')
            : 'Sin cargas finalizadas'
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Distribuidores"
          value={String(data.distribuidores)}
          caption="Con bodegas visibles"
          icon={<Users />}
        />
        <KpiCard
          label="Bodegas"
          value={String(data.bodegas)}
          caption="En tu ámbito de consulta"
          icon={<Warehouse />}
        />
        <KpiCard
          label="Activas"
          value={String(data.bodegasActivas)}
          caption="Sin bloqueo"
          icon={<CircleCheck />}
        />
        <KpiCard
          label="En el mapa"
          value={String(data.bodegasEnMapa)}
          caption={String(data.bodegas - data.bodegasEnMapa) + ' sin asignación provincial'}
          icon={<MapPin />}
          highlight
        />
      </div>
      <Card title="Módulos de tu cuenta">
        <div className="grid gap-3 p-4 sm:grid-cols-2">
          {MODULES.filter((m) => m.id !== 'home' && views.includes(m.id)).map((m) => (
            <Link
              key={m.id}
              className="rounded-xl border border-slate-300 p-4 text-[#17345c] hover:border-cyan-700"
              to={m.path}
            >
              <strong>{m.title} →</strong>
              <p className="mt-1 text-sm">{m.caption}</p>
            </Link>
          ))}
        </div>
      </Card>
      <Card title="Otras capas">
        <ResultTable
          columns={['Capa', 'Registros']}
          rows={[
            ['Bodegas de la competencia', data.competidores],
            ['Plantas registradas', data.plantas],
          ]}
        />
      </Card>
    </div>
  );
}
