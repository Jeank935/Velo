import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Layers,
  Lock,
  RefreshCw,
  Search,
  Shield,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ModuleHero } from '@/components/layout/ModuleHero';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { KpiCard } from '@/components/ui/KpiCard';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { useIntegrationStatusQuery } from '@/services/api/endpoints';
import { getRoleCapabilities, ROLES } from '@/shared/rbac/roles';
import { formatCutDate, formatNumber } from '@/shared/utils/format';
import { useAuthStore } from '@/stores/useAuthStore';
import { useOperationalStateStore } from '@/stores/useOperationalStateStore';
import { useUiStore } from '@/stores/useUiStore';

type QualityTab = 'errors' | 'geo' | 'quotas' | 'arch' | 'schema';

export default function DataIntegrationPage() {
  const role = useAuthStore((s) => s.session?.role ?? 'invitado');
  const capabilities = getRoleCapabilities(role);

  const { data, isLoading } = useIntegrationStatusQuery();
  const openWarehouseDrawer = useUiStore((s) => s.openWarehouseDrawer);
  const addToast = useUiStore((s) => s.addToast);

  const syncConfig = useOperationalStateStore((s) => s.syncConfig);
  const locationValidations = useOperationalStateStore((s) => s.locationValidations);
  const updateSyncConfig = useOperationalStateStore((s) => s.updateSyncConfig);
  const runSimulatedSync = useOperationalStateStore((s) => s.runSimulatedSync);
  const runSimulatedGeocoding = useOperationalStateStore((s) => s.runSimulatedGeocoding);
  const setLocationValidation = useOperationalStateStore((s) => s.setLocationValidation);

  const [tab, setTab] = useState<QualityTab>('geo');
  const [schemaSearch, setSchemaSearch] = useState('');

  if (isLoading || !data) {
    return <LoadingSkeleton label="Cargando calidad e integración..." />;
  }

  const q = data.quality;
  const qualityChartData = [
    { label: 'Sin ubicación', count: data.missingLocationWarehouses.length },
    { label: 'Coords. anómalas', count: data.geoAnomalies.length },
    { label: 'Sin cupo', count: q.missingQuota },
    { label: 'Descuadre bodega', count: q.warehouseQuotaMismatch },
    { label: 'Descuadre dist.', count: q.quotaMismatch },
    { label: 'Errores HTTP 409', count: q.detailErrors },
    { label: 'Cuenta sin bodega', count: q.accountWarehouseUnmatched },
  ];

  const filteredFields = data.apiFields.filter((f) => {
    if (!schemaSearch.trim()) return true;
    const s = schemaSearch.toLowerCase();
    return f.campo.toLowerCase().includes(s) || f.endpoint.toLowerCase().includes(s);
  });

  const pipelineSteps = [
    {
      num: '1',
      title: 'Extracción Odoo',
      desc: 'Listado GET /distribuidores y detalle de recursos por RUC.',
      status: `${data.clients} / ${data.listedUnique} recuperados`,
    },
    {
      num: '2',
      title: 'Validación lógica',
      desc: 'Verificación de claves, tipos, cupos y relación vehículo–conductor.',
      status: `${q.quotaMismatch + q.warehouseQuotaMismatch} descuadres detectados`,
    },
    {
      num: '3',
      title: 'Clasificación GIS',
      desc: 'Punto en polígono ADM1 sobre Loja y Zamora Chinchipe.',
      status: `${data.warehouses - data.missingLocationWarehouses.length - data.geoAnomalies.length} ubicadas en mapa`,
    },
    {
      num: '4',
      title: 'Proyección Gateway',
      desc: 'Exposición read-only vía api-gateway sin sobrecargar Odoo.',
      status: 'Operativo (Web + Móvil)',
    },
  ];

  const handleRunSync = () => {
    runSimulatedSync(ROLES[role].name);
    addToast('Sincronización controlada simulada ejecutada sin impacto al core Odoo.', 'good');
  };

  const handleRunGeoBatch = () => {
    runSimulatedGeocoding(ROLES[role].name, 4);
    addToast('Lote de geocodificación simulado registrado en ServicioMapas.', 'good');
  };

  const handleValidate = (idBodega: string, status: 'validada' | 'rechazada', bodega: string) => {
    setLocationValidation(
      idBodega,
      status,
      status === 'validada' ? 'Coordenada verificada en tablero' : 'Marcada para corrección en Odoo',
      ROLES[role].name
    );
    addToast(`Ubicación de ${bodega} marcada como ${status}.`, status === 'validada' ? 'good' : 'info');
  };

  return (
    <div className="grid gap-4">
      <ModuleHero
        overline="Integración, geocodificación y calidad (CU-4.1–4.3)"
        title="Integración y calidad"
        description="Supervisa la extracción de Odoo ERP, el control de sincronización desacoplada y el saneamiento de ubicaciones y cupos."
        accentColor={ROLES[role].accentColor}
        icon={<Database className="h-6 w-6" />}
      />

      {/* Pipeline de 4 pasos */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {pipelineSteps.map((step) => (
          <div key={step.num} className="lojagas-card p-4">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#EAF9FC] text-xs font-extrabold text-[#006C82]">
              {step.num}
            </span>
            <h3 className="mt-2.5 text-sm font-extrabold text-[#1E3264]">{step.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#53647A]">{step.desc}</p>
            <div className="mt-3 text-xs font-extrabold text-[#006C82]">{step.status}</div>
          </div>
        ))}
      </div>

      {/* Gobierno técnico CU-4.1 / CU-4.2 (diferenciado por rol) */}
      <Card
        title="Gobierno de sincronización Odoo y geocodificación (CU-4.1.3 / CU-4.2)"
        subtitle="Acciones administrativas sobre OdooConector, Sincronización y ServicioMapas (simulación de prototipo)"
        action={
          !capabilities.canConfigureSync ? (
            <Badge variant="demo">
              <Lock className="mr-1 inline h-3 w-3" aria-hidden="true" />
              Solo lectura ({ROLES[role].name})
            </Badge>
          ) : (
            <Badge variant="live">Modo administración</Badge>
          )
        }
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.2fr_1fr]">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl border border-[#DCE5F2] bg-[#F8FBFD] p-3">
              <span className="block text-[#53647A]">Modo de sincronización</span>
              <strong className="mt-1 block text-sm text-[#1E3264]">
                {syncConfig.mode === 'controlada' ? 'Controlada (por lotes)' : 'Tiempo real (webhook)'}
              </strong>
              <span className="mt-1 block text-[11px] text-[#53647A]">{syncConfig.frequency}</span>
            </div>
            <div className="rounded-xl border border-[#DCE5F2] bg-[#F8FBFD] p-3">
              <span className="block text-[#53647A]">Último corte / sync</span>
              <strong className="mt-1 block text-xs text-[#1E3264]">
                {formatCutDate(syncConfig.lastSyncAt)}
              </strong>
              <span className="mt-1 block text-[11px] text-[#53647A]">
                {syncConfig.recordsProcessed} reg. · {syncConfig.duplicatesSkipped} dup. omitido
              </span>
            </div>
            <div className="rounded-xl border border-[#DCE5F2] bg-[#F8FBFD] p-3">
              <span className="block text-[#53647A]">Geocodificación (CU-4.2.1)</span>
              <strong className="mt-1 block text-sm text-[#1E3264]">
                {syncConfig.geocodedBatchCount} ubicaciones
              </strong>
              <span className="mt-1 block text-[11px] text-[#53647A]">Motor OSM / Nominatim / ADM1</span>
            </div>
          </div>

          {capabilities.canConfigureSync ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#DCE5F2] bg-[#F5F9FC] p-3 text-xs">
              <select
                aria-label="Modo de sincronización Odoo"
                value={syncConfig.mode}
                onChange={(e) =>
                  updateSyncConfig({
                    mode: e.target.value as 'controlada' | 'tiempoReal',
                    frequency:
                      e.target.value === 'controlada'
                        ? 'Cada 1 hora (incremental)'
                        : 'Cola de eventos asíncrona',
                  })
                }
                className="min-h-[38px] rounded-lg border border-[#67768A] bg-white px-2.5 text-xs font-semibold text-[#1E3264]"
              >
                <option value="controlada">Controlada (cada 1 h)</option>
                <option value="tiempoReal">Tiempo real (asíncrona)</option>
              </select>
              <Button size="sm" variant="primary" onClick={handleRunSync}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Sincronizar Odoo (demo)
              </Button>
              <Button size="sm" variant="soft" onClick={handleRunGeoBatch}>
                Geocodificar lote (demo)
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-[#E5EDF4] bg-[#F8FAFC] p-3 text-xs text-[#53647A]">
              <Lock className="h-4 w-4 shrink-0 text-[#BC821B]" aria-hidden="true" />
              <span>
                La configuración de conectores Odoo (<code>CU-4.1</code>) y carga de límites/geocodificación (
                <code>CU-4.2</code>) corresponde exclusivamente al <strong>Administrador del Sistema</strong>.
              </span>
            </div>
          )}
        </div>
      </Card>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Detalle recuperado"
          value={`${formatNumber(data.clients)} / ${formatNumber(data.listedUnique)}`}
          caption="Distribuidores únicos con respuesta de recursos"
          icon={<Database className="h-[18px] w-[18px]" />}
        />
        <KpiCard
          label="Cuentas registradas"
          value={formatNumber(data.accountCount)}
          caption={`${formatNumber(data.accountWarehouseCount)} desgloses por bodega`}
          icon={<Shield className="h-[18px] w-[18px]" />}
        />
        <KpiCard
          label="Ambientes sin detalle"
          value={formatNumber(data.failedEnvironments)}
          caption="Ambiente 1 staging sin DNS; Ambiente 2 HTTP 200"
          icon={<AlertTriangle className="h-[18px] w-[18px]" />}
        />
        <KpiCard
          label="Bodegas con ubicación"
          value={`${formatNumber(data.geolocatedWarehouses)} / ${formatNumber(data.warehouses)}`}
          caption={`${data.geoAnomalies.length} con coordenadas fuera/anómalas`}
          icon={<Layers className="h-[18px] w-[18px]" />}
        />
      </div>

      {/* Estado de ambientes */}
      <Card
        title="Estado de conectores Odoo (loja-gas-api-consumer-service)"
        subtitle="Resumen de la extracción ejecutada contra los servidores staging"
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                <th className="p-2.5">Ambiente</th>
                <th className="p-2.5">Servidor</th>
                <th className="p-2.5">HTTP</th>
                <th className="p-2.5">Distribuidores</th>
                <th className="p-2.5">Con datos</th>
                <th className="p-2.5">Bodegas</th>
                <th className="p-2.5">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {data.environments.map((env) => (
                <tr key={env.ambiente} className="border-b border-[#EDF2F7]">
                  <td className="p-2.5 font-bold text-[#1E3264]">{env.ambiente}</td>
                  <td className="p-2.5 text-[#53647A]">{env.servidor}</td>
                  <td className="p-2.5">
                    <Badge variant={env.httpLista === 200 ? 'live' : 'danger'}>
                      HTTP {env.httpLista}
                    </Badge>
                  </td>
                  <td className="p-2.5 tabular-nums">{env.consultados}</td>
                  <td className="p-2.5 tabular-nums">{env.conDatos}</td>
                  <td className="p-2.5 tabular-nums">{env.bodegas}</td>
                  <td className="p-2.5 text-[#53647A]">{env.detalle || 'Conexión exitosa'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Controles de calidad y gráfico */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <Card
          title="Controles de calidad del corte"
          subtitle="El control de cupos contrasta asignado menos consumido con disponible"
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                <th className="p-2.5">Control</th>
                <th className="p-2.5 text-right">Casos</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Filas repetidas en el listado', formatNumber(q.duplicateListingRows)],
                ['Respuestas de recursos con error (HTTP 409)', formatNumber(q.detailErrors)],
                ['Distribuidores únicos sin detalle', formatNumber(q.missingDetail)],
                ['Detalles sin cupo de distribuidor', formatNumber(q.missingQuota)],
                ['Cupos de distribuidor que no concilian', formatNumber(q.quotaMismatch)],
                ['Cupos de bodega/producto que no concilian', formatNumber(q.warehouseQuotaMismatch)],
                ['Asignaciones de vehículo con conductor ajeno', formatNumber(q.vehicleDriverUnmatched)],
                [
                  'Desgloses de cuenta sin bodega asociada',
                  `${formatNumber(q.accountWarehouseUnmatched)} / ${formatNumber(data.accountWarehouseCount)}`,
                ],
              ].map(([label, val]) => (
                <tr key={label} className="border-b border-[#EDF2F7]">
                  <th scope="row" className="p-2.5 font-semibold text-[#19263E]">
                    {label}
                  </th>
                  <td className="p-2.5 text-right font-bold text-[#1E3264] tabular-nums">{val}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card
          title="Distribución de incidencias detectadas"
          subtitle="Hallazgos que requieren saneamiento en Odoo antes de producción"
        >
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={qualityChartData}
                layout="vertical"
                margin={{ top: 5, right: 18, left: 10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EDF5" />
                <XAxis type="number" tick={{ fill: '#53647A', fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={125}
                  tick={{ fill: '#1E3264', fontSize: 11 }}
                />
                <Tooltip />
                <Bar dataKey="count" name="Registros" fill="#F4A713" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Explorador detallado de anomalías y Campos API */}
      <Card
        title="Inspector de incidencias y esquema Odoo (CU-4.3)"
        subtitle={
          capabilities.canValidateLocations
            ? 'Como Analista o Administrador puedes validar o rechazar ubicaciones anómalas (ValidacionUbicacion).'
            : 'Modo consulta operativa: la validación/corrección de ubicaciones corresponde a Analista o Administrador.'
        }
      >
        <div className="mb-4 flex flex-wrap gap-2">
          {[
            ['geo', `Anomalías geográficas (${data.geoAnomalies.length + data.missingLocationWarehouses.length})`],
            ['quotas', `Descuadres de cupo (${q.quotaMismatch + q.warehouseQuotaMismatch})`],
            ['errors', `Errores HTTP 409 (${data.errors.length})`],
            ['arch', `Alertas ARCH (${data.archWarnings.length})`],
            ['schema', `Campos API Odoo (${data.apiFields.length})`],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as QualityTab)}
              className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                tab === id
                  ? 'border-[#1E3264] bg-[#1E3264] text-white'
                  : 'border-[#DCE5F2] bg-[#F5F9FC] text-[#1E3264] hover:bg-[#E7F8FB]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'geo' && (
          <div className="grid gap-4">
            <h3 className="m-0 text-sm font-extrabold text-[#1E3264]">
              Coordenadas inválidas o fuera de polígono ({data.geoAnomalies.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                    <th className="p-2.5">Bodega</th>
                    <th className="p-2.5">Localidad</th>
                    <th className="p-2.5">Lat / Lon origen</th>
                    <th className="p-2.5">Diagnóstico</th>
                    <th className="p-2.5">Validación (CU-4.3.2)</th>
                    <th className="p-2.5">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {data.geoAnomalies.map((w) => {
                    const vState = locationValidations[w.idBodega]?.status ?? 'pendiente';
                    return (
                      <tr key={w.idBodega} className="border-b border-[#EDF2F7]">
                        <td className="p-2.5 font-bold text-[#1E3264]">{w.bodega}</td>
                        <td className="p-2.5 text-[#53647A]">{w.cantonHint}</td>
                        <td className="p-2.5 font-mono text-[11px]">
                          {w.latitud}, {w.longitud}
                        </td>
                        <td className="p-2.5">
                          <Badge variant="demo">{w.geoReason}</Badge>
                        </td>
                        <td className="p-2.5">
                          <Badge
                            variant={
                              vState === 'validada' ? 'live' : vState === 'rechazada' ? 'danger' : 'gray'
                            }
                          >
                            {vState}
                          </Badge>
                        </td>
                        <td className="p-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openWarehouseDrawer(w.idBodega)}
                              className="font-bold text-[#006C82] underline"
                            >
                              Ver
                            </button>
                            {capabilities.canValidateLocations && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleValidate(w.idBodega, 'validada', w.bodega)}
                                  className="rounded border border-[#B5E2D0] bg-[#EDF9F4] px-2 py-0.5 text-[11px] font-bold text-[#16835D]"
                                >
                                  Validar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleValidate(w.idBodega, 'rechazada', w.bodega)}
                                  className="rounded border border-[#F3C5C9] bg-[#FDEEEF] px-2 py-0.5 text-[11px] font-bold text-[#9E2B37]"
                                >
                                  Rechazar
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <h3 className="m-0 text-sm font-extrabold text-[#1E3264]">
              Bodegas sin coordenadas en Odoo ({data.missingLocationWarehouses.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                    <th className="p-2.5">Bodega</th>
                    <th className="p-2.5">Dirección registrada</th>
                    <th className="p-2.5">Localidad</th>
                    <th className="p-2.5">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {data.missingLocationWarehouses.map((w) => (
                    <tr key={w.idBodega} className="border-b border-[#EDF2F7]">
                      <td className="p-2.5 font-bold text-[#1E3264]">{w.bodega}</td>
                      <td className="p-2.5 text-[#53647A]">{w.direccion}</td>
                      <td className="p-2.5">{w.cantonHint}</td>
                      <td className="p-2.5">
                        <Badge variant={w.bloqueada ? 'danger' : 'gray'}>
                          {w.bloqueada ? 'Bloqueada' : w.activa ? 'Activa' : 'Inactiva'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'quotas' && (
          <div className="grid gap-4">
            <h3 className="m-0 text-sm font-extrabold text-[#1E3264]">
              Cupos de distribuidor con diferencia ({data.quotaMismatches.distributors.length})
            </h3>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                  <th className="p-2.5">Distribuidor</th>
                  <th className="p-2.5 text-right">Asignado</th>
                  <th className="p-2.5 text-right">Consumido</th>
                  <th className="p-2.5 text-right">Disponible reportado</th>
                  <th className="p-2.5 text-right">Esperado</th>
                </tr>
              </thead>
              <tbody>
                {data.quotaMismatches.distributors.map((d) => (
                  <tr key={d.idCupo} className="border-b border-[#EDF2F7]">
                    <td className="p-2.5 font-bold text-[#1E3264]">{d.razonSocial}</td>
                    <td className="p-2.5 text-right tabular-nums">{formatNumber(d.cupoAsignado)}</td>
                    <td className="p-2.5 text-right tabular-nums">{formatNumber(d.cupoConsumido)}</td>
                    <td className="p-2.5 text-right font-bold text-[#9E2B37] tabular-nums">
                      {formatNumber(d.cupoDisponible)}
                    </td>
                    <td className="p-2.5 text-right tabular-nums">
                      {formatNumber(d.cupoAsignado - d.cupoConsumido)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h3 className="m-0 text-sm font-extrabold text-[#1E3264]">
              Cupos de bodega/producto con diferencia ({data.quotaMismatches.warehouses.length})
            </h3>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                  <th className="p-2.5">Bodega</th>
                  <th className="p-2.5">Producto</th>
                  <th className="p-2.5 text-right">Asignado</th>
                  <th className="p-2.5 text-right">Consumido</th>
                  <th className="p-2.5 text-right">Disponible</th>
                </tr>
              </thead>
              <tbody>
                {data.quotaMismatches.warehouses.map((w, i) => (
                  <tr key={`${w.idBodega}-${w.codigo}-${i}`} className="border-b border-[#EDF2F7]">
                    <td className="p-2.5 font-bold text-[#1E3264]">{w.bodega}</td>
                    <td className="p-2.5">{w.producto}</td>
                    <td className="p-2.5 text-right tabular-nums">{formatNumber(w.asignado)}</td>
                    <td className="p-2.5 text-right font-bold text-[#9E2B37] tabular-nums">
                      {formatNumber(w.consumido)}
                    </td>
                    <td className="p-2.5 text-right tabular-nums">{formatNumber(w.disponible)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'errors' && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                  <th className="p-2.5">RUC</th>
                  <th className="p-2.5">Razón social</th>
                  <th className="p-2.5">HTTP</th>
                  <th className="p-2.5">Mensaje de error Odoo</th>
                </tr>
              </thead>
              <tbody>
                {data.errors.map((err, i) => (
                  <tr key={`${err.ruc}-${i}`} className="border-b border-[#EDF2F7]">
                    <td className="p-2.5 font-mono">{err.ruc}</td>
                    <td className="p-2.5 font-bold text-[#1E3264]">{err.razonSocial}</td>
                    <td className="p-2.5">
                      <Badge variant="danger">HTTP {err.http}</Badge>
                    </td>
                    <td className="p-2.5 text-[#53647A]">{err.error}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'arch' && (
          <div className="grid gap-2">
            {data.archWarnings.map((w) => (
              <div
                key={w.idBodega}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F6E1AC] bg-[#FFF8E6] p-3 text-xs"
              >
                <div>
                  <strong className="block text-[#1E3264]">{w.bodega}</strong>
                  <span className="text-[#73500D]">{w.documentacionARCH.advertencia}</span>
                </div>
                <button
                  type="button"
                  onClick={() => openWarehouseDrawer(w.idBodega)}
                  className="min-h-[36px] rounded-lg border border-[#D4B46A] bg-white px-3 py-1 font-bold text-[#1E3264]"
                >
                  Abrir ficha
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === 'schema' && (
          <div className="grid gap-3">
            <div className="relative max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#53647A]" />
              <input
                type="search"
                value={schemaSearch}
                onChange={(e) => setSchemaSearch(e.target.value)}
                placeholder="Filtrar campo o endpoint..."
                className="min-h-[42px] w-full rounded-[9px] border border-[#67768A] bg-white pl-9 pr-3 text-xs"
              />
            </div>
            <div className="max-h-[360px] overflow-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCE5F2] bg-[#EEF3FA] text-[#1E3264]">
                    <th className="p-2.5">Endpoint</th>
                    <th className="p-2.5">Campo</th>
                    <th className="p-2.5">Tipo</th>
                    <th className="p-2.5">Ejemplo</th>
                    <th className="p-2.5 text-right">Apariciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFields.map((f, idx) => (
                    <tr key={`${f.endpoint}-${f.campo}-${idx}`} className="border-b border-[#EDF2F7]">
                      <td className="p-2.5 font-mono text-[11px] text-[#006C82]">{f.endpoint}</td>
                      <td className="p-2.5 font-semibold text-[#1E3264]">{f.campo}</td>
                      <td className="p-2.5 text-[#53647A]">{f.tipo}</td>
                      <td className="max-w-[260px] truncate p-2.5 text-[#53647A]">{f.ejemplo}</td>
                      <td className="p-2.5 text-right tabular-nums">{formatNumber(f.apariciones)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>

      <div className="lojagas-note lojagas-quality-note flex items-start gap-2.5">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#73500D]" aria-hidden="true" />
        <span>
          Los cupos de distribuidor con diferencias (2 casos) se excluyeron de la banda de consumo (48,58 % sobre 98 cupos conciliados). Los hallazgos requieren revisión en Odoo antes de corregir registros.
        </span>
      </div>
    </div>
  );
}
