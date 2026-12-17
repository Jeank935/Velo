import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { ProvinceFilter, TipoDistribuidorFilter, WarehouseStatusFilter } from '@/shared/contracts';
import { useFilterStore } from '@/stores/useFilterStore';

interface DynamicFilterBarProps {
  availableCantons?: string[];
  availableProducts?: Array<{ codigo: string; producto: string }>;
  showExtendedFilters?: boolean;
  totalMatching?: number;
}

export function DynamicFilterBar({
  availableCantons = [],
  availableProducts = [],
  showExtendedFilters = true,
  totalMatching,
}: DynamicFilterBarProps) {
  const province = useFilterStore((s) => s.province);
  const canton = useFilterStore((s) => s.canton);
  const tipoDistribuidor = useFilterStore((s) => s.tipoDistribuidor);
  const productCode = useFilterStore((s) => s.productCode);
  const status = useFilterStore((s) => s.status);
  const period = useFilterStore((s) => s.period);
  const search = useFilterStore((s) => s.search);

  const setProvince = useFilterStore((s) => s.setProvince);
  const setCanton = useFilterStore((s) => s.setCanton);
  const setTipoDistribuidor = useFilterStore((s) => s.setTipoDistribuidor);
  const setProductCode = useFilterStore((s) => s.setProductCode);
  const setStatus = useFilterStore((s) => s.setStatus);
  const setPeriod = useFilterStore((s) => s.setPeriod);
  const setSearch = useFilterStore((s) => s.setSearch);
  const resetFilters = useFilterStore((s) => s.resetFilters);

  const chips: Array<{ key: string; label: string; onClear: () => void }> = [];
  if (province !== 'all') {
    chips.push({ key: 'prov', label: `Provincia: ${province}`, onClear: () => setProvince('all') });
  }
  if (canton !== 'all') {
    chips.push({ key: 'canton', label: `Localidad: ${canton}`, onClear: () => setCanton('all') });
  }
  if (tipoDistribuidor !== 'all') {
    chips.push({
      key: 'tipo',
      label: `Modalidad: ${tipoDistribuidor}`,
      onClear: () => setTipoDistribuidor('all'),
    });
  }
  if (productCode !== 'all') {
    chips.push({
      key: 'prod',
      label: `Producto: ${productCode}`,
      onClear: () => setProductCode('all'),
    });
  }
  if (status !== 'all') {
    chips.push({ key: 'status', label: `Estado: ${status}`, onClear: () => setStatus('all') });
  }
  if (search.trim()) {
    chips.push({ key: 'search', label: `Búsqueda: "${search.trim()}"`, onClear: () => setSearch('') });
  }

  return (
    <section className="lojagas-card px-4 py-4" aria-label="Filtros dinámicos territoriales">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.15fr_1fr_1fr_1fr_auto] lg:items-end">
        <label className="grid min-w-0 gap-1">
          <span className="text-xs font-bold text-[#1E3264]">Provincia (contexto compartido)</span>
          <select
            id="filter-province"
            value={province}
            onChange={(e) => setProvince(e.target.value as ProvinceFilter)}
            className="min-h-[44px] w-full min-w-0 rounded-[9px] border border-[#67768A] bg-white px-3 text-sm text-[#19263E]"
          >
            <option value="all">Ambas provincias (Loja + Zamora)</option>
            <option value="Loja">Loja</option>
            <option value="Zamora Chinchipe">Zamora Chinchipe</option>
          </select>
        </label>

        {showExtendedFilters ? (
          <>
            <label className="grid min-w-0 gap-1">
              <span className="text-xs font-bold text-[#1E3264]">Cantón / localidad</span>
              <select
                id="filter-canton"
                value={canton}
                onChange={(e) => setCanton(e.target.value)}
                className="min-h-[44px] w-full min-w-0 rounded-[9px] border border-[#67768A] bg-white px-3 text-sm text-[#19263E]"
              >
                <option value="all">Todas las localidades</option>
                {availableCantons.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid min-w-0 gap-1">
              <span className="text-xs font-bold text-[#1E3264]">Modalidad distribuidor</span>
              <select
                id="filter-tipo"
                value={tipoDistribuidor}
                onChange={(e) => setTipoDistribuidor(e.target.value as TipoDistribuidorFilter)}
                className="min-h-[44px] w-full min-w-0 rounded-[9px] border border-[#67768A] bg-white px-3 text-sm text-[#19263E]"
              >
                <option value="all">Todas (cupo y meta)</option>
                <option value="cupo">Cupo regulado</option>
                <option value="meta">Meta comercial</option>
              </select>
            </label>

            <label className="grid min-w-0 gap-1">
              <span className="text-xs font-bold text-[#1E3264]">Producto GLP</span>
              <select
                id="filter-product"
                value={productCode}
                onChange={(e) => setProductCode(e.target.value)}
                className="min-h-[44px] w-full min-w-0 rounded-[9px] border border-[#67768A] bg-white px-3 text-sm text-[#19263E]"
              >
                <option value="all">Todos los productos</option>
                {availableProducts.map((p) => (
                  <option key={p.codigo} value={p.codigo}>
                    {p.codigo} — {p.producto}
                  </option>
                ))}
              </select>
            </label>
          </>
        ) : (
          <div className="sm:col-span-2 lg:col-span-3">
            <p className="m-0 text-xs text-[#53647A]">
              La selección de provincia se conserva al navegar entre vistas territoriales, geoespaciales y de decisión.
            </p>
          </div>
        )}

        <div className="flex items-center gap-2">
          <Button
            onClick={resetFilters}
            disabled={chips.length === 0}
            title="Restablecer filtros"
            className="w-full lg:w-auto"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Limpiar</span>
          </Button>
        </div>
      </div>

      {showExtendedFilters && (
        <details className="mt-3 border-t border-[#DCE5F2] pt-2.5">
          <summary className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 text-xs font-bold text-[#1E3264]">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#006C82]" aria-hidden="true" />
            <span>Más filtros (estado, período y búsqueda)</span>
          </summary>

          <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="grid min-w-0 gap-1">
              <span className="text-xs font-bold text-[#53647A]">Estado operativo</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as WarehouseStatusFilter)}
                className="min-h-[44px] w-full rounded-[9px] border border-[#67768A] bg-white px-3 text-sm text-[#19263E]"
              >
                <option value="all">Todos los estados</option>
                <option value="active">Activas sin bloqueo</option>
                <option value="blocked">Bloqueadas</option>
                <option value="inactive">Inactivas</option>
                <option value="arch_warning">Con alerta ARCH</option>
              </select>
            </label>

            <label className="grid min-w-0 gap-1">
              <span className="text-xs font-bold text-[#53647A]">Período de corte</span>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="min-h-[44px] w-full rounded-[9px] border border-[#67768A] bg-white px-3 text-sm text-[#19263E]"
              >
                <option value="2026-12">2026-12 (Corte Odoo actual)</option>
              </select>
            </label>

            <label className="grid min-w-0 gap-1">
              <span className="text-xs font-bold text-[#53647A]">Buscar bodega, razón social o ARCH</span>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#53647A]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Ej. Catamayo, 11GLP, Macará..."
                  className="min-h-[44px] w-full rounded-[9px] border border-[#67768A] bg-white pl-9 pr-3 text-sm text-[#19263E]"
                />
              </div>
            </label>
          </div>
        </details>
      )}

      {(chips.length > 0 || totalMatching !== undefined) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EEF2F7] pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {chips.map((c) => (
              <span
                key={c.key}
                className="inline-flex items-center gap-1 rounded-full border border-[#D4EBF2] bg-[#E9F5F9] px-2.5 py-1 text-xs font-semibold text-[#166C80]"
              >
                <span>{c.label}</span>
                <button
                  type="button"
                  onClick={c.onClear}
                  aria-label={`Quitar filtro ${c.label}`}
                  className="grid h-6 w-6 place-items-center rounded-full hover:bg-[#D4EBF2]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
          {totalMatching !== undefined && (
            <span className="text-xs font-semibold text-[#53647A]">
              {totalMatching} bodegas coinciden con el filtro
            </span>
          )}
        </div>
      )}
    </section>
  );
}
