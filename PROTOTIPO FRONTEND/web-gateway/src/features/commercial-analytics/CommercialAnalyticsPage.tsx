import { useMemo, useState } from 'react';
import { Database, Download, Layers, LineChart, Lock, Truck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DynamicFilterBar } from '@/components/filters/DynamicFilterBar';
import { ModuleHero } from '@/components/layout/ModuleHero';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { KpiCard } from '@/components/ui/KpiCard';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { useCommercialAnalyticsQuery, useGisWarehousesQuery } from '@/services/api/endpoints';
import { getRoleCapabilities, ROLES } from '@/shared/rbac/roles';
import {
  downloadSafeCsv,
  formatBandText,
  formatCurrency,
  formatNumber,
  formatPercent,
} from '@/shared/utils/format';
import { useAuthStore } from '@/stores/useAuthStore';
import { useRbacPolicyStore } from '@/stores/useRbacPolicyStore';
import { useUiStore } from '@/stores/useUiStore';

const PIE_COLORS = ['#009DC0', '#F4A713', '#16835D', '#C83F49'];

export default function CommercialAnalyticsPage() {
  const role = useAuthStore((s) => s.session?.role ?? 'invitado');
  const capabilities = getRoleCapabilities(role);
  const effectiveTerritory = useRbacPolicyStore((s) => s.territoryByRole[role]);

  const { data, isLoading } = useCommercialAnalyticsQuery();
  const { data: gisMeta } = useGisWarehousesQuery();
  const openWarehouseDrawer = useUiStore((s) => s.openWarehouseDrawer);
  const addToast = useUiStore((s) => s.addToast);

  const [sortBy, setSortBy] = useState<'bodega' | 'cantonHint' | 'asignado'>('asignado');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const sortedWarehouses = useMemo(() => {
    const list = [...(data?.warehouses || [])];
    list.sort((a, b) => {
      if (sortBy === 'asignado') {
        const sumA = a.cupos.reduce((s, c) => s + c.asignado, 0);
        const sumB = b.cupos.reduce((s, c) => s + c.asignado, 0);
        return sortAsc ? sumA - sumB : sumB - sumA;
      }
      const valA = a[sortBy] || '';
      const valB = b[sortBy] || '';
      return sortAsc ? valA.localeCompare(valB, 'es') : valB.localeCompare(valA, 'es');
    });
    return list;
  }, [data?.warehouses, sortBy, sortAsc]);

  if (isLoading || !data) {
    return <LoadingSkeleton label="Cargando información comercial..." />;
  }

  const totalPages = Math.max(1, Math.ceil(sortedWarehouses.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = sortedWarehouses.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleSort = (col: 'bodega' | 'cantonHint' | 'asignado') => {
    if (sortBy === col) {
      setSortAsc(!sortAsc);
    } else {
      setSortBy(col);
      setSortAsc(col !== 'asignado');
    }
    setPage(1);
  };

  const handleExportCsv = () => {
    if (!capabilities.canExportCsv) return;
    downloadSafeCsv(
      `lojagas_comercial_${data.period}.csv`,
      ['Codigo Bodega', 'Bodega', 'Provincia', 'Localidad', 'Modalidad', 'Estado', 'Cupo Asignado', 'Consumido'],
      sortedWarehouses.map((w) => [
        w.codigoBodega || w.idBodega,
        w.bodega,
        w.province || 'Sin provincia',
        w.cantonHint,
        w.tipoDistribuidor,
        w.bloqueada ? 'Bloqueada' : w.activa ? 'Activa' : 'Inactiva',
        w.cupos.reduce((s, c) => s + c.asignado, 0),
        w.cupos.reduce((s, c) => s + c.consumido, 0),
      ])
    );
    addToast(`Exportadas ${sortedWarehouses.length} bodegas a CSV seguro.`, 'good');
  };

  return (
    <div className="grid gap-4">
      <ModuleHero
        overline="Cupos, ranking y operación (CU-3.1–3.3)"
        title="Información comercial"
        description={
          effectiveTerritory !== 'all'
            ? `Vista comercial delimitada a tu zona asignada (${effectiveTerritory}): cupos, producto líder por cantón y cartera.`
            : 'Consulta cupos del período, desglose por producto GLP, ranking geográfico por zona, cartera y recursos operativos.'
        }
        accentColor={ROLES[role].accentColor}
        icon={<LineChart className="h-6 w-6" />}
        actions={
          capabilities.canExportCsv ? (
            <Button variant="primary" onClick={handleExportCsv} disabled={sortedWarehouses.length === 0}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Exportar CSV ({sortedWarehouses.length})
            </Button>
          ) : (
            <Badge variant="demo">
              <Lock className="mr-1 inline h-3 w-3" aria-hidden="true" />
              Solo lectura ({ROLES[role].name})
            </Badge>
          )
        }
      />

      <DynamicFilterBar
        availableCantons={gisMeta?.availableCantons || []}
        availableProducts={gisMeta?.availableProducts || []}
        availableDistributors={data.availableDistributors}
        totalMatching={data.warehouses.length}
      />

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Consumo sobre cupo asignado"
          value={data.exactPct !== null ? formatPercent(data.exactPct) : formatBandText(data.bandStart)}
          caption={`Banda ${formatBandText(data.bandStart)} · ${formatNumber(data.contributors)} cupos`}
          icon={<LineChart className="h-[18px] w-[18px]" />}
          highlight
        />
        <KpiCard
          label="Cupo filtrado (cilindros)"
          value={data.totalAssigned !== null ? formatNumber(data.totalAssigned) : 'Reservado'}
          caption={
            data.totalConsumed !== null
              ? `Consumido: ${formatNumber(data.totalConsumed)} · Disp: ${formatNumber(data.totalAvailable)}`
              : 'Detalle reservado para perfiles internos'
          }
          icon={<Database className="h-[18px] w-[18px]" />}
        />
        <KpiCard
          label="Productos GLP registrados"
          value={formatNumber(data.modelCounts.product)}
          caption={`${formatNumber(data.modelCounts.warehouseQuota)} líneas de cupo por bodega`}
          icon={<Layers className="h-[18px] w-[18px]" />}
        />
        <KpiCard
          label={capabilities.canViewFinancials ? 'Flota y cartera financiera' : 'Flota autorizada (LOPDP)'}
          value={`${formatNumber(data.modelCounts.vehicle)} veh.`}
          caption={
            data.totalSaldoAdeudado !== null
              ? `${formatNumber(data.modelCounts.driver)} conductores · Cartera: ${formatCurrency(data.totalSaldoAdeudado)}`
              : `${formatNumber(data.modelCounts.driver)} conductores · Saldos reservados (LOPDP)`
          }
          icon={<Truck className="h-[18px] w-[18px]" />}
        />
      </div>

      {/* Gráficos Recharts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_0.85fr]">
        <Card
          title="Cupo asignado vs consumido por producto GLP"
          subtitle="Consolidado de cilindros según filtro y alcance del rol activo"
        >
          {data.productBreakdown.length === 0 ? (
            <EmptyState
              title="Sin líneas de cupo"
              description="Ninguna bodega coincide con los filtros actuales."
            />
          ) : (
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.productBreakdown} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EDF5" />
                  <XAxis dataKey="codigo" tick={{ fill: '#1E3264', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#53647A', fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="asignado" name="Asignado" fill="#1E3264" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="consumido" name="Consumido" fill="#009DC0" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="disponible" name="Disponible" fill="#F4A713" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card
          title="Modalidad de distribuidores y cartera"
          subtitle="Distribución de bodegas filtradas (cupo vs meta) y cartera"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="h-[210px]">
              <p className="mb-1 text-center text-xs font-bold text-[#1E3264]">Modalidad (Bodegas)</p>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.modalitySplit}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={38}
                    outerRadius={66}
                    paddingAngle={3}
                  >
                    {data.modalitySplit.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="h-[210px]">
              <p className="mb-1 text-center text-xs font-bold text-[#1E3264]">Cartera (Distribuidores)</p>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.carteraSplit}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={38}
                    outerRadius={66}
                    paddingAngle={3}
                  >
                    <Cell fill="#16835D" />
                    <Cell fill="#C83F49" />
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>
      </div>

      {/* Ranking geográfico por zona y producto líder (CU-3.1.4 / CU-3.2.4) + Top Distribuidores */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card
          title="Ranking geográfico y producto líder por zona (CU-3.1.4 / CU-3.2.4)"
          subtitle="Consolidado por cantón dentro del territorio autorizado"
        >
          {data.cantonRanking.length === 0 ? (
            <EmptyState
              title="Sin datos cantonales"
              description="Ajusta los filtros para consultar el ranking geográfico."
            />
          ) : (
            <div className="max-h-[290px] overflow-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                    <th className="p-2.5">Cantón / Zona</th>
                    <th className="p-2.5 text-right">Bod.</th>
                    <th className="p-2.5 text-right">Consumido</th>
                    <th className="p-2.5 text-right">% Uso</th>
                    <th className="p-2.5">Producto líder</th>
                  </tr>
                </thead>
                <tbody>
                  {data.cantonRanking.map((row) => (
                    <tr key={`${row.province}-${row.canton}`} className="border-b border-[#EDF2F7]">
                      <td className="p-2.5 font-bold text-[#1E3264]">
                        {row.canton}
                        <span className="block font-normal text-[#53647A]">{row.province}</span>
                      </td>
                      <td className="p-2.5 text-right tabular-nums">{row.warehouses}</td>
                      <td className="p-2.5 text-right font-bold tabular-nums">
                        {formatNumber(row.consumido)}
                      </td>
                      <td className="p-2.5 text-right tabular-nums">{row.pctConsumo} %</td>
                      <td className="p-2.5">
                        <Badge variant="info">{row.topProduct}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card
          title="Top 10 distribuidores por cupo asignado"
          subtitle={
            capabilities.canViewFinancials
              ? 'Incluye estado de cartera autorizado para tu perfil'
              : 'Estado financiero reservado por política LOPDP para perfiles operativos'
          }
        >
          {data.topDistributors.length === 0 ? (
            <EmptyState
              title="Detalle individual reservado"
              description="No hay distribuidores disponibles para el ámbito o perfil actual."
            />
          ) : (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.topDistributors.slice(0, 7)}
                  layout="vertical"
                  margin={{ top: 5, right: 16, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EDF5" />
                  <XAxis type="number" tick={{ fill: '#53647A', fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="razonSocial"
                    width={145}
                    tick={{ fill: '#1E3264', fontSize: 10 }}
                    tickFormatter={(v: string) => (v.length > 20 ? `${v.slice(0, 20)}…` : v)}
                  />
                  <Tooltip />
                  <Bar dataKey="asignado" name="Asignado" fill="#1E3264" radius={[0, 4, 4, 0]} />
                  <Bar dataKey="consumido" name="Consumido" fill="#009DC0" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Tabla detallada de bodegas */}
      <Card
        title="Listado operativo de bodegas y cupos"
        subtitle="Haz clic en cualquier fila para abrir su ficha completa (ARCH, flota, conductores y cartera)"
      >
        {pageItems.length === 0 ? (
          <EmptyState
            title="Sin resultados"
            description="No hay bodegas que coincidan con los filtros seleccionados."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                    <th className="p-2.5">
                      <button
                        type="button"
                        onClick={() => handleSort('bodega')}
                        className="font-extrabold hover:underline"
                      >
                        Bodega {sortBy === 'bodega' ? (sortAsc ? '↑' : '↓') : ''}
                      </button>
                    </th>
                    <th className="p-2.5">
                      <button
                        type="button"
                        onClick={() => handleSort('cantonHint')}
                        className="font-extrabold hover:underline"
                      >
                        Provincia / Localidad {sortBy === 'cantonHint' ? (sortAsc ? '↑' : '↓') : ''}
                      </button>
                    </th>
                    <th className="p-2.5">Tipo</th>
                    <th className="p-2.5">Estado</th>
                    <th className="p-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleSort('asignado')}
                        className="font-extrabold hover:underline"
                      >
                        Asignado {sortBy === 'asignado' ? (sortAsc ? '↑' : '↓') : ''}
                      </button>
                    </th>
                    <th className="p-2.5 text-right">Consumido</th>
                    <th className="p-2.5 text-right">Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((w) => {
                    const asig = w.cupos.reduce((s, c) => s + c.asignado, 0);
                    const cons = w.cupos.reduce((s, c) => s + c.consumido, 0);
                    return (
                      <tr
                        key={w.idBodega}
                        onClick={() => openWarehouseDrawer(w.idBodega)}
                        className="cursor-pointer border-b border-[#EDF2F7] transition hover:bg-[#F3FBFD]"
                      >
                        <td className="p-2.5 font-bold text-[#1E3264]">
                          {w.bodega}
                          <span className="block font-normal text-[#53647A]">
                            Cód. {w.codigoBodega || w.idBodega} · {w.ruc}
                          </span>
                        </td>
                        <td className="p-2.5">
                          <span className="font-semibold text-[#19263E]">
                            {w.province || 'Sin provincia'}
                          </span>
                          <span className="block text-[#53647A]">{w.cantonHint}</span>
                        </td>
                        <td className="p-2.5">
                          <Badge variant={w.tipoDistribuidor === 'cupo' ? 'demo' : 'info'}>
                            {w.tipoDistribuidor}
                          </Badge>
                        </td>
                        <td className="p-2.5">
                          <Badge variant={w.bloqueada ? 'danger' : w.activa ? 'live' : 'gray'}>
                            {w.bloqueada ? 'Bloqueada' : w.activa ? 'Activa' : 'Inactiva'}
                          </Badge>
                        </td>
                        <td className="p-2.5 text-right font-bold tabular-nums">{formatNumber(asig)}</td>
                        <td className="p-2.5 text-right tabular-nums">{formatNumber(cons)}</td>
                        <td className="p-2.5 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openWarehouseDrawer(w.idBodega);
                            }}
                            className="font-bold text-[#006C82] underline"
                          >
                            Abrir
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#53647A]">
              <span>
                Página {safePage} de {totalPages} ({sortedWarehouses.length} bodegas)
              </span>
              <div className="flex gap-2">
                <Button size="sm" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)}>
                  Anterior
                </Button>
                <Button
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Siguiente
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <p className="lojagas-note m-0">
        El consumo de cupo es un indicador operativo de la extracción de Odoo. El corte actual no incluye comprobantes de venta minorista para calcular facturación histórica.
      </p>
    </div>
  );
}
