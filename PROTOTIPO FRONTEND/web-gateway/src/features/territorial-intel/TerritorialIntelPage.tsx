import React, { useMemo, useState } from 'react';
import { Lock, MapPin, PlusCircle, Swords, Target } from 'lucide-react';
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
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { KpiCard } from '@/components/ui/KpiCard';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import {
  useGeographyQuery,
  useGisWarehousesQuery,
  useTerritorialCoverageQuery,
} from '@/services/api/endpoints';
import type { ProvinceFilter } from '@/shared/contracts';
import { getRoleCapabilities, ROLES } from '@/shared/rbac/roles';
import { formatNumber } from '@/shared/utils/format';
import { useAuthStore } from '@/stores/useAuthStore';
import { useFilterStore } from '@/stores/useFilterStore';
import { useOperationalStateStore } from '@/stores/useOperationalStateStore';
import { useRbacPolicyStore } from '@/stores/useRbacPolicyStore';
import { useUiStore } from '@/stores/useUiStore';

type HeatmapLayerMode = 'quota' | 'blocked' | 'competition';

export default function TerritorialIntelPage() {
  const role = useAuthStore((s) => s.session?.role ?? 'invitado');
  const capabilities = getRoleCapabilities(role);
  const effectiveTerritory = useRbacPolicyStore((s) => s.territoryByRole[role]);

  const province = useFilterStore((s) => s.province);
  const setProvince = useFilterStore((s) => s.setProvince);
  const openWarehouseDrawer = useUiStore((s) => s.openWarehouseDrawer);
  const announce = useUiStore((s) => s.announce);
  const addToast = useUiStore((s) => s.addToast);

  const competitors = useOperationalStateStore((s) => s.competitors);
  const addCompetitor = useOperationalStateStore((s) => s.addCompetitor);

  const [heatMode, setHeatMode] = useState<HeatmapLayerMode>('quota');
  const [compName, setCompName] = useState('');
  const [compType, setCompType] = useState('Centro de acopio');
  const [compProvince, setCompProvince] = useState<'Loja' | 'Zamora Chinchipe'>('Loja');
  const [compCanton, setCompCanton] = useState('Loja');

  const { data: geography, isLoading: geoLoading } = useGeographyQuery();
  const { data: gisData, isLoading: gisLoading } = useGisWarehousesQuery();
  const { data, isLoading } = useTerritorialCoverageQuery();

  const activeProvince: ProvinceFilter = effectiveTerritory !== 'all' ? effectiveTerritory : province;

  const scopedCompetitors = useMemo(() => {
    return competitors.filter((c) => {
      if (effectiveTerritory !== 'all' && c.province !== effectiveTerritory) return false;
      if (activeProvince !== 'all' && c.province !== activeProvince) return false;
      return true;
    });
  }, [competitors, effectiveTerritory, activeProvince]);

  const disputedZones = useMemo(() => {
    const zones = data?.lowCoverageZones || [];
    return zones
      .map((z) => {
        const compCount = scopedCompetitors.filter((c) => c.canton === z.canton).length;
        return {
          ...z,
          competitors: compCount,
          disputed: compCount > 0 && z.warehouses <= 4,
        };
      })
      .filter((z) => z.competitors > 0 || z.warehouses <= 2);
  }, [data?.lowCoverageZones, scopedCompetitors]);

  if (geoLoading || gisLoading || isLoading || !geography || !gisData || !data) {
    return <LoadingSkeleton label="Cargando inteligencia territorial..." />;
  }

  const handleProvince = (next: ProvinceFilter) => {
    if (effectiveTerritory !== 'all') return;
    setProvince(next);
    announce(`Provincia: ${next === 'all' ? 'Ambas provincias' : next}`);
  };

  const displayedWarehouses =
    heatMode === 'blocked'
      ? gisData.warehouses.filter((w) => w.bloqueada || Boolean(w.documentacionARCH.advertencia))
      : gisData.warehouses;

  const handleAddCompetitor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!compName.trim()) return;
    const baseCoords =
      compProvince === 'Zamora Chinchipe' ? { lat: -4.066, lon: -78.954 } : { lat: -4.001, lon: -79.204 };
    addCompetitor({
      nombre: compName.trim(),
      tipo: compType,
      province: compProvince,
      canton: compCanton.trim() || compProvince,
      latitud: baseCoords.lat + (Math.random() - 0.5) * 0.04,
      longitud: baseCoords.lon + (Math.random() - 0.5) * 0.04,
      fuente: 'Registro manual analista (CU-1.3.1)',
    });
    setCompName('');
    addToast('Competidor de referencia georreferenciado en capa competitiva.', 'good');
  };

  return (
    <div className="grid gap-4">
      <ModuleHero
        overline="Inteligencia comercial territorial (CU-1.1–1.3)"
        title="Inteligencia territorial"
        description="Gestiona cobertura propia, identifica zonas sin atención o baja concentración y evalúa presencia competitiva por cantón."
        accentColor={ROLES[role].accentColor}
        icon={<Target className="h-6 w-6" />}
        actions={
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Capa de análisis territorial">
            {[
              ['quota', 'Calor por cupo (CU-1.2.2)'],
              ['blocked', 'Riesgo / Bloqueos'],
              ['competition', 'Propia vs. Competencia (CU-1.3)'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setHeatMode(id as HeatmapLayerMode)}
                className={`min-h-[38px] rounded-[10px] border px-3 py-1.5 text-xs font-bold transition ${
                  heatMode === id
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
        availableCantons={gisData.availableCantons}
        availableProducts={gisData.availableProducts}
        availableDistributors={gisData.availableDistributors}
        totalMatching={gisData.totalMatching}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_0.9fr]">
        <Card
          title="Mapa de densidad, cobertura y competencia"
          subtitle={
            heatMode === 'competition'
              ? 'Superposición de bodegas propias vs. puntos de competencia (referencia).'
              : heatMode === 'blocked'
              ? 'Concentración de bodegas bloqueadas o con advertencias normativas ARCH.'
              : 'Mapa de calor ponderado por cupo asignado + puntos de bodega.'
          }
        >
          <GeoMapViewer
            geography={geography}
            warehouses={displayedWarehouses}
            selectedProvince={activeProvince}
            lockedProvince={effectiveTerritory}
            territoryCounts={data.territoryCounts}
            mode={heatMode === 'competition' ? 'points' : 'heatmap'}
            showPolygons
            showPoints
            competitors={heatMode === 'competition' || capabilities.canManageCompetitors ? scopedCompetitors : []}
            onSelectProvince={handleProvince}
            onSelectWarehouse={openWarehouseDrawer}
            heightClass="h-[480px]"
          />
        </Card>

        <div className="grid gap-4 content-start">
          <KpiCard
            label="Bodegas en el ámbito seleccionado"
            value={formatNumber(data.selectedCount)}
            caption={activeProvince === 'all' ? 'Ambas provincias (Loja + Zamora Chinchipe)' : activeProvince}
            icon={<MapPin className="h-[18px] w-[18px]" />}
            highlight
          />

          <Card
            title="Distribución provincial"
            subtitle="Recuento por bodega geolocalizada dentro de cada polígono"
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
                  const isSelected = activeProvince === name;
                  return (
                    <tr
                      key={name}
                      aria-current={isSelected ? 'true' : undefined}
                      onClick={() => {
                        if (!isLockedOut) handleProvince(province === name ? 'all' : name);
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
            title="Concentración por cantón / localidad"
            subtitle="Top localidades por número de bodegas según filtro actual"
          >
            <div className="h-[240px] w-full">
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

      {/* Zonas sin atención / baja cobertura (CU-1.1.3) + Análisis Competitivo (CU-1.3) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card
          title="Zonas sin atención y baja cobertura (CU-1.1.3 / CU-1.2.4)"
          subtitle="Clasificación cantonal por bodegas geolocalizadas dentro del polígono provincial"
        >
          <div className="max-h-[300px] overflow-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                  <th className="p-2.5">Cantón</th>
                  <th className="p-2.5">Provincia</th>
                  <th className="p-2.5 text-right">Bodegas</th>
                  <th className="p-2.5">Clasificación</th>
                </tr>
              </thead>
              <tbody>
                {data.lowCoverageZones.map((z) => (
                  <tr key={`${z.province}-${z.canton}`} className="border-b border-[#EDF2F7]">
                    <td className="p-2.5 font-bold text-[#1E3264]">{z.canton}</td>
                    <td className="p-2.5 text-[#53647A]">{z.province}</td>
                    <td className="p-2.5 text-right font-bold tabular-nums">{z.warehouses}</td>
                    <td className="p-2.5">
                      <Badge
                        variant={
                          z.classification === 'Sin atención'
                            ? 'danger'
                            : z.classification === 'Baja cobertura'
                            ? 'demo'
                            : z.classification === 'Alta concentración'
                            ? 'live'
                            : 'info'
                        }
                      >
                        {z.classification}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card
          title="Análisis competitivo y zonas en disputa (CU-1.3)"
          subtitle="Comparativa con puntos de referencia (datos simulados / carga manual, externos a Odoo)"
          action={<Swords className="h-4 w-4 text-[#8359C1]" aria-hidden="true" />}
        >
          <div className="grid gap-3">
            <div className="max-h-[200px] overflow-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                    <th className="p-2">Cantón</th>
                    <th className="p-2 text-right">Propias</th>
                    <th className="p-2 text-right">Competencia (Ref.)</th>
                    <th className="p-2">Situación</th>
                  </tr>
                </thead>
                <tbody>
                  {disputedZones.slice(0, 8).map((z) => (
                    <tr key={`disp-${z.province}-${z.canton}`} className="border-b border-[#EDF2F7]">
                      <td className="p-2 font-bold text-[#1E3264]">{z.canton}</td>
                      <td className="p-2 text-right tabular-nums">{z.warehouses}</td>
                      <td className="p-2 text-right font-bold text-[#8359C1] tabular-nums">
                        {z.competitors}
                      </td>
                      <td className="p-2">
                        <Badge variant={z.disputed ? 'danger' : z.competitors > 0 ? 'demo' : 'gray'}>
                          {z.disputed
                            ? 'Zona en disputa'
                            : z.competitors > 0
                            ? 'Competencia activa'
                            : 'Sin competidor ref.'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {capabilities.canManageCompetitors ? (
              <form
                onSubmit={handleAddCompetitor}
                className="grid gap-2 rounded-xl border border-[#DCE5F2] bg-[#F8FBFD] p-3 text-xs"
              >
                <div className="flex items-center gap-1.5 font-extrabold text-[#1E3264]">
                  <PlusCircle className="h-3.5 w-3.5 text-[#006C82]" aria-hidden="true" />
                  <span>Registrar punto de competencia (CU-1.3.1 · Analista / Admin)</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={compName}
                    onChange={(e) => setCompName(e.target.value)}
                    placeholder="Nombre competidor"
                    className="min-h-[38px] rounded-lg border border-[#67768A] bg-white px-2.5 text-xs"
                    required
                  />
                  <select
                    value={compProvince}
                    onChange={(e) => setCompProvince(e.target.value as 'Loja' | 'Zamora Chinchipe')}
                    className="min-h-[38px] rounded-lg border border-[#67768A] bg-white px-2.5 text-xs"
                  >
                    <option value="Loja">Loja</option>
                    <option value="Zamora Chinchipe">Zamora Chinchipe</option>
                  </select>
                  <input
                    type="text"
                    value={compCanton}
                    onChange={(e) => setCompCanton(e.target.value)}
                    placeholder="Cantón (ej. Catamayo)"
                    className="min-h-[38px] rounded-lg border border-[#67768A] bg-white px-2.5 text-xs"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={compType}
                    onChange={(e) => setCompType(e.target.value)}
                    className="min-h-[36px] rounded-lg border border-[#67768A] bg-white px-2.5 text-xs"
                  >
                    <option value="Centro de acopio">Centro de acopio</option>
                    <option value="Depósito competidor">Depósito competidor</option>
                    <option value="Distribuidor local">Distribuidor local</option>
                  </select>
                  <Button type="submit" size="sm" variant="primary">
                    Agregar al mapa
                  </Button>
                </div>
              </form>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-[#E5EDF4] bg-[#F8FAFC] p-2.5 text-[11px] text-[#53647A]">
                <Lock className="h-3.5 w-3.5 shrink-0 text-[#BC821B]" aria-hidden="true" />
                <span>
                  El registro de nuevos competidores (CU-1.3.1) está habilitado únicamente para{' '}
                  <strong>Analista Comercial</strong> y <strong>Administración</strong>.
                </span>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
