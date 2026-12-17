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
  OdooSnapshot,
  OverviewResponse,
  RoleId,
  TerritorialCoverageResponse,
  UserSession,
  Warehouse,
  WarehouseDetailResponse,
} from '@/shared/contracts';
import { ROLES } from '@/shared/rbac/roles';
import { canViewFinancials, canViewOperationalDetail, maskCedula, maskRuc } from '@/shared/lopdp/privacy';
import { createSimulatedJwt } from '@/shared/rbac/jwt';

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

export const mockGatewayAdapter: AxiosAdapter = async (config) => {
  const url = (config.url || '').replace(/^\/+/, '');
  const method = (config.method || 'get').toLowerCase();
  const role = getRoleFromHeaders(config);
  const params = parseQueryParams(config);
  const filters = extractFilters(params);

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
    const { cutSummary, warehouses } = snapshot;
    const activeWarehouses = warehouses.filter((w) => w.activa && !w.bloqueada).length;
    const blockedWarehouses = warehouses.filter((w) => w.bloqueada).length;
    const archWarnings = warehouses.filter((w) => Boolean(w.documentacionARCH.advertencia)).length;

    const provinceBreakdown = (['Loja', 'Zamora Chinchipe'] as const).map((prov) => {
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

    const periodInfo = cutSummary.periods['2026-12'];
    const payload: OverviewResponse = {
      cut: cutSummary.cut,
      mode: canViewOperationalDetail(role) ? 'API Gateway simulado (datos Odoo)' : 'Corte agregado (Invitado)',
      listedUnique: cutSummary.listedUnique,
      listed: cutSummary.listed,
      clients: cutSummary.clients,
      warehouses: cutSummary.warehouses,
      territory: cutSummary.territory,
      quotaBandStart: periodInfo.bandStart,
      quotaExactPct: canViewOperationalDetail(role) ? periodInfo.exactPct : null,
      activeWarehouses,
      blockedWarehouses,
      archWarnings,
      provinceBreakdown,
    };
    return buildResponse(config, payload);
  }

  // 3. GIS Warehouses & Geography
  if (method === 'get' && url === 'gis/geography') {
    return buildResponse(config, geography);
  }

  if (method === 'get' && url === 'gis/warehouses') {
    const filtered = filterWarehouses(snapshot.warehouses, filters);
    const filteredForTerritory = filterWarehouses(snapshot.warehouses, {
      ...filters,
      province: 'all',
      canton: 'all',
    });
    const availableCantons = Array.from(
      new Set(
        snapshot.warehouses
          .filter((w) => filters.province === 'all' || w.province === filters.province)
          .map((w) => w.cantonHint)
      )
    ).sort((a, b) => a.localeCompare(b, 'es'));

    const productMap = new Map<string, string>();
    for (const w of snapshot.warehouses) {
      for (const c of w.cupos) {
        productMap.set(c.codigo, c.producto);
      }
    }
    const availableProducts = Array.from(productMap.entries()).map(([codigo, producto]) => ({
      codigo,
      producto,
    }));

    const payload: GisWarehousesResponse = {
      totalMatching: filtered.length,
      assignedCount: filtered.filter((w) => w.geoStatus === 'assigned').length,
      unassignedCount: filtered.filter((w) => w.province === null && w.geoStatus !== 'missing').length,
      missingCount: filtered.filter((w) => w.geoStatus === 'missing').length,
      territoryCounts: {
        Loja: filteredForTerritory.filter((w) => w.province === 'Loja').length,
        'Zamora Chinchipe': filteredForTerritory.filter((w) => w.province === 'Zamora Chinchipe').length,
      },
      exceptions: snapshot.cutSummary.territoryExceptions,
      warehouses: filtered.map((w) => sanitizeWarehouseForRole(w, role)),
      availableCantons,
      availableProducts,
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
    const periodInfo = snapshot.cutSummary.periods[filters.period] || snapshot.cutSummary.periods['2026-12'];
    const filtered = filterWarehouses(snapshot.warehouses, filters);
    const opAllowed = canViewOperationalDetail(role);
    const finAllowed = canViewFinancials(role);

    const productAgg = new Map<
      string,
      { codigo: string; producto: string; bodegas: number; asignado: number; consumido: number; disponible: number }
    >();
    for (const w of filtered) {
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
      }
    }
    const productBreakdown = Array.from(productAgg.values())
      .map((p) => ({
        ...p,
        pctConsumo: p.asignado > 0 ? Number(((p.consumido / p.asignado) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.asignado - a.asignado);

    const modalitySplit = [
      { name: 'Meta', value: filtered.filter((w) => w.tipoDistribuidor === 'meta').length },
      { name: 'Cupo', value: filtered.filter((w) => w.tipoDistribuidor === 'cupo').length },
    ];

    const okDistributors = snapshot.distributors.filter((d) => d.http === 200);
    const carteraSplit = [
      { name: 'Al Día', value: okDistributors.filter((d) => d.estadoCartera === 'Al Dia').length },
      { name: 'Bloqueado', value: okDistributors.filter((d) => d.estadoCartera === 'Bloqueado').length },
    ];

    const matchedRucs = new Set(filtered.map((w) => w.ruc));
    const carteraMap = new Map(okDistributors.map((d) => [d.ruc, d.estadoCartera]));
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

    const payload: CommercialAnalyticsResponse = {
      period: filters.period,
      accessLevel: ROLES[role].accessLevel,
      contributors: periodInfo.contributors,
      bandStart: periodInfo.bandStart,
      exactPct: opAllowed ? periodInfo.exactPct : null,
      totalAssigned,
      totalConsumed,
      totalAvailable,
      modelCounts: snapshot.cutSummary.modelCounts,
      productBreakdown,
      modalitySplit,
      carteraSplit,
      topDistributors,
      warehouses: filtered.map((w) => sanitizeWarehouseForRole(w, role)),
      totalSaldoAdeudado,
    };
    return buildResponse(config, payload);
  }

  // 6. Territorial Coverage (territorial-intelligence-service)
  if (method === 'get' && url === 'territorial/coverage') {
    const filtered = filterWarehouses(snapshot.warehouses, filters);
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
      Loja: snapshot.warehouses.filter((w) => w.province === 'Loja').length,
      'Zamora Chinchipe': snapshot.warehouses.filter((w) => w.province === 'Zamora Chinchipe').length,
    };
    const selectedCount =
      filters.province === 'all'
        ? territoryCounts.Loja + territoryCounts['Zamora Chinchipe']
        : territoryCounts[filters.province];

    const payload: TerritorialCoverageResponse = {
      province: filters.province,
      selectedCount,
      territoryCounts,
      cantonConcentration,
      heatmapPoints,
    };
    return buildResponse(config, payload);
  }

  // 7. Data Integration & Quality (loja-gas-api-consumer-service)
  if (method === 'get' && url === 'integration/status') {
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
      errors: snapshot.errors,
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
    const filtered = filterWarehouses(snapshot.warehouses, filters);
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

    const payload: DecisionAnalysisResponse = {
      territoryCounts: snapshot.cutSummary.territory,
      cantonMetrics,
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
