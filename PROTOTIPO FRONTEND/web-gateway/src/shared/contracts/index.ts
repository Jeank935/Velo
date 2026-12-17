export type RoleId = 'invitado' | 'gerente' | 'jefe' | 'analista' | 'operador' | 'admin';

export type ModuleId = 'home' | 'm1' | 'm2' | 'm3' | 'm4' | 'm5' | 'm6';

export type DataAccessLevel = 'agregado' | 'operativo' | 'financiero';

export type PermissionLevel = 'lectura' | 'edición' | 'administración';

export type RoleViewType =
  | 'invitado'
  | 'gerencia'
  | 'jefatura'
  | 'analista'
  | 'operaciones'
  | 'administracion';

export interface RoleCapabilities {
  canExportCsv: boolean;
  canRunSpatialAnalysis: boolean;
  canManageCompetitors: boolean;
  canValidateLocations: boolean;
  canConfigureSync: boolean;
  canManageExpansionPlan: boolean;
  canManageRoles: boolean;
  canViewFleetDetail: boolean;
  canViewFinancials: boolean;
}

export type LocationValidationStatus = 'pendiente' | 'validada' | 'rechazada';

export type ExpansionDecisionStatus = 'En evaluación' | 'Priorizada' | 'Aprobada';

export interface CompetitorPoint {
  id: string;
  nombre: string;
  tipo: string;
  province: 'Loja' | 'Zamora Chinchipe';
  canton: string;
  latitud: number;
  longitud: number;
  fechaRegistro: string;
  fuente: string;
}

export interface ModuleDefinition {
  id: ModuleId;
  path: string;
  title: string;
  caption: string;
  icon: 'home' | 'target' | 'map' | 'chart' | 'database' | 'spark' | 'shield';
  reactModule: string;
  uxModule: string;
  dasCode: string;
  format: string;
  backendService: string;
}

export interface RoleDefinition {
  id: RoleId;
  name: string;
  shortLabel: string;
  accessLevel: DataAccessLevel;
  permissionLevel: PermissionLevel;
  viewType: RoleViewType;
  defaultTerritory: ProvinceFilter;
  capabilities: RoleCapabilities;
  accentColor: string;
  badgeLabel: string;
  description: string;
  views: ModuleId[];
  demoEmail: string;
  demoPassword: string;
  territoryScope: string;
}

export interface GeoFeature {
  type: 'Feature';
  properties: {
    shapeName: 'Loja' | 'Zamora Chinchipe';
    shapeISO: string;
    shapeID: string;
    shapeGroup: string;
    shapeType: string;
  };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][];
  };
}

export interface GeoFeatureCollection {
  type: 'FeatureCollection';
  features: GeoFeature[];
}

export interface WarehouseQuota {
  idProducto: string;
  codigo: string;
  producto: string;
  tipo: string;
  asignado: number;
  consumido: number;
  disponible: number;
  inicial: number;
  ajuste: number;
  limita: boolean;
  concilia: boolean;
}

export type GeoStatus =
  | 'assigned'
  | 'missing'
  | 'flipped_sign'
  | 'malformed_scale'
  | 'outside_polygon';

export interface Warehouse {
  ambiente: string;
  ruc: string;
  razonSocial: string;
  idCliente: string;
  idBodega: string;
  bodega: string;
  direccion: string;
  cantonHint: string;
  codigoBodega: string;
  activa: boolean;
  bloqueada: boolean;
  latitud: number | null;
  longitud: number | null;
  tieneUbicacion: boolean;
  province: 'Loja' | 'Zamora Chinchipe' | null;
  geoStatus: GeoStatus;
  geoReason: string;
  tipoDistribuidor: string;
  motivoBloqueo: string;
  idDistribuidor: string;
  documentacionARCH: {
    codigo: string;
    fechaAutorizacion: string;
    fechaExtincion: string;
    advertencia: string;
  };
  cupos: WarehouseQuota[];
}

export interface Distributor {
  rowIndex: number;
  ambiente: string;
  ruc: string;
  razonSocial: string;
  codigoUsado: string;
  http: number;
  resultado: string;
  idCliente: string;
  estadoCartera: string;
  nBodegas: number;
  nConUbicacion: number;
  periodo: string;
}

export interface DistributorQuota {
  ruc: string;
  razonSocial: string;
  idCupo: string;
  hasQuota: boolean;
  cupoAsignado: number;
  cupoConsumido: number;
  cupoDisponible: number;
  concilia: boolean;
  idDistribuidor: string;
}

export interface Vehicle {
  ruc: string;
  razonSocial: string;
  idVehiculo: string;
  placa: string;
  conductor: string;
  idConductor: string;
  capacidadAprobada: number;
  propio: boolean;
  idDistribuidor: string;
}

