import type {
  DataAccessLevel,
  ModuleDefinition,
  ModuleId,
  ProvinceFilter,
  RoleCapabilities,
  RoleDefinition,
  RoleId,
} from '@/shared/contracts';

export const MODULES: ModuleDefinition[] = [
  {
    id: 'home',
    path: '/',
    title: 'Visión general',
    caption: 'Corte y alcance',
    icon: 'home',
    reactModule: 'features/overview',
    uxModule: 'Visión general',
    dasCode: 'Transversal',
    format: 'JSON + MVT',
    backendService: 'commercial-info-service / spatial-analytics-gis-service',
  },
  {
    id: 'm4',
    path: '/integracion',
    title: 'Integración y calidad',
    caption: 'Linaje, integridad y cobertura del corte',
    icon: 'database',
    reactModule: 'features/data-integration',
    uxModule: 'Módulo 1: Integración y calidad',
    dasCode: 'Módulo 4 (CU-4.1–4.3)',
    format: 'JSON (Estado/Logs)',
    backendService: 'loja-gas-api-consumer-service / geocoding-maps-service',
  },
  {
    id: 'm3',
    path: '/comercial',
    title: 'Información comercial',
    caption: 'Cupos, catálogo y recursos operativos',
    icon: 'chart',
    reactModule: 'features/commercial-analytics',
    uxModule: 'Módulo 2: Información comercial',
    dasCode: 'Módulo 3 (CU-3.1–3.3)',
    format: 'JSON (OLAP) / CSV',
    backendService: 'commercial-info-service',
  },
  {
    id: 'm2',
    path: '/mapa',
    title: 'Analítica geoespacial',
    caption: 'Mapa WebGL por provincia y tabla equivalente',
    icon: 'map',
    reactModule: 'features/map-viewer',
    uxModule: 'Módulo 3: Analítica geoespacial',
    dasCode: 'Módulo 2 (CU-2.1–2.3)',
    format: 'MVT (WebGL) + Tabla',
    backendService: 'spatial-analytics-gis-service / geocoding-maps-service',
  },
  {
    id: 'm1',
    path: '/territorial',
    title: 'Inteligencia territorial',
    caption: 'Presencia de bodegas y densidad por provincia',
    icon: 'target',
    reactModule: 'features/territorial-intel',
    uxModule: 'Módulo 4: Inteligencia territorial',
    dasCode: 'Módulo 1 (CU-1.1–1.3)',
    format: 'MVT (Heatmaps)',
    backendService: 'territorial-intelligence-service / spatial-analytics-gis-service',
  },
  {
    id: 'm5',
    path: '/decisiones',
    title: 'Toma de decisiones',
    caption: 'Comparación territorial, ponderaciones e IA',
    icon: 'spark',
    reactModule: 'features/decision-support',
    uxModule: 'Módulo 5: Toma de decisiones',
    dasCode: 'Módulo 5 (CU-5.1–5.3)',
    format: 'JSON + MVT',
    backendService: 'decision-support-service / ai-recommendation-engine',
  },
  {
    id: 'm6',
    path: '/acceso',
    title: 'Experiencia y acceso',
    caption: 'Perfiles previstos, RBAC y accesibilidad',
    icon: 'shield',
    reactModule: 'features/iam-access',
    uxModule: 'Módulo 6: Experiencia y acceso',
    dasCode: 'Módulo 6 (CU-6.1–6.3)',
    format: 'SSO / SAML2 / Token',
    backendService: 'identity-auth-service / api-gateway (RBAC)',
  },
];

