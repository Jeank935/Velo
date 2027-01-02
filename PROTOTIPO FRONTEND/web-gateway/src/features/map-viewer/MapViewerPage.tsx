import { useState } from 'react';
import { Layers, Lock, Map as MapIcon, Table2 } from 'lucide-react';
import { DynamicFilterBar } from '@/components/filters/DynamicFilterBar';
import { ModuleHero } from '@/components/layout/ModuleHero';
import { GeoMapViewer, type MapColorBy } from '@/components/map/GeoMapViewer';
import { RegionalSvgMap } from '@/components/map/RegionalSvgMap';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { useGeographyQuery, useGisWarehousesQuery } from '@/services/api/endpoints';
import type { ProvinceFilter } from '@/shared/contracts';
import { getRoleCapabilities, ROLES } from '@/shared/rbac/roles';
import { formatNumber } from '@/shared/utils/format';
import { useAuthStore } from '@/stores/useAuthStore';
import { useFilterStore } from '@/stores/useFilterStore';
import { useRbacPolicyStore } from '@/stores/useRbacPolicyStore';
import { useUiStore } from '@/stores/useUiStore';

type ViewMode = 'webgl' | 'svg' | 'table';

export default function MapViewerPage() {
  const role = useAuthStore((s) => s.session?.role ?? 'invitado');
  const capabilities = getRoleCapabilities(role);
  const effectiveTerritory = useRbacPolicyStore((s) => s.territoryByRole[role]);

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
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showClusters, setShowClusters] = useState(false);
  const [colorBy, setColorBy] = useState<MapColorBy>('modality');

  if (!geoLoading && !isLoading && (!geography || !data)) return <p role="alert">No se pudo consultar el mapa.</p>;
  if (geoLoading || isLoading || !geography || !data) {
    return <LoadingSkeleton label="Cargando analítica geoespacial..." />;
  }

  const handleProvinceSelect = (next: ProvinceFilter) => {
    if (effectiveTerritory !== 'all') return;
    setProvince(next);
    announce(`Provincia seleccionada: ${next === 'all' ? 'Ambas provincias' : next}`);
  };

  const canSpatial = capabilities.canRunSpatialAnalysis;
  const displayedColorBy: MapColorBy = canSpatial ? colorBy : 'modality';
  const displayedBuffers = canSpatial ? showBuffers : false;

  return (
    <div className="grid gap-4">
      <ModuleHero
        overline="Análisis geoespacial (CU-2.1–2.3)"
        title="Analítica geoespacial"
        description={
          canSpatial
            ? 'Visor GIS con capas vectoriales, clusters, mapa de calor, áreas de influencia (7,5 km) y cruce con variables comerciales.'
            : `Vista de exploración cartográfica para ${ROLES[role].name} (CU-2.1 / CU-2.3) con respaldo SVG y tabla equivalente T-03.`
        }
        accentColor={ROLES[role].accentColor}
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
        availableDistributors={data.availableDistributors}
        totalMatching={data.totalMatching}
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[260px_minmax(0,1fr)_330px]">
        {/* Panel lateral de capas GIS */}
        <Card title="Capas GIS" subtitle="Visualización (CU-2.1) y análisis (CU-2.2)">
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
                checked={showHeatmap}
                onChange={(e) => setShowHeatmap(e.target.checked)}
                className="h-4 w-4 accent-[#009DC0]"
              />
              <span>Mapa de calor (CU-2.1.3)</span>
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#DCE5F2] bg-[#F8FBFE] px-3 py-2 text-xs font-bold text-[#1E3264]">
              <input
                type="checkbox"
                checked={showClusters}
                onChange={(e) => setShowClusters(e.target.checked)}
                className="h-4 w-4 accent-[#009DC0]"
              />
              <span>Agrupar en clusters (CU-2.1.4)</span>
            </label>

            <div className="mt-1 border-t border-[#E5EDF4] pt-2.5">
              <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#53647A]">
                <span>Análisis espacial (CU-2.2)</span>
                {!canSpatial && <Lock className="h-3.5 w-3.5 text-[#BC821B]" aria-hidden="true" />}
              </div>

              {canSpatial ? (
                <div className="grid gap-2.5">
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#DCE5F2] bg-[#F8FBFE] px-3 py-2 text-xs font-bold text-[#1E3264]">
                    <input
                      type="checkbox"
                      checked={showBuffers}
                      onChange={(e) => setShowBuffers(e.target.checked)}
                      className="h-4 w-4 accent-[#009DC0]"
                    />
                    <span>Áreas de influencia (7,5 km)</span>
                  </label>

                  <label className="grid gap-1 text-xs font-bold text-[#1E3264]">
                    <span>Variable comercial (CU-2.2.4)</span>
                    <select
                      value={colorBy}
                      onChange={(e) => setColorBy(e.target.value as MapColorBy)}
                      className="min-h-[40px] w-full rounded-[9px] border border-[#67768A] bg-white px-2.5 text-xs text-[#19263E]"
                    >
                      <option value="modality">Modalidad (Meta / Cupo)</option>
                      <option value="utilization">% Utilización de cupo</option>
                      <option value="status">Estado operativo y ARCH</option>
                    </select>
                  </label>
                </div>
              ) : (
                <div className="rounded-xl border border-[#E5EDF4] bg-[#F8FAFC] p-2.5 text-[11px] leading-relaxed text-[#53647A]">
                  Herramientas técnicas de análisis espacial (buffers 7,5 km y cruce de variables) reservadas para{' '}
                  <strong>Analista BI/GIS</strong>, <strong>Jefatura Comercial</strong> y{' '}
                  <strong>Administración</strong>.
                </div>
              )}
            </div>

            <div className="mt-1 rounded-xl border border-dashed border-[#B6D8E8] bg-[#F2FAFF] p-3 text-xs leading-relaxed text-[#465F77]">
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
          subtitle={
            effectiveTerritory !== 'all'
              ? `Ámbito restringido a ${effectiveTerritory}. Haz clic en un punto para inspeccionar su ficha.`
              : 'Haz clic en una provincia para filtrar o en un punto para inspeccionar su ficha.'
          }
        >
          {viewMode === 'webgl' && (
            <GeoMapViewer
              geography={geography}
              warehouses={data.warehouses}
              selectedProvince={effectiveTerritory !== 'all' ? effectiveTerritory : province}
              lockedProvince={effectiveTerritory}
              territoryCounts={data.territoryCounts}
              showPolygons={showPolygons}
              showPoints={showPoints}
              showBuffers={displayedBuffers}
              showHeatmap={showHeatmap}
              showClusters={showClusters}
              colorBy={displayedColorBy}
              onSelectProvince={handleProvinceSelect}
              onSelectWarehouse={openWarehouseDrawer}
              heightClass="h-[500px]"
            />
          )}

          {viewMode === 'svg' && (
            <RegionalSvgMap
              geography={geography}
              selectedProvince={effectiveTerritory !== 'all' ? effectiveTerritory : province}
              lockedProvince={effectiveTerritory}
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
        <div className="grid gap-4 content-start">
          <Card
            title="Alternativa tabular al mapa (T-03)"
            subtitle="Recuento provincial según filtros y rol activo"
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
                {(['Loja', 'Zamora Chinchipe'] as const).map((name) => {
                  const isLockedOut = effectiveTerritory !== 'all' && effectiveTerritory !== name;
                  const isSelected =
                    (effectiveTerritory !== 'all' ? effectiveTerritory : province) === name;
                  return (
                    <tr
                      key={name}
                      aria-current={isSelected ? 'true' : undefined}
                      onClick={() => {
                        if (!isLockedOut) handleProvinceSelect(province === name ? 'all' : name);
                      }}
                      className={`border-b border-[#EDF2F7] ${
                        isLockedOut
                          ? 'cursor-not-allowed opacity-45'
                          : isSelected
                          ? 'cursor-pointer bg-[#FFF5DF]'
                          : 'cursor-pointer hover:bg-[#F3FBFD]'
                      }`}
                    >
                      <th scope="row" className="p-2.5 font-bold text-[#1E3264]">
                        {name} {isLockedOut && '(Restringido)'}
                      </th>
                      <td className="p-2.5 text-right font-extrabold text-[#1E3264] tabular-nums">
                        {formatNumber(data.territoryCounts[name])}
                      </td>
                    </tr>
                  );
                })}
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