export interface Driver {
  ruc: string;
  razonSocial: string;
  idConductor: string;
  nombre: string;
  cedula: string;
}

export interface AccountWarehouseBreakdown {
  idBodega: string;
  nombre: string;
  saldoAdeudado: number;
  facturasAbiertas: number;
  matched: boolean;
}

export interface AccountStatus {
  ruc: string;
  razonSocial: string;
  idEstadoCuenta: string;
  saldoAdeudado: number;
  saldoFavor: number;
  anticipos: number;
  idDistribuidor: string;
  porBodega: AccountWarehouseBreakdown[];
}

export interface OdooErrorRow {
  ambiente: string;
  ruc: string;
  razonSocial: string;
  codigoUsado: string;
  http: number;
  error: string;
  requiereCodigo: boolean;
}

export interface ApiFieldCatalog {
  endpoint: string;
  campo: string;
  tipo: string;
  ejemplo: string;
  apariciones: number;
}

export interface EnvironmentSummary {
  ambiente: string;
  servidor: string;
  httpLista: number;
  detalle: string;
  totalDistribuidoresApi: number | null;
  consultados: number;
  conDatos: number;
  conError: number;
  bodegas: number;
  conUbicacion: number;
  sinUbicacion: number;
}

export interface CutSummary {
  cut: string;
  listed: number;
  listedUnique: number;
  clients: number;
  warehouses: number;
  failedEnvironments: number;
  territory: {
    Loja: number;
    'Zamora Chinchipe': number;
  };
  territoryExceptions: {
    missing: number;
    unassigned: number;
  };
  periods: Record<
    string,
    {
      contributors: number;
      bandStart: number;
      exactPct: number;
      totalAssigned: number;
      totalConsumed: number;
    }
  >;
  modelCounts: {
    client: number;
    warehouse: number;
    quota: number;
    warehouseQuota: number;
    product: number;
    vehicle: number;
    driver: number;
    vehicleLink: number;
    driverLink: number;
    account: number;
    accountWarehouse: number;
  };
  quality: {
    duplicateListingRows: number;
    detailErrors: number;
    missingDetail: number;
    missingQuota: number;
    quotaMismatch: number;
    warehouseQuotaMismatch: number;
    vehicleDriverUnmatched: number;
    accountWarehouseUnmatched: number;
  };
}

export interface OdooSnapshot {
  cutSummary: CutSummary;
  environments: EnvironmentSummary[];
  distributors: Distributor[];
  warehouses: Warehouse[];
  distributorQuotas: DistributorQuota[];
  vehicles: Vehicle[];
  drivers: Driver[];
  accountStatuses: AccountStatus[];
  errors: OdooErrorRow[];
  apiFields: ApiFieldCatalog[];
}

export type ProvinceFilter = 'all' | 'Loja' | 'Zamora Chinchipe';
export type TipoDistribuidorFilter = 'all' | 'cupo' | 'meta';
export type WarehouseStatusFilter = 'all' | 'active' | 'blocked' | 'inactive' | 'arch_warning';

export interface FilterState {
  province: ProvinceFilter;
  canton: string;
  tipoDistribuidor: TipoDistribuidorFilter;
  productCode: string;
  distributorRuc: string;
  status: WarehouseStatusFilter;
  period: string;
  search: string;
}

export interface UserSession {
  userId: string;
  email: string;
  displayName: string;
  role: RoleId;
  accessLevel: DataAccessLevel;
  authMethod: 'ldap' | 'sso' | 'demo';
  token: string;
  expiresAt: number;
  territoryScope: string;
}

export interface OverviewResponse {
  cut: string;
  mode: string;
  appliedTerritory: ProvinceFilter;
  roleView: RoleViewType;
  listedUnique: number;
  listed: number;
  clients: number;
  warehouses: number;
  territory: CutSummary['territory'];
  quotaBandStart: number;
  quotaExactPct: number | null;
  totalAssignedQuota: number | null;
  totalConsumedQuota: number | null;
  totalSaldoAdeudado: number | null;
  activeWarehouses: number;
  blockedWarehouses: number;
  archWarnings: number;
  vehicleCount: number;
  driverCount: number;
  geoValidCount: number;
  geoAnomalyCount: number;
  geoMissingCount: number;
  qualityIncidentCount: number;
  operationalAlerts: Array<{
    idBodega: string;
    bodega: string;
    canton: string;
    province: string | null;
    reason: string;
    severity: 'danger' | 'warn';
  }>;
  provinceBreakdown: Array<{
    province: string;
    warehouses: number;
    active: number;
    blocked: number;
    cupo: number;
    meta: number;
  }>;
}