export const ROLES: Record<RoleId, RoleDefinition> = {
  invitado: {
    id: 'invitado',
    name: 'Invitado',
    shortLabel: 'Modo de exploración',
    accessLevel: 'agregado',
    permissionLevel: 'lectura',
    viewType: 'invitado',
    defaultTerritory: 'all',
    capabilities: {
      canExportCsv: false,
      canRunSpatialAnalysis: false,
      canManageCompetitors: false,
      canValidateLocations: false,
      canConfigureSync: false,
      canManageExpansionPlan: false,
      canManageRoles: false,
      canViewFleetDetail: false,
      canViewFinancials: false,
    },
    accentColor: '#67768A',
    badgeLabel: 'MODO DEMO · AGREGADO',
    description: 'Acceso de demostración a cifras agregadas y cartografía regional sin datos sensibles.',
    views: ['home', 'm1', 'm2'],
    demoEmail: 'invitado@lojagas.com.ec',
    demoPassword: 'Lojagas2026!',
    territoryScope: 'Loja y Zamora Chinchipe (agregado)',
  },
  gerente: {
    id: 'gerente',
    name: 'Gerencia General',
    shortLabel: 'Dirección ejecutiva',
    accessLevel: 'financiero',
    permissionLevel: 'lectura',
    viewType: 'gerencia',
    defaultTerritory: 'all',
    capabilities: {
      canExportCsv: true,
      canRunSpatialAnalysis: false,
      canManageCompetitors: false,
      canValidateLocations: false,
      canConfigureSync: false,
      canManageExpansionPlan: true,
      canManageRoles: false,
      canViewFleetDetail: false,
      canViewFinancials: true,
    },
    accentColor: '#1E3264',
    badgeLabel: 'VISTA EJECUTIVA · GLOBAL',
    description:
      'Visión ejecutiva global (CU-6.2/6.3.1), cartera financiera, exploración cartográfica y decisiones estratégicas de expansión.',
    views: ['home', 'm2', 'm3', 'm5', 'm6'],
    demoEmail: 'gerencia@lojagas.com.ec',
    demoPassword: 'Lojagas2026!',
    territoryScope: 'Regional completo (Loja + Zamora)',
  },
  jefe: {
    id: 'jefe',
    name: 'Jefatura Comercial',
    shortLabel: 'Gestión territorial',
    accessLevel: 'financiero',
    permissionLevel: 'edición',
    viewType: 'jefatura',
    defaultTerritory: 'Loja',
    capabilities: {
      canExportCsv: true,
      canRunSpatialAnalysis: true,
      canManageCompetitors: false,
      canValidateLocations: false,
      canConfigureSync: false,
      canManageExpansionPlan: true,
      canManageRoles: false,
      canViewFleetDetail: true,
      canViewFinancials: true,
    },
    accentColor: '#BC821B',
    badgeLabel: 'JEFATURA · ZONA ASIGNADA',
    description:
      'Supervisión territorial delimitada por zona asignada (CU-6.3.2), cumplimiento de cupos, cartera y planeación comercial.',
    views: ['home', 'm1', 'm2', 'm3', 'm5', 'm6'],
    demoEmail: 'comercial@lojagas.com.ec',
    demoPassword: 'Lojagas2026!',
    territoryScope: 'Zona asignada: Loja (configurable por Admin)',
  },
  analista: {
    id: 'analista',
    name: 'Analista Comercial',
    shortLabel: 'Analítica BI/GIS',
    accessLevel: 'operativo',
    permissionLevel: 'edición',
    viewType: 'analista',
    defaultTerritory: 'all',
    capabilities: {
      canExportCsv: true,
      canRunSpatialAnalysis: true,
      canManageCompetitors: true,
      canValidateLocations: true,
      canConfigureSync: false,
      canManageExpansionPlan: false,
      canManageRoles: false,
      canViewFleetDetail: true,
      canViewFinancials: false,
    },
    accentColor: '#006C82',
    badgeLabel: 'BI / GIS · OPERATIVO',
    description:
      'Analítica BI/GIS completa (capas, buffers, competencia y validación de ubicaciones CU-4.3), sin datos financieros LOPDP ni gobierno de roles.',
    views: ['home', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6'],
    demoEmail: 'analista@lojagas.com.ec',
    demoPassword: 'Lojagas2026!',
    territoryScope: 'Regional completo (Loja + Zamora)',
  },
  operador: {
    id: 'operador',
    name: 'Operaciones',
    shortLabel: 'Operación y flota',
    accessLevel: 'operativo',
    permissionLevel: 'lectura',
    viewType: 'operaciones',
    defaultTerritory: 'all',
    capabilities: {
      canExportCsv: false,
      canRunSpatialAnalysis: false,
      canManageCompetitors: false,
      canValidateLocations: false,
      canConfigureSync: false,
      canManageExpansionPlan: false,
      canManageRoles: false,
      canViewFleetDetail: true,
      canViewFinancials: false,
    },
    accentColor: '#16835D',
    badgeLabel: 'OPERACIONES · FLOTA',
    description:
      'Monitoreo operativo en solo lectura de bodegas activas/bloqueadas, alertas ARCH, flota vehicular, conductores y calidad de extracción.',
    views: ['home', 'm1', 'm2', 'm3', 'm4', 'm6'],
    demoEmail: 'operaciones@lojagas.com.ec',
    demoPassword: 'Lojagas2026!',
    territoryScope: 'Regional completo (Loja + Zamora)',
  },
  admin: {
    id: 'admin',
    name: 'Administración del Sistema',
    shortLabel: 'Control y RBAC',
    accessLevel: 'financiero',
    permissionLevel: 'administración',
    viewType: 'administracion',
    defaultTerritory: 'all',
    capabilities: {
      canExportCsv: true,
      canRunSpatialAnalysis: true,
      canManageCompetitors: true,
      canValidateLocations: true,
      canConfigureSync: true,
      canManageExpansionPlan: false,
      canManageRoles: true,
      canViewFleetDetail: true,
      canViewFinancials: true,
    },
    accentColor: '#8359C1',
    badgeLabel: 'ADMIN · GOBIERNO',
    description:
      'Gobierno técnico de conectores Odoo (CU-4.1), geocodificación (CU-4.2), matriz RBAC y asignación territorial de perfiles (CU-6.3).',
    views: ['home', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6'],
    demoEmail: 'admin@lojagas.com.ec',
    demoPassword: 'Lojagas2026!',
    territoryScope: 'Acceso total multi-servicio',
  },
};

export function getRoleCapabilities(role: RoleId): RoleCapabilities {
  return ROLES[role].capabilities;
}

export function getTerritoryScopeLabel(
  territory: ProvinceFilter,
  accessLevel: DataAccessLevel
): string {
  if (accessLevel === 'agregado') {
    return territory === 'all'
      ? 'Loja y Zamora Chinchipe (agregado)'
      : `${territory} (agregado)`;
  }
  if (territory === 'all') {
    return 'Regional completo (Loja + Zamora)';
  }
  return `Zona asignada: ${territory}`;
}

export function isModulePermitted(
  role: RoleId,
  moduleId: ModuleId,
  overrideViews?: ModuleId[]
): boolean {
  const views = overrideViews ?? ROLES[role].views;
  return views.includes(moduleId);
}

export function getModuleById(moduleId: ModuleId): ModuleDefinition {
  return MODULES.find((m) => m.id === moduleId) ?? MODULES[0];
}

export function getModuleByPath(pathname: string): ModuleDefinition {
  return MODULES.find((m) => m.path === pathname) ?? MODULES[0];
}
