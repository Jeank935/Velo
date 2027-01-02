import type {
  CommercialAnalyticsResponse,
  FilterState,
  GisWarehousesResponse,
  ProvinceFilter,
  RoleId,
  TerritorialCoverageResponse,
  Warehouse,
} from '@/shared/contracts';
import { ROLES } from '@/shared/rbac/roles';
import { maskRuc, canViewOperationalDetail } from '@/shared/lopdp/privacy';

export type Row = Warehouse & { estadoCartera: string | null };
export function normalize(w: Row): Row {
  const located = w.latitud != null && w.longitud != null;
  return {
    ...w,
    ambiente: 'PostGIS',
    direccion: w.direccion ?? '',
    codigoBodega: w.codigoBodega ?? '',
    tipoDistribuidor: w.tipoDistribuidor ?? '',
    cantonHint: w.cantonHint || 'Sin cantón asignado',
    ruc: w.ruc || w.idCliente,
    idDistribuidor: w.idCliente,
    motivoBloqueo: '',
    tieneUbicacion: located,
    geoStatus: !located ? 'missing' : w.province ? 'assigned' : 'outside_polygon',
    geoReason: !located ? 'Sin coordenadas' : w.province ? 'PostGIS' : 'Fuera de la región',
    documentacionARCH: { codigo: '', advertencia: '', fechaAutorizacion: '', fechaExtincion: '' },
  };
}

function filterWarehouses(warehouses: Row[], filters: FilterState): Row[] {
  return warehouses
    .filter((w) => {
      if (filters.province !== 'all' && w.province !== filters.province) return false;
      if (filters.canton !== 'all' && w.cantonHint !== filters.canton) return false;
      if (filters.tipoDistribuidor !== 'all' && w.tipoDistribuidor !== filters.tipoDistribuidor) return false;
      if (filters.distributorRuc !== 'all' && w.idCliente !== filters.distributorRuc) return false;
      if (filters.productCode !== 'all') {
        const hasProduct = w.cupos.some((c) => c.codigo === filters.productCode);
        if (!hasProduct) return false;
      }
      if (filters.status === 'active' && (!w.activa || w.bloqueada)) return false;
      if (filters.status === 'blocked' && !w.bloqueada) return false;
      if (filters.status === 'inactive' && w.activa) return false;
      if (filters.status === 'arch_warning' && !w.documentacionARCH.advertencia) return false;
      if (filters.search) {
        const haystack =
          `${w.razonSocial} ${w.bodega} ${w.direccion} ${w.codigoBodega} ${w.documentacionARCH.codigo} ${w.cantonHint}`.toLowerCase();
        if (!haystack.includes(filters.search.toLowerCase())) return false;
      }
      return true;
    })
    .map((w) =>
      filters.productCode === 'all'
        ? w
        : { ...w, cupos: w.cupos.filter((c) => c.codigo === filters.productCode) },
    );
}

