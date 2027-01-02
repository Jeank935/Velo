import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { get } from './gatewayClient';
import { normalize, gis, territorial, commercial, type Row } from './analytics';
import type {
  RoleId,
  ProvinceFilter,
  FilterState,
  GeoFeatureCollection,
  CompetitorPoint,
} from '@/shared/contracts';
import { useAuthStore } from '@/stores/useAuthStore';
import { useFilterStore } from '@/stores/useFilterStore';
import { useRbacPolicyStore } from '@/stores/useRbacPolicyStore';

export function useResource<T>(path: string, params?: object) {
  const id = useAuthStore((s) => s.session?.userId);
  return useQuery({
    queryKey: [id, path, params],
    enabled: !!id,
    staleTime: 30000,
    queryFn: ({ signal }) => get<T>(path, signal, params),
  });
}

export function useCatalog() {
  return useResource<{
    periodos: string[];
    cantones: { codigo: string; nombre: string; provincia: string }[];
  }>('/catalog/filters');
}

function useFiltersSnapshot(): FilterState {
  const province = useFilterStore((s) => s.province);
  const canton = useFilterStore((s) => s.canton);
  const tipoDistribuidor = useFilterStore((s) => s.tipoDistribuidor);
  const productCode = useFilterStore((s) => s.productCode);
  const distributorRuc = useFilterStore((s) => s.distributorRuc);
  const status = useFilterStore((s) => s.status);
  const period = useFilterStore((s) => s.period);
  const search = useFilterStore((s) => s.search);
  return useMemo(
    () => ({ province, canton, tipoDistribuidor, productCode, distributorRuc, status, period, search }),
    [province, canton, tipoDistribuidor, productCode, distributorRuc, status, period, search],
  );
}

function useRows() {
  const filters = useFiltersSnapshot();
  const role = useAuthStore((s) => s.session?.role ?? 'invitado');
  const area = useRbacPolicyStore((s) => s.territoryByRole[role]);
  const query = useResource<Row[]>('/territorial/warehouses', { periodo: filters.period || undefined });
  return { query, filters, role, area };
}

function useAnalysis<T>(
  compute: (rows: Row[], filters: FilterState, role: RoleId, area: ProvinceFilter) => T,
) {
  const { query, filters, role, area } = useRows();
  const data = useMemo(
    () => query.data && compute(query.data.map(normalize), filters, role, area),
    [query.data, filters, role, area, compute],
  );
  return { ...query, data };
}

export const useGisWarehousesQuery = () => useAnalysis(gis);
export const useCommercialAnalyticsQuery = () => useAnalysis(commercial);
export function useTerritorialCoverageQuery() {
  const { query, filters, role, area } = useRows();
  const catalog = useCatalog();
  const scope = useAuthStore((s) => s.session?.territoryScope)?.split(', ') ?? [];
  const cantons =
    catalog.data?.cantones
      .filter(
        (c) =>
          ['11', '19'].includes(c.provincia) &&
          (scope.includes('Regional') || scope.includes(c.provincia) || scope.includes(c.codigo)),
      )
      .map((c) => ({
        province: c.provincia === '11' ? ('Loja' as const) : ('Zamora Chinchipe' as const),
        canton: c.nombre,
      })) ?? [];
  return {
    isLoading: query.isLoading || catalog.isLoading,
    data: query.data && catalog.data && territorial(query.data.map(normalize), filters, role, area, cantons),
  };
}

export function useWarehouseDetailQuery(id: string | null) {
  const period = useFilterStore((s) => s.period);
  const user = useAuthStore((s) => s.session?.userId);
  const params = { periodo: period || undefined };
  const path = '/territorial/warehouses';
  return useQuery({
    queryKey: [user, path, params],
    enabled: !!id && !!user,
    staleTime: 30000,
    queryFn: ({ signal }) => get<Row[]>(path, signal, params),
    select(rows) {
      const row = rows.find((w) => w.idBodega === id);
      return row && { warehouse: normalize(row) };
    },
  });
}

export function useGeographyQuery() {
  const q = useResource<{
    features: {
      geometry: GeoFeatureCollection['features'][number]['geometry'];
      properties: { nombre: 'Loja' | 'Zamora Chinchipe'; codigo: string };
    }[];
  }>('/geo/layers/provincias');
  const data = useMemo<GeoFeatureCollection | undefined>(
    () =>
      q.data && {
        type: 'FeatureCollection',
        features: q.data.features
          .filter((f) => f.geometry)
          .map((f) => ({
            type: 'Feature',
            geometry: f.geometry,
            properties: {
              shapeName: f.properties.nombre,
              shapeISO: f.properties.codigo,
              shapeID: f.properties.codigo,
              shapeGroup: 'ECU',
              shapeType: 'ADM1',
            },
          })),
      },
    [q.data],
  );
  return { ...q, data };
}

export function useCompetitors() {
  const catalog = useCatalog();
  const q = useResource<{
    features: {
      geometry: { coordinates: [number, number] };
      properties: { id: string; nombre: string; empresa: string; provincia: string; canton: string };
    }[];
  }>('/geo/layers/competencia');
  const data = q.data?.features.flatMap(({ properties: p, geometry: g }): CompetitorPoint[] =>
    ['11', '19'].includes(p.provincia)
      ? [
          {
            id: p.id,
            nombre: p.nombre,
            tipo: p.empresa,
            province: p.provincia === '11' ? 'Loja' : 'Zamora Chinchipe',
            canton:
              catalog.data?.cantones.find((c) => c.codigo === p.canton)?.nombre ?? 'Sin cantón asignado',
            latitud: g.coordinates[1],
            longitud: g.coordinates[0],
            fechaRegistro: '',
            fuente: 'PostGIS',
          },
        ]
      : [],
  );
  return { ...q, data };
}