export interface GisWarehousesResponse {
  appliedTerritory: ProvinceFilter;
  totalMatching: number;
  assignedCount: number;
  unassignedCount: number;
  missingCount: number;
  territoryCounts: {
    Loja: number;
    'Zamora Chinchipe': number;
  };
  exceptions: {
    missing: number;
    unassigned: number;
  };
  warehouses: Warehouse[];
  availableCantons: string[];
  availableProducts: Array<{ codigo: string; producto: string }>;
  availableDistributors: Array<{ ruc: string; maskedRuc: string; razonSocial: string }>;
}

export interface CommercialAnalyticsResponse {
  period: string;
  appliedTerritory: ProvinceFilter;
  accessLevel: DataAccessLevel;
  contributors: number;
  bandStart: number;
  exactPct: number | null;
  totalAssigned: number | null;
  totalConsumed: number | null;
  totalAvailable: number | null;
  modelCounts: CutSummary['modelCounts'];
  productBreakdown: Array<{
    codigo: string;
    producto: string;
    bodegas: number;
    asignado: number;
    consumido: number;
    disponible: number;
    pctConsumo: number;
  }>;
  modalitySplit: Array<{ name: string; value: number }>;
  carteraSplit: Array<{ name: string; value: number }>;
  topDistributors: Array<{
    ruc: string;
    razonSocial: string;
    asignado: number;
    consumido: number;
    disponible: number;
    pctConsumo: number;
    estadoCartera: string;
  }>;
  cantonRanking: Array<{
    canton: string;
    province: string;
    warehouses: number;
    asignado: number;
    consumido: number;
    pctConsumo: number;
    topProduct: string;
  }>;
  availableDistributors: Array<{ ruc: string; maskedRuc: string; razonSocial: string }>;
  warehouses: Warehouse[];
  totalSaldoAdeudado: number | null;
}

export interface TerritorialCoverageResponse {
  province: ProvinceFilter;
  appliedTerritory: ProvinceFilter;
  selectedCount: number | null;
  territoryCounts: CutSummary['territory'];
  cantonConcentration: Array<{
    canton: string;
    province: string;
    warehouses: number;
    active: number;
    blocked: number;
    assignedQuota: number;
  }>;
  lowCoverageZones: Array<{
    canton: string;
    province: 'Loja' | 'Zamora Chinchipe';
    warehouses: number;
    active: number;
    blocked: number;
    classification: 'Sin atención' | 'Baja cobertura' | 'Cobertura media' | 'Alta concentración';
  }>;
  heatmapPoints: Array<{
    idBodega: string;
    nombre: string;
    coordinates: [number, number];
    weight: number;
    province: 'Loja' | 'Zamora Chinchipe';
  }>;
}

export interface IntegrationStatusResponse {
  cut: string;
  listedUnique: number;
  clients: number;
  failedEnvironments: number;
  warehouses: number;
  geolocatedWarehouses: number;
  accountCount: number;
  accountWarehouseCount: number;
  environments: EnvironmentSummary[];
  quality: CutSummary['quality'];
  errors: OdooErrorRow[];
  geoAnomalies: Warehouse[];
  missingLocationWarehouses: Warehouse[];
  quotaMismatches: {
    distributors: DistributorQuota[];
    warehouses: Array<{
      idBodega: string;
      bodega: string;
      ruc: string;
      codigo: string;
      producto: string;
      asignado: number;
      consumido: number;
      disponible: number;
    }>;
  };
  archWarnings: Warehouse[];
  apiFields: ApiFieldCatalog[];
}

export interface DecisionAnalysisResponse {
  appliedTerritory: ProvinceFilter;
  territoryCounts: CutSummary['territory'];
  cantonMetrics: Array<{
    canton: string;
    province: string;
    warehouses: number;
    assignedQuota: number;
    consumedQuota: number;
    utilizationPct: number;
    fleetCapacity: number;
    healthyRatioPct: number;
  }>;
  coverageGaps: Array<{
    canton: string;
    province: string;
    warehouses: number;
    utilizationPct: number;
    gapLevel: 'Alta' | 'Media' | 'Baja';
    summary: string;
  }>;
  recommendations: Array<{
    id: string;
    priority: 'Alta' | 'Media' | 'Estratégica';
    title: string;
    detail: string;
    impact: string;
  }>;
}

export interface WarehouseDetailResponse {
  warehouse: Warehouse;
  distributor: Distributor | null;
  distributorQuota: DistributorQuota | null;
  vehicles: Vehicle[];
  drivers: Driver[];
  accountStatus: AccountStatus | null;
}
