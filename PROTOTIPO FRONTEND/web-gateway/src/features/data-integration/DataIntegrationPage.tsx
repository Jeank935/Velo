import { ModuleHero } from '@/components/layout/ModuleHero';
import { Card } from '@/components/ui/Card';
import { ResultTable } from '@/components/ui/ResultTable';
import { useResource } from '@/services/api/endpoints';
import { Database } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { gatewayClient } from '@/services/api/gatewayClient';
import { Button } from '@/components/ui/Button';

interface Run {
  inicio: string;
  estado: string;
  leidos: number;
  insertados: number;
  actualizados: number;
  rechazados: number;
  mensaje: string;
}
interface Issue {
  id: number;
  tipo: string;
  estado: string;
  entidad: string;
  entidadId: string;
}
export default function DataIntegrationPage() {
  const cache = useQueryClient();
  const runs = useResource<Run[]>('/quality/sync-runs');
  const summary = useResource<{ tipo: string; estado: string; casos: number }[]>('/quality/summary');
  const issues = useResource<{ datos: Issue[] }>('/quality/issues', { estado: 'pendiente', limite: 200 });
  const review = useMutation({
    mutationFn: (id: number) => gatewayClient.patch('/quality/issues/' + id, { estado: 'revisada' }),
    onSuccess: () => cache.invalidateQueries(),
  });
  return (
    <div className="grid gap-4">
      <ModuleHero
        title="Integración y calidad"
        overline="Administración"
        icon={<Database />}
        description="Consulta las cargas de Odoo y revisa los registros pendientes en la base analítica."
      />
      {[runs, summary, issues].some((q) => q.isError) && (
        <p role="alert">No se pudieron consultar todos los registros.</p>
      )}
      <Card title="Sincronizaciones recientes">
        {runs.data && (
          <ResultTable
            columns={['Inicio', 'Estado', 'Leídos', 'Insertados', 'Actualizados', 'Rechazados', 'Detalle']}
            rows={runs.data.map((r) => [
              new Date(r.inicio).toLocaleString('es-EC'),
              r.estado,
              r.leidos,
              r.insertados,
              r.actualizados,
              r.rechazados,
              r.mensaje,
            ])}
          />
        )}
      </Card>
      <Card title="Calidad de los datos">
        {summary.data && (
          <ResultTable
            columns={['Tipo', 'Estado', 'Casos']}
            rows={summary.data.map((r) => [r.tipo, r.estado, r.casos])}
          />
        )}
      </Card>
      <Card title="Incidencias pendientes" subtitle="Hasta 200 por consulta">
        {review.isError && <p role="alert">No se pudo guardar la revisión.</p>}
        {issues.data && (
          <ResultTable
            columns={['Entidad', 'Identificador', 'Tipo', 'Acción']}
            rows={issues.data.datos.map((i) => [
              i.entidad,
              i.entidadId,
              i.tipo,
              <Button disabled={review.isPending} onClick={() => review.mutate(i.id)}>
                Marcar revisada
              </Button>,
            ])}
          />
        )}
      </Card>
    </div>
  );
}
