import { useState } from 'react';
import { Layers, Map as MapIcon, Table2 } from 'lucide-react';
import { DynamicFilterBar } from '@/components/filters/DynamicFilterBar';
import { ModuleHero } from '@/components/layout/ModuleHero';
import { GeoMapViewer } from '@/components/map/GeoMapViewer';
import { RegionalSvgMap } from '@/components/map/RegionalSvgMap';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { useGeographyQuery, useGisWarehousesQuery } from '@/services/api/endpoints';
import type { ProvinceFilter } from '@/shared/contracts';
import { formatNumber } from '@/shared/utils/format';
import { useFilterStore } from '@/stores/useFilterStore';
import { useUiStore } from '@/stores/useUiStore';

type ViewMode = 'webgl' | 'svg' | 'table';

export default function MapViewerPage() {
  const province = useFilterStore((s) => s.province);
  const setProvince = useFilterStore((s) => s.setProvince);
  const openWarehouseDrawer = useUiStore((s) => s.openWarehouseDrawer);
  const announce = useUiStore((s) => s.announce);

  const { data: geography, isLoading: geoLoading } = useGeographyQuery();
  const { data, isLoading } = useGisWarehousesQuery();

  const [viewMode, setViewMode] = useState<ViewMode>('webgl');
  const [showPolygons, setShowPolygons] = useState(true);
  const [showPoints, setShowPoints] = useState(true);
  const [showBuffers, setShowBuffers] = useState(false);

  if (geoLoading || isLoading || !geography || !data) {
    return <LoadingSkeleton label="Cargando analítica geoespacial..." />;
  }

  const handleProvinceSelect = (next: ProvinceFilter) => {
    setProvince(next);
    announce(`Provincia seleccionada: ${next === 'all' ? 'Ambas provincias' : next}`);
  };

  return (
    <div className="grid gap-4">
      <ModuleHero
        overline="Análisis geoespacial (CU-2.1–2.3)"
        title="Analítica geoespacial"
        description="El mapa muestra polígonos provinciales de Loja y Zamora Chinchipe, bodegas geolocalizadas válidas (WebGL Deck.gl) y tabla equivalente para usuarios de teclado (T-03)."
        icon={<MapIcon className="h-6 w-6" />}
        actions={
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Modo de visualización del mapa">
            {[
              ['webgl', 'Mapa WebGL (Deck.gl)'],
              ['svg', 'Mapa SVG accesible'],
              ['table', 'Solo tabla (T-03)'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setViewMode(id as ViewMode)}
                className={`min-h-[40px] rounded-[10px] border px-3 py-1.5 text-xs font-bold transition ${
                  viewMode === id
                    ? 'border-[#1E3264] bg-[#1E3264] text-white'
                    : 'border-[#67768A] bg-white text-[#1E3264] hover:bg-[#F0F7FC]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      <DynamicFilterBar
        availableCantons={data.availableCantons}
        availableProducts={data.availableProducts}
        totalMatching={data.totalMatching}
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[240px_minmax(0,1fr)_340px]">
        {/* Panel lateral de capas GIS */}
        <Card title="Capas GIS" subtitle="Control de representación cartográfica">
          <div className="grid gap-2.5">
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#DCE5F2] bg-[#F8FBFE] px-3 py-2 text-xs font-bold text-[#1E3264]">
              <input
                type="checkbox"
                checked={showPolygons}
                onChange={(e) => setShowPolygons(e.target.checked)}
                className="h-4 w-4 accent-[#009DC0]"
              />
              <span>Polígonos provinciales ADM1</span>
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#DCE5F2] bg-[#F8FBFE] px-3 py-2 text-xs font-bold text-[#1E3264]">
              <input
                type="checkbox"
                checked={showPoints}
                onChange={(e) => setShowPoints(e.target.checked)}
                className="h-4 w-4 accent-[#009DC0]"
              />
              <span>Bodegas ({data.assignedCount} válidas)</span>
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#DCE5F2] bg-[#F8FBFE] px-3 py-2 text-xs font-bold text-[#1E3264]">
              <input
                type="checkbox"
                checked={showBuffers}
                onChange={(e) => setShowBuffers(e.target.checked)}
                className="h-4 w-4 accent-[#009DC0]"
              />
              <span>Áreas de influencia (7,5 km)</span>
            </label>

            <div className="mt-2 rounded-xl border border-dashed border-[#B6D8E8] bg-[#F2FAFF] p-3 text-xs leading-relaxed text-[#465F77]">
              <strong className="mb-1 flex items-center gap-1.5 text-[#1E3264]">
                <Layers className="h-3.5 w-3.5 text-[#006C82]" />
                Saneamiento GIS
              </strong>
              Se excluyen {data.unassignedCount} coordenadas anómalas y {data.missingCount} sin ubicación del render WebGL para evitar distorsión Mercator.
            </div>
          </div>
        </Card>

        {/* Lienzo del mapa */}
        <Card
          title="Mapa provincial y puntos de bodega"
          subtitle="Haz clic en una provincia para filtrar o en un punto para inspeccionar su ficha"
        >
          {viewMode === 'webgl' && (
            <GeoMapViewer
              geography={geography}
              warehouses={data.warehouses}
              selectedProvince={province}
              territoryCounts={data.territoryCounts}
              showPolygons={showPolygons}
              showPoints={showPoints}
              showBuffers={showBuffers}
              onSelectProvince={handleProvinceSelect}
              onSelectWarehouse={openWarehouseDrawer}
              heightClass="h-[500px]"
            />
          )}

          {viewMode === 'svg' && (
            <RegionalSvgMap
              geography={geography}
              selectedProvince={province}
              territoryCounts={data.territoryCounts}
              warehouses={data.warehouses}
              showPoints={showPoints}
              onSelectProvince={handleProvinceSelect}
              onSelectWarehouse={openWarehouseDrawer}
            />
          )}

          {viewMode === 'table' && (
            <div className="max-h-[500px] overflow-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                    <th className="p-2.5">Bodega</th>
                    <th className="p-2.5">Provincia / Cantón</th>
                    <th className="p-2.5">Estado GIS</th>
                    <th className="p-2.5">Ficha</th>
                  </tr>
                </thead>
                <tbody>
                  {data.warehouses.map((w) => (
                    <tr key={w.idBodega} className="border-b border-[#EDF2F7]">
                      <td className="p-2.5 font-bold text-[#1E3264]">{w.bodega}</td>
                      <td className="p-2.5 text-[#53647A]">
                        {w.province || 'Sin asignar'} · {w.cantonHint}
                      </td>
                      <td className="p-2.5">
                        <Badge variant={w.geoStatus === 'assigned' ? 'live' : 'demo'}>
                          {w.geoReason}
                        </Badge>
                      </td>
                      <td className="p-2.5">
                        <button
                          type="button"
                          onClick={() => openWarehouseDrawer(w.idBodega)}
                          className="font-bold text-[#006C82] underline"
                        >
                          Ver ficha
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Columna derecha: Tabla alternativa T-03 + Excepciones geográficas */}
        <div className="grid gap-4">
          <Card
            title="Alternativa tabular al mapa (T-03)"
            subtitle="Recuento provincial según filtros activos"
            action={<Table2 className="h-4 w-4 text-[#006C82]" aria-hidden="true" />}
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
                    onClick={() => handleProvinceSelect(province === name ? 'all' : name)}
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
            title="Bodegas fuera del recuento provincial"
            subtitle="Excepciones globales del corte Odoo (134 bodegas)"
          >
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                  <th className="p-2.5">Clasificación</th>
                  <th className="p-2.5 text-right">Bodegas</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[#EDF2F7]">
                  <th scope="row" className="p-2.5 font-semibold text-[#19263E]">
                    Ubicación informada sin asignación provincial
                  </th>
                  <td className="p-2.5 text-right font-bold text-[#73500D] tabular-nums">
                    {formatNumber(data.exceptions.unassigned)}
                  </td>
                </tr>
                <tr className="border-b border-[#EDF2F7]">
                  <th scope="row" className="p-2.5 font-semibold text-[#19263E]">
                    Ubicación ausente en Odoo
                  </th>
                  <td className="p-2.5 text-right font-bold text-[#53647A] tabular-nums">
                    {formatNumber(data.exceptions.missing)}
                  </td>
                </tr>
              </tbody>
            </table>
          </Card>
        </div>
      </div>

      <p className="lojagas-note m-0">
        La clasificación espacial utiliza punto en polígono (ADM1). «Ubicación informada sin asignación provincial» agrupa 6 coordenadas con signo invertido/fuera de límites y 4 coordenadas con escala decimal perdida.
      </p>
    </div>
  );
}
