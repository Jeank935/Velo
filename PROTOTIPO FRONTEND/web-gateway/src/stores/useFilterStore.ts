import { create } from 'zustand';
import type {
  FilterState,
  ProvinceFilter,
  TipoDistribuidorFilter,
  WarehouseStatusFilter,
} from '@/shared/contracts';

const DEFAULT_FILTERS: FilterState = {
  province: 'all',
  canton: 'all',
  tipoDistribuidor: 'all',
  productCode: 'all',
  distributorRuc: 'all',
  status: 'all',
  period: '2026-12',
  search: '',
};

interface FilterStoreState extends FilterState {
  setProvince: (province: ProvinceFilter) => void;
  setCanton: (canton: string) => void;
  setTipoDistribuidor: (tipo: TipoDistribuidorFilter) => void;
  setProductCode: (productCode: string) => void;
  setDistributorRuc: (distributorRuc: string) => void;
  setStatus: (status: WarehouseStatusFilter) => void;
  setPeriod: (period: string) => void;
  setSearch: (search: string) => void;
  resetFilters: (lockedProvince?: ProvinceFilter) => void;
  syncWithTerritory: (lockedProvince: ProvinceFilter, allowDistributorFilter: boolean) => void;
  getFilterState: () => FilterState;
}

export const useFilterStore = create<FilterStoreState>((set, get) => ({
  ...DEFAULT_FILTERS,

  setProvince: (province) => set({ province, canton: 'all' }),
  setCanton: (canton) => set({ canton }),
  setTipoDistribuidor: (tipoDistribuidor) => set({ tipoDistribuidor }),
  setProductCode: (productCode) => set({ productCode }),
  setDistributorRuc: (distributorRuc) => set({ distributorRuc }),
  setStatus: (status) => set({ status }),
  setPeriod: (period) => set({ period }),
  setSearch: (search) => set({ search }),

  resetFilters: (lockedProvince = 'all') =>
    set({
      ...DEFAULT_FILTERS,
      province: lockedProvince,
    }),

  syncWithTerritory: (lockedProvince, allowDistributorFilter) =>
    set((state) => ({
      province: lockedProvince !== 'all' ? lockedProvince : 'all',
      canton: 'all',
      distributorRuc: allowDistributorFilter ? state.distributorRuc : 'all',
    })),

  getFilterState: () => {
    const s = get();
    return {
      province: s.province,
      canton: s.canton,
      tipoDistribuidor: s.tipoDistribuidor,
      productCode: s.productCode,
      distributorRuc: s.distributorRuc,
      status: s.status,
      period: s.period,
      search: s.search,
    };
  },
}));
