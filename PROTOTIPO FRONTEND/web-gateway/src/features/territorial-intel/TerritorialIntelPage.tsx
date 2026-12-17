import { MapPin, Target } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DynamicFilterBar } from '@/components/filters/DynamicFilterBar';
import { ModuleHero } from '@/components/layout/ModuleHero';
import { GeoMapViewer } from '@/components/map/GeoMapViewer';
import { Card } from '@/components/ui/Card';
import { KpiCard } from '@/components/ui/KpiCard';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import {
  useGeographyQuery,
  useGisWarehousesQuery,
  useTerritorialCoverageQuery,
} from '@/services/api/endpoints';
import type { ProvinceFilter } from '@/shared/contracts';
import { formatNumber } from '@/shared/utils/format';
import { useFilterStore } from '@/stores/useFilterStore';
import { useUiStore } from '@/stores/useUiStore';

export default function TerritorialIntelPage() {
  const province = useFilterStore((s) => s.province);
  const setProvince = useFilterStore((s) => s.setProvince);
  const openWarehouseDrawer = useUiStore((s) => s.openWarehouseDrawer);
  const announce = useUiStore((s) => s.announce);

  const { data: geography, isLoading: geoLoading } = useGeographyQuery();
  const { data: gisData, isLoading: gisLoading } = useGisWarehousesQuery();
  const { data, isLoading } = useTerritorialCoverageQuery();

  if (geoLoading || gisLoading || isLoading || !geography || !gisData || !data) {
    return <LoadingSkeleton label="Cargando inteligencia territorial..." />;
  }

  const handleProvince = (next: ProvinceFilter) => {
    setProvince(next);
    announce(`Provincia: ${next === 'all' ? 'Ambas provincias' : next}`);
  };

  return (
    <div className="grid gap-4">
      <ModuleHero
        overline="Bodegas por provincia (CU-1.1–1.3)"
        title="Inteligencia territorial"
        description="Consulta la presencia y densidad territorial de bodegas ubicadas dentro de la cartografía de Loja y Zamora Chinchipe."
        icon={<Target className="h-6 w-6" />}
      />

      <DynamicFilterBar
        availableCantons={gisData.availableCantons}
        availableProducts={gisData.availableProducts}
        totalMatching={gisData.totalMatching}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_0.9fr]">
        <Card
          title="Mapa de densidad y cobertura territorial"
          subtitle="Mapa de calor ponderado por cupo asignado + puntos de bodega. Seleccionar una provincia sincroniza el filtro."
        >
          <GeoMapViewer
            geography={geography}
            warehouses={gisData.warehouses}
            selectedProvince={province}
            territoryCounts={data.territoryCounts}
            mode="heatmap"
            showPolygons
            showPoints
            onSelectProvince={handleProvince}
            onSelectWarehouse={openWarehouseDrawer}
            heightClass="h-[480px]"
          />
        </Card>

        <div className="grid gap-4 content-start">
          <KpiCard
            label="Bodegas en el ámbito seleccionado"
            value={formatNumber(data.selectedCount)}
            caption={province === 'all' ? 'Ambas provincias (Loja + Zamora Chinchipe)' : province}
            icon={<MapPin className="h-[18px] w-[18px]" />}
            highlight
          />

          <Card
            title="Distribución provincial"
            subtitle="El recuento se realiza por bodega geolocalizada dentro de cada polígono"
          >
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
                    onClick={() => handleProvince(province === name ? 'all' : name)}
                    className={`cursor-pointer border-b border-[#EDF2F7] ${
                      province === name ? 'bg-[#FFF5DF]' : 'hover:bg-[#F3FBFD]'
                    }`}
                  >
                    <th scope="row" className="p-2.5 font-bold text-[#1E3264]">
                      {name}
                    </th>
                    <td className="p-2.5 text-right font-extrabold text-[#1E3264] tabular-nums">
                      {formatNumber(data.territoryCounts[name])}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <Card
            title="Concentración por cantón / localidad"
            subtitle="Top localidades por número de bodegas según filtro actual"
          >
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.cantonConcentration.slice(0, 8)}
                  layout="vertical"
                  margin={{ top: 5, right: 16, left: 8, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EDF5" />
                  <XAxis type="number" tick={{ fill: '#53647A', fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="canton"
                    width={120}
                    tick={{ fill: '#1E3264', fontSize: 11 }}
                  />
                  <Tooltip />
                  <Bar dataKey="active" name="Activas" stackId="a" fill="#009DC0" />
                  <Bar dataKey="blocked" name="Bloqueadas" stackId="a" fill="#C83F49" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
