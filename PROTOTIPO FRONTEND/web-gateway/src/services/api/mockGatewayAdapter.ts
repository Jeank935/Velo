import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import rawSnapshot from '@/data/odooSnapshot.json';
import rawGeography from '@/data/geography.json';
import type {
  CommercialAnalyticsResponse,
  DecisionAnalysisResponse,
  FilterState,
  GeoFeatureCollection,
  GisWarehousesResponse,
  IntegrationStatusResponse,
  ModuleId,
  OdooSnapshot,
  OverviewResponse,
  ProvinceFilter,
  RoleId,
  TerritorialCoverageResponse,
  UserSession,
  Warehouse,
  WarehouseDetailResponse,
} from '@/shared/contracts';
import { ROLES } from '@/shared/rbac/roles';
import { canViewFinancials, canViewOperationalDetail, maskCedula, maskRuc } from '@/shared/lopdp/privacy';
import { createSimulatedJwt } from '@/shared/rbac/jwt';
import { useRbacPolicyStore } from '@/stores/useRbacPolicyStore';

const snapshot = rawSnapshot as unknown as OdooSnapshot;
const geography = rawGeography as unknown as GeoFeatureCollection;

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const cleanup = () => {
      if (signal && typeof signal.removeEventListener === 'function') {
        signal.removeEventListener('abort', onAbort);
      }
    };
    if (signal && typeof signal.addEventListener === 'function') {
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

function buildResponse<T>(
  config: InternalAxiosRequestConfig,
  data: T,
  status = 200,
  statusText = 'OK'
): AxiosResponse<T> {
  return {
    data,
    status,
    statusText,
    headers: {
      'content-type': 'application/json',
      'x-gateway-service': 'lojagas-api-gateway-mock',
    },
    config,
  };
}

function parseQueryParams(config: InternalAxiosRequestConfig): Record<string, string> {
  const out: Record<string, string> = {};
  if (config.params && typeof config.params === 'object') {
    for (const [k, v] of Object.entries(config.params)) {
      if (v !== undefined && v !== null) out[k] = String(v);
    }
  }
  return out;
}

function extractFilters(params: Record<string, string>): FilterState {
  return {
    province: (params.province as FilterState['province']) || 'all',
    canton: params.canton || 'all',
    tipoDistribuidor: (params.tipoDistribuidor as FilterState['tipoDistribuidor']) || 'all',
    productCode: params.productCode || 'all',
    distributorRuc: params.distributorRuc || 'all',
    status: (params.status as FilterState['status']) || 'all',
    period: params.period || '2026-12',
    search: (params.search || '').trim().toLowerCase(),
  };
}

function filterWarehouses(warehouses: Warehouse[], filters: FilterState): Warehouse[] {
  return warehouses.filter((w) => {
    if (filters.province !== 'all' && w.province !== filters.province) return false;
    if (filters.canton !== 'all' && w.cantonHint !== filters.canton) return false;
    if (filters.tipoDistribuidor !== 'all' && w.tipoDistribuidor !== filters.tipoDistribuidor) return false;
    if (filters.distributorRuc !== 'all' && w.ruc !== filters.distributorRuc) return false;
    if (filters.productCode !== 'all') {
      const hasProduct = w.cupos.some((c) => c.codigo === filters.productCode);
      if (!hasProduct) return false;
    }
    if (filters.status === 'active' && (!w.activa || w.bloqueada)) return false;
    if (filters.status === 'blocked' && !w.bloqueada) return false;
    if (filters.status === 'inactive' && w.activa) return false;
    if (filters.status === 'arch_warning' && !w.documentacionARCH.advertencia) return false;
    if (filters.search) {
      const haystack = `${w.razonSocial} ${w.bodega} ${w.direccion} ${w.codigoBodega} ${w.documentacionARCH.codigo} ${w.cantonHint}`.toLowerCase();
      if (!haystack.includes(filters.search)) return false;
    }
    return true;
  });
}

function sanitizeWarehouseForRole(w: Warehouse, role: RoleId): Warehouse {
  if (canViewOperationalDetail(role)) {
    return {
      ...w,
      ruc: maskRuc(w.ruc, role),
      idDistribuidor: maskRuc(w.idDistribuidor, role),
    };
  }
  return {
    ...w,
    ruc: 'Reservado (LOPDP)',
    idDistribuidor: 'Reservado',
    razonSocial: `Distribuidor regional #${w.idCliente}`,
    bodega: `Bodega ${w.codigoBodega || w.idBodega}`,
    motivoBloqueo: w.bloqueada ? 'Restricción operativa (detalle reservado)' : '',
  };
}

function getRoleFromHeaders(config: InternalAxiosRequestConfig): RoleId {
  const raw = String(config.headers?.['X-User-Role'] || 'invitado') as RoleId;
  return ROLES[raw] ? raw : 'invitado';
}

function assertModuleAccess(
  config: InternalAxiosRequestConfig,
  effectiveViews: ModuleId[],
  requiredModule: ModuleId,
  role: RoleId
) {
  if (!effectiveViews.includes(requiredModule)) {
    throw {
      response: buildResponse(
        config,
        {
          message: `Acceso denegado (403): el perfil ${ROLES[role].name} no tiene habilitado el módulo ${requiredModule}.`,
        },
        403,
        'Forbidden'
      ),
      isAxiosError: true,
    };
  }
}

function buildAvailableDistributors(warehouses: Warehouse[], role: RoleId) {
  if (!canViewOperationalDetail(role)) return [];
  const map = new Map<string, { ruc: string; maskedRuc: string; razonSocial: string }>();
  for (const w of warehouses) {
    if (!map.has(w.ruc)) {
      map.set(w.ruc, {
        ruc: w.ruc,
        maskedRuc: maskRuc(w.ruc, role),
        razonSocial: w.razonSocial,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.razonSocial.localeCompare(b.razonSocial, 'es'));
}

const CANTON_CATALOG: Array<{ province: 'Loja' | 'Zamora Chinchipe'; canton: string; aliases: string[] }> = [
  { province: 'Loja', canton: 'Loja', aliases: ['Loja'] },
  { province: 'Loja', canton: 'Catamayo', aliases: ['Catamayo'] },
  { province: 'Loja', canton: 'Saraguro', aliases: ['Saraguro'] },
  { province: 'Loja', canton: 'Macará', aliases: ['Macará'] },
  { province: 'Loja', canton: 'Calvas (Cariamanga)', aliases: ['Calvas (Cariamanga)', 'Calvas'] },
  { province: 'Loja', canton: 'Paltas (Catacocha)', aliases: ['Paltas (Catacocha)', 'Paltas'] },
  { province: 'Loja', canton: 'Celica', aliases: ['Celica'] },
  { province: 'Loja', canton: 'Zapotillo', aliases: ['Zapotillo'] },
  { province: 'Loja', canton: 'Gonzanamá', aliases: ['Gonzanamá'] },
  { province: 'Loja', canton: 'Puyango (Alamor)', aliases: ['Puyango', 'Puyango (Alamor)'] },
  { province: 'Loja', canton: 'Espíndola', aliases: ['Espíndola'] },
  { province: 'Loja', canton: 'Quilanga', aliases: ['Quilanga'] },
  { province: 'Loja', canton: 'Sozoranga', aliases: ['Sozoranga'] },
  { province: 'Loja', canton: 'Chaguarpamba', aliases: ['Chaguarpamba'] },
  { province: 'Loja', canton: 'Olmedo', aliases: ['Olmedo'] },
  { province: 'Zamora Chinchipe', canton: 'Zamora', aliases: ['Zamora'] },
  { province: 'Zamora Chinchipe', canton: 'Yantzaza', aliases: ['Yantzaza'] },
  { province: 'Zamora Chinchipe', canton: 'El Pangui', aliases: ['El Pangui'] },
  {
    province: 'Zamora Chinchipe',
    canton: 'Centinela del Cóndor (Zumbi)',
    aliases: ['Centinela del Cóndor (Zumbi)'],
  },
  { province: 'Zamora Chinchipe', canton: 'Chinchipe (Zumba)', aliases: ['Chinchipe (Zumba)', 'Chinchipe'] },
  { province: 'Zamora Chinchipe', canton: 'Palanda', aliases: ['Palanda'] },
  { province: 'Zamora Chinchipe', canton: 'Paquisha', aliases: ['Paquisha'] },
  { province: 'Zamora Chinchipe', canton: 'Nangaritza', aliases: ['Nangaritza'] },
  { province: 'Zamora Chinchipe', canton: 'Yacuambi', aliases: ['Yacuambi'] },
];

export const mockGatewayAdapter: AxiosAdapter = async (config) => {
  const url = (config.url || '').replace(/^\/+/, '');
  const method = (config.method || 'get').toLowerCase();
  const role = getRoleFromHeaders(config);
  const policyState = useRbacPolicyStore.getState();
  const effectiveViews = policyState.getEffectiveViews(role);
  const effectiveTerritory: ProvinceFilter = policyState.getEffectiveTerritory(role);
  const params = parseQueryParams(config);
  const rawFilters = extractFilters(params);
  const filters: FilterState = {
    ...rawFilters,
    province: effectiveTerritory !== 'all' ? effectiveTerritory : rawFilters.province,
    distributorRuc: canViewOperationalDetail(role) ? rawFilters.distributorRuc : 'all',
  };
  const scopedWarehouses =
    effectiveTerritory === 'all'
      ? snapshot.warehouses
      : snapshot.warehouses.filter((w) => w.province === effectiveTerritory);

  await sleepWithAbort(65, config.signal as AbortSignal | undefined);

  // 1. identity-auth-service
  if (method === 'post' && url === 'auth/login') {
    const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data || {};
    const identifier = String(body.identifier || '').trim().toLowerCase();
    const password = String(body.password || '');

    const matchedRole = Object.values(ROLES).find(
      (r) =>
        r.demoEmail.toLowerCase() === identifier ||
        r.id.toLowerCase() === identifier ||
        r.demoEmail.split('@')[0].toLowerCase() === identifier
    );

    if (!matchedRole || password.length < 4) {
      const errResponse = buildResponse(
        config,
        {
          message:
            'Credenciales no reconocidas. Usa uno de los correos corporativos demo (ej. analista@lojagas.com.ec / Lojagas2026!) o el acceso rápido por perfil.',
        },
        401,
        'Unauthorized'
      );
      throw { response: errResponse, isAxiosError: true };
    }

    const session: UserSession = {
      userId: `usr-${matchedRole.id}`,
      email: matchedRole.demoEmail,
      displayName: matchedRole.name,
      role: matchedRole.id,
      accessLevel: matchedRole.accessLevel,
      authMethod: 'ldap',
      token: createSimulatedJwt(matchedRole.id, matchedRole.demoEmail, 'ldap'),
      expiresAt: Date.now() + 8 * 60 * 60 * 1000,
      territoryScope: matchedRole.territoryScope,
    };
    return buildResponse(config, { session });
  }

  if (method === 'post' && (url === 'auth/sso' || url === 'auth/demo')) {
    const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data || {};
    const reqRole = (body.role as RoleId) || 'invitado';
    const def = ROLES[reqRole] || ROLES.invitado;
    const authMethod = url === 'auth/sso' ? 'sso' : 'demo';
    const session: UserSession = {
      userId: `${authMethod}-${def.id}`,
      email: def.demoEmail,
      displayName: def.name,
      role: def.id,
      accessLevel: def.accessLevel,
      authMethod,
      token: createSimulatedJwt(def.id, def.demoEmail, authMethod),
      expiresAt: Date.now() + 8 * 60 * 60 * 1000,
      territoryScope: def.territoryScope,
    };
    return buildResponse(config, { session });
  }

  // 2. Overview (commercial-info-service + spatial-analytics-gis-service)
  if (method === 'get' && url === 'commercial/overview') {
    const { cutSummary } = snapshot;
    const isGlobalScope = effectiveTerritory === 'all';
    const warehouses = scopedWarehouses;
    const activeWarehouses = warehouses.filter((w) => w.activa && !w.bloqueada).length;
    const blockedWarehouses = warehouses.filter((w) => w.bloqueada).length;
    const archWarnings = warehouses.filter((w) => Boolean(w.documentacionARCH.advertencia)).length;
    const geoValidCount = warehouses.filter((w) => w.geoStatus === 'assigned').length;
    const geoAnomalyCount = warehouses.filter((w) => w.province === null && w.geoStatus !== 'missing').length;
    const geoMissingCount = warehouses.filter((w) => w.geoStatus === 'missing').length;

    const scopedRucs = new Set(warehouses.map((w) => w.ruc));
    const scopedClients = isGlobalScope
      ? cutSummary.clients
      : new Set(warehouses.map((w) => w.idCliente)).size;
    const totalAssignedRaw = warehouses.reduce(
      (sum, w) => sum + w.cupos.reduce((s, c) => s + c.asignado, 0),
      0
    );
    const totalConsumedRaw = warehouses.reduce(
      (sum, w) => sum + w.cupos.reduce((s, c) => s + c.consumido, 0),
      0
    );

    const periodInfo = cutSummary.periods['2026-12'];
    const scopedPct = isGlobalScope
      ? periodInfo.exactPct
      : totalAssignedRaw > 0
      ? Number(((totalConsumedRaw / totalAssignedRaw) * 100).toFixed(2))
      : 0;
    const scopedBandStart = isGlobalScope ? periodInfo.bandStart : Math.floor(scopedPct / 10) * 10;

    const opAllowed = canViewOperationalDetail(role);
    const finAllowed = canViewFinancials(role);

    const totalSaldoAdeudado = finAllowed
      ? Number(
          snapshot.accountStatuses
            .filter((a) => isGlobalScope || scopedRucs.has(a.ruc))
            .reduce((acc, a) => acc + a.saldoAdeudado, 0)
            .toFixed(2)
        )
      : null;

    const vehicleCount = isGlobalScope
      ? cutSummary.modelCounts.vehicle
      : snapshot.vehicles.filter((v) => scopedRucs.has(v.ruc)).length;
    const driverCount = isGlobalScope
      ? cutSummary.modelCounts.driver
      : snapshot.drivers.filter((d) => scopedRucs.has(d.ruc)).length;

    const q = cutSummary.quality;
    const qualityIncidentCount =
      q.duplicateListingRows +
      q.detailErrors +
      q.quotaMismatch +
      q.warehouseQuotaMismatch +
      q.accountWarehouseUnmatched +
      cutSummary.territoryExceptions.unassigned +
      cutSummary.territoryExceptions.missing;

    const operationalAlerts = opAllowed
      ? warehouses
          .filter((w) => w.bloqueada || Boolean(w.documentacionARCH.advertencia))
          .slice(0, 8)
          .map((w) => ({
            idBodega: w.idBodega,
            bodega: w.bodega,
            canton: w.cantonHint,
            province: w.province,
            reason: w.bloqueada
              ? w.motivoBloqueo || 'Bodega bloqueada en Odoo'
              : w.documentacionARCH.advertencia,
            severity: (w.bloqueada ? 'danger' : 'warn') as 'danger' | 'warn',
          }))
      : [];

    const provinceBreakdown = (['Loja', 'Zamora Chinchipe'] as const)
      .filter((prov) => isGlobalScope || prov === effectiveTerritory)
      .map((prov) => {
        const list = warehouses.filter((w) => w.province === prov);
        return {
          province: prov,
          warehouses: list.length,
          active: list.filter((w) => w.activa && !w.bloqueada).length,
          blocked: list.filter((w) => w.bloqueada).length,
          cupo: list.filter((w) => w.tipoDistribuidor === 'cupo').length,
          meta: list.filter((w) => w.tipoDistribuidor === 'meta').length,
        };
      });

    const payload: OverviewResponse = {
      cut: cutSummary.cut,
      mode: opAllowed
        ? isGlobalScope
          ? 'API Gateway simulado (datos Odoo)'
          : `Gateway filtrado · Zona ${effectiveTerritory}`
        : 'Corte agregado (Invitado)',
      appliedTerritory: effectiveTerritory,
      roleView: ROLES[role].viewType,
      listedUnique: isGlobalScope ? cutSummary.listedUnique : scopedRucs.size,
      listed: isGlobalScope ? cutSummary.listed : scopedRucs.size,
      clients: scopedClients,
      warehouses: isGlobalScope ? cutSummary.warehouses : warehouses.length,
      territory: {
        Loja:
          effectiveTerritory === 'Zamora Chinchipe'
            ? 0
            : warehouses.filter((w) => w.province === 'Loja').length,
        'Zamora Chinchipe':
          effectiveTerritory === 'Loja'
            ? 0
            : warehouses.filter((w) => w.province === 'Zamora Chinchipe').length,
      },
      quotaBandStart: scopedBandStart,
      quotaExactPct: opAllowed ? scopedPct : null,
      totalAssignedQuota: opAllowed ? totalAssignedRaw : null,
      totalConsumedQuota: opAllowed ? totalConsumedRaw : null,
      totalSaldoAdeudado,
      activeWarehouses,
      blockedWarehouses,
      archWarnings,
      vehicleCount,
      driverCount,
      geoValidCount,
      geoAnomalyCount,
      geoMissingCount,
      qualityIncidentCount,
      operationalAlerts,
      provinceBreakdown,
    };
    return buildResponse(config, payload);
  }

  // 3. GIS Warehouses & Geography
  if (method === 'get' && url === 'gis/geography') {
    return buildResponse(config, geography);
  }

  if (method === 'get' && url === 'gis/warehouses') {
    const filtered = filterWarehouses(scopedWarehouses, filters);
    const filteredForTerritory = filterWarehouses(scopedWarehouses, {
      ...filters,
      province: effectiveTerritory !== 'all' ? effectiveTerritory : 'all',
      canton: 'all',
    });
    const availableCantons = Array.from(
      new Set(
        scopedWarehouses
          .filter((w) => filters.province === 'all' || w.province === filters.province)
          .map((w) => w.cantonHint)
      )
    ).sort((a, b) => a.localeCompare(b, 'es'));

    const productMap = new Map<string, string>();
    for (const w of scopedWarehouses) {
      for (const c of w.cupos) {
        productMap.set(c.codigo, c.producto);
      }
    }
    const availableProducts = Array.from(productMap.entries()).map(([codigo, producto]) => ({
      codigo,
      producto,
    }));

    const payload: GisWarehousesResponse = {
      appliedTerritory: effectiveTerritory,
      totalMatching: filtered.length,
      assignedCount: filtered.filter((w) => w.geoStatus === 'assigned').length,
      unassignedCount:
        effectiveTerritory === 'all'
          ? filtered.filter((w) => w.province === null && w.geoStatus !== 'missing').length
          : 0,
      missingCount:
        effectiveTerritory === 'all'
          ? filtered.filter((w) => w.geoStatus === 'missing').length
          : 0,
      territoryCounts: {
        Loja:
          effectiveTerritory === 'Zamora Chinchipe'
            ? 0
            : filteredForTerritory.filter((w) => w.province === 'Loja').length,
        'Zamora Chinchipe':
          effectiveTerritory === 'Loja'
            ? 0
            : filteredForTerritory.filter((w) => w.province === 'Zamora Chinchipe').length,
      },
      exceptions: snapshot.cutSummary.territoryExceptions,
      warehouses: filtered.map((w) => sanitizeWarehouseForRole(w, role)),
      availableCantons,
      availableProducts,
      availableDistributors: buildAvailableDistributors(scopedWarehouses, role),
    };
    return buildResponse(config, payload);
  }

  // 4. Warehouse Detail (for WarehouseDrawer)
  if (method === 'get' && url.startsWith('gis/warehouses/')) {
    const idBodega = url.replace('gis/warehouses/', '');
    const found = snapshot.warehouses.find((w) => w.idBodega === idBodega);
    if (!found) {
      throw { response: buildResponse(config, { message: 'Bodega no encontrada' }, 404, 'Not Found') };
    }
    if (effectiveTerritory !== 'all' && found.province !== effectiveTerritory) {
      throw {
        response: buildResponse(
          config,
          {
            message: `Acceso denegado (403): esta bodega está fuera de tu zona territorial asignada (${effectiveTerritory}).`,
          },
          403,
          'Forbidden'
        ),
        isAxiosError: true,
      };
    }
    const opAllowed = canViewOperationalDetail(role);
    const finAllowed = canViewFinancials(role);
    const dist = opAllowed ? snapshot.distributors.find((d) => d.ruc === found.ruc && d.http === 200) || null : null;
    const quota = opAllowed ? snapshot.distributorQuotas.find((q) => q.ruc === found.ruc) || null : null;
    const vehicles = opAllowed ? snapshot.vehicles.filter((v) => v.ruc === found.ruc) : [];
    const drivers = opAllowed
      ? snapshot.drivers
          .filter((d) => d.ruc === found.ruc)
          .map((d) => ({ ...d, cedula: maskCedula(d.cedula, role) }))
      : [];
    const account = finAllowed ? snapshot.accountStatuses.find((a) => a.ruc === found.ruc) || null : null;

    const payload: WarehouseDetailResponse = {
      warehouse: sanitizeWarehouseForRole(found, role),
      distributor: dist ? { ...dist, ruc: maskRuc(dist.ruc, role) } : null,
      distributorQuota: quota ? { ...quota, ruc: maskRuc(quota.ruc, role) } : null,
      vehicles,
      drivers,
      accountStatus: account ? { ...account, ruc: maskRuc(account.ruc, role) } : null,
    };
    return buildResponse(config, payload);
  }

  // 5. Commercial Analytics (commercial-info-service)
  if (method === 'get' && url === 'commercial/analytics') {
    assertModuleAccess(config, effectiveViews, 'm3', role);
    const periodInfo = snapshot.cutSummary.periods[filters.period] || snapshot.cutSummary.periods['2026-12'];
    const filtered = filterWarehouses(scopedWarehouses, filters);
    const opAllowed = canViewOperationalDetail(role);
    const finAllowed = canViewFinancials(role);

    const productAgg = new Map<
      string,
      { codigo: string; producto: string; bodegas: number; asignado: number; consumido: number; disponible: number }
    >();
    const cantonAgg = new Map<
      string,
      {
        canton: string;
        province: string;
        warehouses: number;
        asignado: number;
        consumido: number;
        byProduct: Record<string, number>;
      }
    >();

    for (const w of filtered) {
      const provLabel = w.province || 'Sin provincia';
      const cantonKey = `${w.cantonHint}::${provLabel}`;
      const cEntry = cantonAgg.get(cantonKey) || {
        canton: w.cantonHint,
        province: provLabel,
        warehouses: 0,
        asignado: 0,
        consumido: 0,
        byProduct: {},
      };
      cEntry.warehouses += 1;

      for (const c of w.cupos) {
        if (filters.productCode !== 'all' && c.codigo !== filters.productCode) continue;
        const curr = productAgg.get(c.codigo) || {
          codigo: c.codigo,
          producto: c.producto,
          bodegas: 0,
          asignado: 0,
          consumido: 0,
          disponible: 0,
        };
        curr.bodegas += 1;
        curr.asignado += c.asignado;
        curr.consumido += c.consumido;
        curr.disponible += c.disponible;
        productAgg.set(c.codigo, curr);

        cEntry.asignado += c.asignado;
        cEntry.consumido += c.consumido;
        cEntry.byProduct[c.codigo] = (cEntry.byProduct[c.codigo] || 0) + c.consumido;
      }
      cantonAgg.set(cantonKey, cEntry);
    }

    const productBreakdown = Array.from(productAgg.values())
      .map((p) => ({
        ...p,
        pctConsumo: p.asignado > 0 ? Number(((p.consumido / p.asignado) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.asignado - a.asignado);

    const cantonRanking = Array.from(cantonAgg.values())
      .map((c) => {
        const topEntry = Object.entries(c.byProduct).sort((a, b) => b[1] - a[1])[0];
        return {
          canton: c.canton,
          province: c.province,
          warehouses: c.warehouses,
          asignado: c.asignado,
          consumido: c.consumido,
          pctConsumo: c.asignado > 0 ? Number(((c.consumido / c.asignado) * 100).toFixed(1)) : 0,
          topProduct: topEntry ? topEntry[0] : 'N/D',
        };
      })
      .sort((a, b) => b.asignado - a.asignado)
      .slice(0, 12);

    const modalitySplit = [
      { name: 'Meta', value: filtered.filter((w) => w.tipoDistribuidor === 'meta').length },
      { name: 'Cupo', value: filtered.filter((w) => w.tipoDistribuidor === 'cupo').length },
    ];

    const matchedRucs = new Set(filtered.map((w) => w.ruc));
    const scopedDistributors = snapshot.distributors.filter(
      (d) => d.http === 200 && (effectiveTerritory === 'all' || matchedRucs.has(d.ruc))
    );
    const carteraSplit = [
      { name: 'Al Día', value: scopedDistributors.filter((d) => d.estadoCartera === 'Al Dia').length },
      { name: 'Bloqueado', value: scopedDistributors.filter((d) => d.estadoCartera === 'Bloqueado').length },
    ];

    const carteraMap = new Map(scopedDistributors.map((d) => [d.ruc, d.estadoCartera]));
    const topDistributors = opAllowed
      ? snapshot.distributorQuotas
          .filter((q) => q.hasQuota && matchedRucs.has(q.ruc))
          .sort((a, b) => b.cupoAsignado - a.cupoAsignado)
          .slice(0, 10)
          .map((q) => ({
            ruc: maskRuc(q.ruc, role),
            razonSocial: q.razonSocial,
            asignado: q.cupoAsignado,
            consumido: q.cupoConsumido,
            disponible: q.cupoDisponible,
            pctConsumo:
              q.cupoAsignado > 0 ? Number(((q.cupoConsumido / q.cupoAsignado) * 100).toFixed(1)) : 0,
            estadoCartera: finAllowed ? carteraMap.get(q.ruc) || 'Al Dia' : 'Reservado',
          }))
      : [];

    const totalAssigned = opAllowed
      ? productBreakdown.reduce((acc, p) => acc + p.asignado, 0)
      : null;
    const totalConsumed = opAllowed
      ? productBreakdown.reduce((acc, p) => acc + p.consumido, 0)
      : null;
    const totalAvailable = opAllowed
      ? productBreakdown.reduce((acc, p) => acc + p.disponible, 0)
      : null;

    const totalSaldoAdeudado = finAllowed
      ? Number(
          snapshot.accountStatuses
            .filter((a) => matchedRucs.has(a.ruc))
            .reduce((acc, a) => acc + a.saldoAdeudado, 0)
            .toFixed(2)
        )
      : null;

    const scopedExactPct =
      effectiveTerritory === 'all' && filters.province === 'all' && filters.canton === 'all'
        ? periodInfo.exactPct
        : totalAssigned && totalConsumed !== null
        ? Number(((totalConsumed / totalAssigned) * 100).toFixed(2))
        : periodInfo.exactPct;

    const payload: CommercialAnalyticsResponse = {
      period: filters.period,
      appliedTerritory: effectiveTerritory,
      accessLevel: ROLES[role].accessLevel,
      contributors: effectiveTerritory === 'all' ? periodInfo.contributors : matchedRucs.size,
      bandStart: periodInfo.bandStart,
      exactPct: opAllowed ? scopedExactPct : null,
      totalAssigned,
      totalConsumed,
      totalAvailable,
      modelCounts: snapshot.cutSummary.modelCounts,
      productBreakdown,
      modalitySplit,
      carteraSplit,
      topDistributors,
      cantonRanking,
      availableDistributors: buildAvailableDistributors(scopedWarehouses, role),
      warehouses: filtered.map((w) => sanitizeWarehouseForRole(w, role)),
      totalSaldoAdeudado,
    };
    return buildResponse(config, payload);
  }

  // 6. Territorial Coverage (territorial-intelligence-service)
  if (method === 'get' && url === 'territorial/coverage') {
    assertModuleAccess(config, effectiveViews, 'm1', role);
    const filtered = filterWarehouses(scopedWarehouses, filters);
    const assigned = filtered.filter((w) => w.geoStatus === 'assigned' && w.province);

    const cantonMap = new Map<
      string,
      { canton: string; province: string; warehouses: number; active: number; blocked: number; assignedQuota: number }
    >();

    for (const w of filtered) {
      const prov = w.province || 'Sin provincia asignada';
      const key = `${w.cantonHint}::${prov}`;
      const curr = cantonMap.get(key) || {
        canton: w.cantonHint,
        province: prov,
        warehouses: 0,
        active: 0,
        blocked: 0,
        assignedQuota: 0,
      };
      curr.warehouses += 1;
      if (w.activa && !w.bloqueada) curr.active += 1;
      if (w.bloqueada) curr.blocked += 1;
      curr.assignedQuota += w.cupos.reduce((s, c) => s + c.asignado, 0);
      cantonMap.set(key, curr);
    }

    const cantonConcentration = Array.from(cantonMap.values())
      .sort((a, b) => b.warehouses - a.warehouses || b.assignedQuota - a.assignedQuota)
      .slice(0, 14);

    const lowCoverageZones = CANTON_CATALOG.filter(
      (entry) => filters.province === 'all' || entry.province === filters.province
    )
      .map((entry) => {
        const matched = assigned.filter(
          (w) =>
            w.province === entry.province &&
            entry.aliases.some(
              (alias) => w.cantonHint === alias || w.cantonHint.startsWith(`${alias} (`)
            )
        );
        const count = matched.length;
        const active = matched.filter((w) => w.activa && !w.bloqueada).length;
        const blocked = matched.filter((w) => w.bloqueada).length;
        const classification: TerritorialCoverageResponse['lowCoverageZones'][number]['classification'] =
          count === 0
            ? 'Sin atención'
            : count <= 2
            ? 'Baja cobertura'
            : count < 10
            ? 'Cobertura media'
            : 'Alta concentración';
        return {
          canton: entry.canton,
          province: entry.province,
          warehouses: count,
          active,
          blocked,
          classification,
        };
      })
      .sort((a, b) => a.warehouses - b.warehouses || a.canton.localeCompare(b.canton, 'es'));

    const heatmapPoints = assigned.map((w) => {
      const totalQuota = w.cupos.reduce((s, c) => s + c.asignado, 0);
      return {
        idBodega: w.idBodega,
        nombre: canViewOperationalDetail(role) ? w.bodega : `Bodega ${w.codigoBodega}`,
        coordinates: [w.longitud!, w.latitud!] as [number, number],
        weight: Math.max(1, Math.round(totalQuota / 500) || 1),
        province: w.province!,
      };
    });

    const territoryCounts = {
      Loja:
        effectiveTerritory === 'Zamora Chinchipe'
          ? 0
          : scopedWarehouses.filter((w) => w.province === 'Loja').length,
      'Zamora Chinchipe':
        effectiveTerritory === 'Loja'
          ? 0
          : scopedWarehouses.filter((w) => w.province === 'Zamora Chinchipe').length,
    };
    const selectedCount =
      filters.province === 'all'
        ? territoryCounts.Loja + territoryCounts['Zamora Chinchipe']
        : territoryCounts[filters.province];

    const payload: TerritorialCoverageResponse = {
      province: filters.province,
      appliedTerritory: effectiveTerritory,
      selectedCount,
      territoryCounts,
      cantonConcentration,
      lowCoverageZones,
      heatmapPoints,
    };
    return buildResponse(config, payload);
  }

  // 7. Data Integration & Quality (loja-gas-api-consumer-service)
  if (method === 'get' && url === 'integration/status') {
    assertModuleAccess(config, effectiveViews, 'm4', role);
    const geoAnomalies = snapshot.warehouses.filter(
      (w) => w.province === null && w.geoStatus !== 'missing'
    );
    const missingLocationWarehouses = snapshot.warehouses.filter((w) => w.geoStatus === 'missing');
    const distQuotaMismatches = snapshot.distributorQuotas.filter((q) => q.hasQuota && !q.concilia);
    const whQuotaMismatches = snapshot.warehouses.flatMap((w) =>
      w.cupos
        .filter((c) => !c.concilia)
        .map((c) => ({
          idBodega: w.idBodega,
          bodega: w.bodega,
          ruc: maskRuc(w.ruc, role),
          codigo: c.codigo,
          producto: c.producto,
          asignado: c.asignado,
          consumido: c.consumido,
          disponible: c.disponible,
        }))
    );
    const archWarnings = snapshot.warehouses.filter((w) => Boolean(w.documentacionARCH.advertencia));

    const payload: IntegrationStatusResponse = {
      cut: snapshot.cutSummary.cut,
      listedUnique: snapshot.cutSummary.listedUnique,
      clients: snapshot.cutSummary.clients,
      failedEnvironments: snapshot.cutSummary.failedEnvironments,
      warehouses: snapshot.cutSummary.warehouses,
      geolocatedWarehouses: snapshot.warehouses.filter((w) => w.tieneUbicacion).length,
      accountCount: snapshot.cutSummary.modelCounts.account,
      accountWarehouseCount: snapshot.cutSummary.modelCounts.accountWarehouse,
      environments: snapshot.environments,
      quality: snapshot.cutSummary.quality,
      errors: snapshot.errors.map((err) => ({
        ...err,
        ruc: maskRuc(err.ruc, role),
      })),
      geoAnomalies: geoAnomalies.map((w) => sanitizeWarehouseForRole(w, role)),
      missingLocationWarehouses: missingLocationWarehouses.map((w) => sanitizeWarehouseForRole(w, role)),
      quotaMismatches: {
        distributors: distQuotaMismatches.map((d) => ({ ...d, ruc: maskRuc(d.ruc, role) })),
        warehouses: whQuotaMismatches,
      },
      archWarnings: archWarnings.map((w) => sanitizeWarehouseForRole(w, role)),
      apiFields: snapshot.apiFields,
    };
    return buildResponse(config, payload);
  }

  // 8. Decision Support (decision-support-service + ai-recommendation-engine)
  if (method === 'get' && url === 'decisions/analysis') {
    assertModuleAccess(config, effectiveViews, 'm5', role);
    const filtered = filterWarehouses(scopedWarehouses, filters);
    const fleetByRuc = new Map<string, number>();
    for (const v of snapshot.vehicles) {
      fleetByRuc.set(v.ruc, (fleetByRuc.get(v.ruc) || 0) + v.capacidadAprobada);
    }

    const cantonGroups = new Map<
      string,
      {
        canton: string;
        province: string;
        warehouses: number;
        assignedQuota: number;
        consumedQuota: number;
        rucs: Set<string>;
        healthyCount: number;
      }
    >();

    for (const w of filtered) {
      if (!w.province) continue;
      const key = `${w.cantonHint}::${w.province}`;
      const curr = cantonGroups.get(key) || {
        canton: w.cantonHint,
        province: w.province,
        warehouses: 0,
        assignedQuota: 0,
        consumedQuota: 0,
        rucs: new Set<string>(),
        healthyCount: 0,
      };
      curr.warehouses += 1;
      curr.assignedQuota += w.cupos.reduce((s, c) => s + c.asignado, 0);
      curr.consumedQuota += w.cupos.reduce((s, c) => s + c.consumido, 0);
      curr.rucs.add(w.ruc);
      if (w.activa && !w.bloqueada && !w.documentacionARCH.advertencia) {
        curr.healthyCount += 1;
      }
      cantonGroups.set(key, curr);
    }

    const cantonMetrics = Array.from(cantonGroups.values())
      .map((g) => {
        let fleetCapacity = 0;
        g.rucs.forEach((ruc) => {
          fleetCapacity += fleetByRuc.get(ruc) || 0;
        });
        const utilizationPct =
          g.assignedQuota > 0 ? Number(((g.consumedQuota / g.assignedQuota) * 100).toFixed(1)) : 0;
        const healthyRatioPct =
          g.warehouses > 0 ? Number(((g.healthyCount / g.warehouses) * 100).toFixed(1)) : 0;
        return {
          canton: g.canton,
          province: g.province,
          warehouses: g.warehouses,
          assignedQuota: g.assignedQuota,
          consumedQuota: g.consumedQuota,
          utilizationPct,
          fleetCapacity,
          healthyRatioPct,
        };
      })
      .sort((a, b) => b.assignedQuota - a.assignedQuota);

    const coverageGaps = cantonMetrics
      .filter((m) => m.warehouses <= 2 || m.utilizationPct >= 60 || m.healthyRatioPct < 80)
      .map((m) => {
        const gapLevel: 'Alta' | 'Media' | 'Baja' =
          m.warehouses <= 1 && m.utilizationPct >= 50
            ? 'Alta'
            : m.healthyRatioPct < 75 || m.warehouses <= 2
            ? 'Media'
            : 'Baja';
        const reasons: string[] = [];
        if (m.warehouses <= 2) reasons.push(`Solo ${m.warehouses} bodega(s)`);
        if (m.utilizationPct >= 60) reasons.push(`alta presión de cupo (${m.utilizationPct}%)`);
        if (m.healthyRatioPct < 80) reasons.push(`salud operativa ${m.healthyRatioPct}%`);
        return {
          canton: m.canton,
          province: m.province,
          warehouses: m.warehouses,
          utilizationPct: m.utilizationPct,
          gapLevel,
          summary: reasons.join(' · ') || 'Seguimiento territorial recomendado',
        };
      })
      .slice(0, 8);

    const payload: DecisionAnalysisResponse = {
      appliedTerritory: effectiveTerritory,
      territoryCounts: {
        Loja:
          effectiveTerritory === 'Zamora Chinchipe'
            ? 0
            : scopedWarehouses.filter((w) => w.province === 'Loja').length,
        'Zamora Chinchipe':
          effectiveTerritory === 'Loja'
            ? 0
            : scopedWarehouses.filter((w) => w.province === 'Zamora Chinchipe').length,
      },
      cantonMetrics,
      coverageGaps,
      recommendations: [
        {
          id: 'rec-geo-1',
          priority: 'Alta',
          title: 'Corregir 10 coordenadas con signo invertido o escala decimal perdida',
          detail:
            'Se detectaron 6 registros con latitud/longitud de signo positivo y 4 coordenadas con escala entera sin punto decimal (ej. Espíndola, Yantzaza, Yacuambi).',
          impact: 'Recupera +10 bodegas en el mapa WebGL regional (+9,6 % de cobertura visual).',
        },
        {
          id: 'rec-geo-2',
          priority: 'Alta',
          title: 'Completar georreferenciación de 20 bodegas sin coordenadas en Odoo',
          detail:
            'Existen 20 bodegas activas/inactivas con campo «Tiene ubicación = No» (incluyendo cantones periféricos como Celica, Chaguarpamba, Olmedo y Saraguro).',
          impact: 'Eleva la trazabilidad espacial del 77,6 % al 100 % del parque operativo.',
        },
        {
          id: 'rec-ops-3',
          priority: 'Media',
          title: 'Gestionar cartera y habilitación de 11 bodegas bloqueadas y 2 alertas ARCH',
          detail:
            'Las bodegas bloqueadas concentran observaciones de pago de cargas de GLP y existen 2 autorizaciones ARCH extintas pendientes de regularización.',
          impact: 'Reduce riesgo normativo y restablece capacidad de despacho en Zamora y Loja.',
        },
        {
          id: 'rec-exp-4',
          priority: 'Estratégica',
          title: 'Evaluar refuerzo de capacidad en cantones de Zamora Chinchipe y sur de Loja',
          detail:
            'Zamora Chinchipe concentra solo 13 bodegas geolocalizadas frente a 91 en Loja; cruzar con población INEC y ventas históricas permitirá validar expansión.',
          impact: 'Orienta nuevas aperturas y redistribución de flota (136 vehículos disponibles).',
        },
      ],
    };
    return buildResponse(config, payload);
  }

  throw {
    response: buildResponse(config, { message: `Endpoint no implementado en mock: ${method} ${url}` }, 404),
  };
};