function buildAvailableDistributors(warehouses: Warehouse[], role: RoleId) {
  if (!canViewOperationalDetail(role)) return [];
  const map = new Map<string, { ruc: string; maskedRuc: string; razonSocial: string }>();
  for (const w of warehouses) {
    if (!map.has(w.idCliente)) {
      map.set(w.idCliente, {
        ruc: w.idCliente,
        maskedRuc: maskRuc(w.ruc, role),
        razonSocial: w.razonSocial,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.razonSocial.localeCompare(b.razonSocial, 'es'));
}

export function gis(
  scopedWarehouses: Row[],
  filters: FilterState,
  role: RoleId,
  effectiveTerritory: ProvinceFilter,
) {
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
        .map((w) => w.cantonHint),
    ),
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
    missingCount: effectiveTerritory === 'all' ? filtered.filter((w) => w.geoStatus === 'missing').length : 0,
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
    exceptions: {
      missing: filtered.filter((w) => w.geoStatus === 'missing').length,
      unassigned: filtered.filter((w) => w.geoStatus === 'outside_polygon').length,
    },
    warehouses: filtered,
    availableCantons,
    availableProducts,
    availableDistributors: buildAvailableDistributors(scopedWarehouses, role),
  };
  return payload;
}

export function commercial(
  scopedWarehouses: Row[],
  filters: FilterState,
  role: RoleId,
  effectiveTerritory: ProvinceFilter,
) {
  const filtered = filterWarehouses(scopedWarehouses, filters);

  const productAgg = new Map<
    string,
    {
      codigo: string;
      producto: string;
      bodegas: number;
      asignado: number;
      consumido: number;
      disponible: number;
    }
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

  const distributors = new Map<string, CommercialAnalyticsResponse['topDistributors'][number]>();
  for (const w of filtered) {
    const entry = distributors.get(w.idCliente) ?? {
      ruc: maskRuc(w.ruc, role),
      razonSocial: w.razonSocial,
      asignado: 0,
      consumido: 0,
      disponible: 0,
      pctConsumo: 0,
      estadoCartera: w.estadoCartera || 'Sin registro',
    };
    for (const c of w.cupos) {
      entry.asignado += c.asignado;
      entry.consumido += c.consumido;
      entry.disponible += c.disponible;
    }
    entry.pctConsumo = entry.asignado ? (100 * entry.consumido) / entry.asignado : 0;
    distributors.set(w.idCliente, entry);
  }
  const ranking = [...distributors.values()].sort((a, b) => b.asignado - a.asignado);
  const states = new Map<string, number>();
  for (const d of ranking) states.set(d.estadoCartera, (states.get(d.estadoCartera) ?? 0) + 1);
  const totalAssigned = productBreakdown.reduce((sum, p) => sum + p.asignado, 0);
  const totalConsumed = productBreakdown.reduce((sum, p) => sum + p.consumido, 0);
  const exactPct = totalAssigned ? (totalConsumed * 100) / totalAssigned : null;
  return {
    period: filters.period,
    appliedTerritory: effectiveTerritory,
    accessLevel: ROLES[role].accessLevel,
    contributors: distributors.size,
    bandStart: Math.floor((exactPct ?? 0) / 10) * 10,
    exactPct,
    totalAssigned,
    totalConsumed,
    totalAvailable: productBreakdown.reduce((sum, p) => sum + p.disponible, 0),
    modelCounts: {
      product: productBreakdown.length,
      warehouseQuota: filtered.reduce((n, w) => n + w.cupos.length, 0),
    },
    productBreakdown,
    modalitySplit,
    carteraSplit: Array.from(states, ([name, value]) => ({ name, value })),
    topDistributors: ranking.slice(0, 10),
    cantonRanking,
    availableDistributors: buildAvailableDistributors(scopedWarehouses, role),
    warehouses: filtered,
    totalSaldoAdeudado: null,
  } satisfies CommercialAnalyticsResponse;
}

export function territorial(
  scopedWarehouses: Row[],
  filters: FilterState,
  role: RoleId,
  effectiveTerritory: ProvinceFilter,
  cantons: { province: 'Loja' | 'Zamora Chinchipe'; canton: string }[],
) {
  const filtered = filterWarehouses(scopedWarehouses, filters);
  const assigned = filtered.filter((w) => w.geoStatus === 'assigned' && w.province);

  const cantonMap = new Map<
    string,
    {
      canton: string;
      province: string;
      warehouses: number;
      active: number;
      blocked: number;
      assignedQuota: number;
    }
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

  const lowCoverageZones = cantons
    .filter(
      (entry) =>
        (filters.province === 'all' || entry.province === filters.province) &&
        (filters.canton === 'all' || entry.canton === filters.canton),
    )
    .map((entry) => {
      const matched = assigned.filter((w) => w.province === entry.province && w.cantonHint === entry.canton);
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
  return payload;
}
