import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { gatewayClient } from '@/services/api/gatewayClient';
import type {
  CommercialAnalyticsResponse,
  DecisionAnalysisResponse,
  FilterState,
  GeoFeatureCollection,
  GisWarehousesResponse,
  IntegrationStatusResponse,
  OverviewResponse,
  TerritorialCoverageResponse,
  WarehouseDetailResponse,
} from '@/shared/contracts';
import { useAuthStore } from '@/stores/useAuthStore';
import { useFilterStore } from '@/stores/useFilterStore';

function useCurrentRoleKey() {
  return useAuthStore((s) => s.session?.role ?? 'invitado');
}

function useFiltersSnapshot(): FilterState {
  const province = useFilterStore((s) => s.province);
  const canton = useFilterStore((s) => s.canton);
  const tipoDistribuidor = useFilterStore((s) => s.tipoDistribuidor);
  const productCode = useFilterStore((s) => s.productCode);
  const status = useFilterStore((s) => s.status);
  const period = useFilterStore((s) => s.period);
  const search = useFilterStore((s) => s.search);
  return { province, canton, tipoDistribuidor, productCode, status, period, search };
}

export function useOverviewQuery() {
  const role = useCurrentRoleKey();
  return useQuery({
    queryKey: ['overview', role],
    queryFn: async ({ signal }) => {
      const { data } = await gatewayClient.get<OverviewResponse>('/commercial/overview', { signal });
      return data;
    },
    staleTime: 60_000,
  });
}

export function useGeographyQuery() {
  return useQuery({
    queryKey: ['gis-geography'],
    queryFn: async ({ signal }) => {
      const { data } = await gatewayClient.get<GeoFeatureCollection>('/gis/geography', { signal });
      return data;
    },
    staleTime: Infinity,
  });
}

export function useGisWarehousesQuery() {
  const role = useCurrentRoleKey();
  const filters = useFiltersSnapshot();
  return useQuery({
    queryKey: ['gis-warehouses', role, filters],
    queryFn: async ({ signal }) => {
      const { data } = await gatewayClient.get<GisWarehousesResponse>('/gis/warehouses', {
        params: filters,
        signal,
      });
      return data;
    },
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export function useWarehouseDetailQuery(idBodega: string | null) {
  const role = useCurrentRoleKey();
  return useQuery({
    queryKey: ['warehouse-detail', role, idBodega],
    enabled: Boolean(idBodega),
    queryFn: async ({ signal }) => {
      const { data } = await gatewayClient.get<WarehouseDetailResponse>(`/gis/warehouses/${idBodega}`, {
        signal,
      });
      return data;
    },
    staleTime: 60_000,
  });
}

export function useCommercialAnalyticsQuery() {
  const role = useCurrentRoleKey();
  const filters = useFiltersSnapshot();
  return useQuery({
    queryKey: ['commercial-analytics', role, filters],
    queryFn: async ({ signal }) => {
      const { data } = await gatewayClient.get<CommercialAnalyticsResponse>('/commercial/analytics', {
        params: filters,
        signal,
      });
      return data;
    },
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export function useTerritorialCoverageQuery() {
  const role = useCurrentRoleKey();
  const filters = useFiltersSnapshot();
  return useQuery({
    queryKey: ['territorial-coverage', role, filters],
    queryFn: async ({ signal }) => {
      const { data } = await gatewayClient.get<TerritorialCoverageResponse>('/territorial/coverage', {
        params: filters,
        signal,
      });
      return data;
    },
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export function useIntegrationStatusQuery() {
  const role = useCurrentRoleKey();
  return useQuery({
    queryKey: ['integration-status', role],
    queryFn: async ({ signal }) => {
      const { data } = await gatewayClient.get<IntegrationStatusResponse>('/integration/status', {
        signal,
      });
      return data;
    },
    staleTime: 60_000,
  });
}

export function useDecisionAnalysisQuery() {
  const role = useCurrentRoleKey();
  const filters = useFiltersSnapshot();
  return useQuery({
    queryKey: ['decision-analysis', role, filters],
    queryFn: async ({ signal }) => {
      const { data } = await gatewayClient.get<DecisionAnalysisResponse>('/decisions/analysis', {
        params: filters,
        signal,
      });
      return data;
    },
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}
