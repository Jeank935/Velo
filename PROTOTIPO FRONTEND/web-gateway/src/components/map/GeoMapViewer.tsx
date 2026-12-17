import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { MapboxOverlay } from '@deck.gl/mapbox';
import { GeoJsonLayer, ScatterplotLayer } from '@deck.gl/layers';
import { HeatmapLayer } from '@deck.gl/aggregation-layers';
import { Compass, Minus, Plus, RotateCcw } from 'lucide-react';
import { RegionalSvgMap } from '@/components/map/RegionalSvgMap';
import type {
  CompetitorPoint,
  GeoFeatureCollection,
  ProvinceFilter,
  Warehouse,
} from '@/shared/contracts';

export type MapColorBy = 'modality' | 'utilization' | 'status';

interface GeoMapViewerProps {
  geography: GeoFeatureCollection;
  warehouses: Warehouse[];
  selectedProvince: ProvinceFilter;
  lockedProvince?: ProvinceFilter;
  territoryCounts: { Loja: number; 'Zamora Chinchipe': number };
  mode?: 'points' | 'heatmap';
  showPolygons?: boolean;
  showPoints?: boolean;
  showBuffers?: boolean;
  showHeatmap?: boolean;
  showClusters?: boolean;
  colorBy?: MapColorBy;
  competitors?: CompetitorPoint[];
  onSelectProvince: (province: ProvinceFilter) => void;
  onSelectWarehouse?: (idBodega: string) => void;
  heightClass?: string;
}

interface CantonCluster {
  canton: string;
  province: string;
  coordinates: [number, number];
  count: number;
  totalQuota: number;
}

const DEFAULT_CENTER: [number, number] = [-79.22, -4.15];
const DEFAULT_ZOOM = 7.7;

function getInitialViewport(lockedProvince: ProvinceFilter): { center: [number, number]; zoom: number } {
  if (lockedProvince === 'Loja') return { center: [-79.45, -4.05], zoom: 8.2 };
  if (lockedProvince === 'Zamora Chinchipe') return { center: [-78.85, -4.08], zoom: 8.2 };
  return { center: DEFAULT_CENTER, zoom: DEFAULT_ZOOM };
}

function checkWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

class MapErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function getBaseMapStyle(): maplibregl.StyleSpecification {
  const mapboxToken = import.meta.env.VITE_MAPBOX_TOKEN;
  if (mapboxToken) {
    return {
      version: 8,
      sources: {
        'mapbox-light': {
          type: 'raster',
          tiles: [
            `https://api.mapbox.com/styles/v1/mapbox/light-v11/tiles/256/{z}/{x}/{y}@2x?access_token=${mapboxToken}`,
          ],
          tileSize: 256,
          attribution: '© Mapbox © OpenStreetMap',
        },
      },
      layers: [
        {
          id: 'background',
          type: 'background',
          paint: { 'background-color': '#EFF4F9' },
        },
        {
          id: 'mapbox-tiles',
          type: 'raster',
          source: 'mapbox-light',
          paint: { 'raster-opacity': 0.9 },
        },
      ],
    };
  }
  return {
    version: 8,
    sources: {
      'carto-positron': {
        type: 'raster',
        tiles: [
          'https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
          'https://b.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
        ],
        tileSize: 256,
        attribution: '© OpenStreetMap contributors © CARTO',
      },
    },
    layers: [
      {
        id: 'background',
        type: 'background',
        paint: { 'background-color': '#EFF4F9' },
      },
      {
        id: 'carto-tiles',
        type: 'raster',
        source: 'carto-positron',
        paint: { 'raster-opacity': 0.85 },
      },
    ],
  };
}

function getUtilizationPct(w: Warehouse): number | null {
  const assigned = w.cupos.reduce((s, c) => s + c.asignado, 0);
  if (assigned <= 0) return null;
  const consumed = w.cupos.reduce((s, c) => s + c.consumido, 0);
  return (consumed / assigned) * 100;
}

function DeckMapCanvas({
  geography,
  warehouses,
  selectedProvince,
  lockedProvince = 'all',
  territoryCounts,
  mode = 'points',
  showPolygons = true,
  showPoints = true,
  showBuffers = false,
  showHeatmap = false,
  showClusters = false,
  colorBy = 'modality',
  competitors = [],
  onSelectProvince,
  onSelectWarehouse,
  heightClass = 'h-[480px]',
}: GeoMapViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const [webglFailed, setWebglFailed] = useState(() => !checkWebGLAvailable());
  const [hoverInfo, setHoverInfo] = useState<{
    x: number;
    y: number;
    title: string;
    subtitle: string;
  } | null>(null);

  const validWarehouses = useMemo(
    () =>
      warehouses.filter(
        (w) =>
          w.geoStatus === 'assigned' &&
          w.latitud !== null &&
          w.longitud !== null &&
          Math.abs(w.latitud) <= 85 &&
          Math.abs(w.longitud) <= 180
      ),
    [warehouses]
  );

  const clusters = useMemo<CantonCluster[]>(() => {
    if (!showClusters) return [];
    const grouped = new Map<
      string,
      { canton: string; province: string; sumLon: number; sumLat: number; count: number; totalQuota: number }
    >();
    for (const w of validWarehouses) {
      const prov = w.province || 'Regional';
      const key = `${w.cantonHint}::${prov}`;
      const curr = grouped.get(key) || {
        canton: w.cantonHint,
        province: prov,
        sumLon: 0,
        sumLat: 0,
        count: 0,
        totalQuota: 0,
      };
      curr.sumLon += w.longitud!;
      curr.sumLat += w.latitud!;
      curr.count += 1;
      curr.totalQuota += w.cupos.reduce((s, c) => s + c.asignado, 0);
      grouped.set(key, curr);
    }
    return Array.from(grouped.values()).map((g) => ({
      canton: g.canton,
      province: g.province,
      coordinates: [g.sumLon / g.count, g.sumLat / g.count],
      count: g.count,
      totalQuota: g.totalQuota,
    }));
  }, [validWarehouses, showClusters]);

  useEffect(() => {
    if (webglFailed || !containerRef.current) return;

    let disposed = false;
    let map: maplibregl.Map | null = null;
    let overlay: MapboxOverlay | null = null;
    const viewport = getInitialViewport(lockedProvince);

    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: getBaseMapStyle(),
        center: viewport.center,
        zoom: viewport.zoom,
        attributionControl: false,
      });

      map.on('error', () => {
        // Ignorar errores de red de teselas en modo offline
      });

      overlay = new MapboxOverlay({
        interleaved: false,
        layers: [],
      });

      map.addControl(overlay as unknown as maplibregl.IControl);
      mapRef.current = map;
      overlayRef.current = overlay;
    } catch {
      if (!disposed) setWebglFailed(true);
    }

    return () => {
      disposed = true;
      if (map) {
        try {
          if (overlay) map.removeControl(overlay as unknown as maplibregl.IControl);
        } catch {
          // ignore
        }
        try {
          map.remove();
        } catch {
          // ignore
        }
      }
      mapRef.current = null;
      overlayRef.current = null;
    };
  }, [webglFailed]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || webglFailed) return;
    const viewport = getInitialViewport(lockedProvince);
    map.easeTo({ center: viewport.center, zoom: viewport.zoom, duration: 350 });
  }, [lockedProvince, webglFailed]);

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay || webglFailed) return;

    const layers: Array<GeoJsonLayer | ScatterplotLayer | HeatmapLayer> = [];

    if (showPolygons) {
      layers.push(
        new GeoJsonLayer({
          id: 'lojagas-provinces',
          data: geography as unknown as GeoJSON.FeatureCollection,
          pickable: true,
          stroked: true,
          filled: true,
          lineWidthMinPixels: 2,
          getLineColor: (f: unknown) => {
            const name = (f as { properties?: { shapeName?: string } })?.properties?.shapeName;
            if (lockedProvince !== 'all' && name !== lockedProvince) {
              return [148, 163, 184, 120];
            }
            return [30, 50, 100, 220];
          },
          getFillColor: (f: unknown) => {
            const name = (f as { properties?: { shapeName?: string } })?.properties?.shapeName;
            if (lockedProvince !== 'all' && name !== lockedProvince) {
              return [203, 213, 225, 45];
            }
            if (selectedProvince !== 'all' && name === selectedProvince) {
              return [244, 198, 101, 135];
            }
            return [165, 214, 226, 95];
          },
          updateTriggers: {
            getFillColor: [selectedProvince, lockedProvince],
            getLineColor: [lockedProvince],
          },
          onClick: (info) => {
            if (lockedProvince !== 'all') return;
            const name = info.object?.properties?.shapeName as ProvinceFilter | undefined;
            if (name) {
              onSelectProvince(selectedProvince === name ? 'all' : name);
            }
          },
          onHover: (info) => {
            if (info.object && !showPoints && !showClusters) {
              const name = info.object.properties?.shapeName as 'Loja' | 'Zamora Chinchipe';
              if (lockedProvince !== 'all' && name !== lockedProvince) {
                setHoverInfo({
                  x: info.x,
                  y: info.y,
                  title: name,
                  subtitle: 'Fuera de tu alcance territorial RBAC',
                });
                return;
              }
              setHoverInfo({
                x: info.x,
                y: info.y,
                title: name,
                subtitle: `${territoryCounts[name]} bodegas geolocalizadas`,
              });
            } else if (!info.object) {
              setHoverInfo(null);
            }
          },
        })
      );
    }

    if ((mode === 'heatmap' || showHeatmap) && validWarehouses.length > 0) {
      layers.push(
        new HeatmapLayer<Warehouse>({
          id: 'lojagas-heatmap',
          data: validWarehouses,
          getPosition: (d) => [d.longitud!, d.latitud!],
          getWeight: (d) => {
            const totalQuota = d.cupos.reduce((acc, c) => acc + c.asignado, 0);
            return Math.max(1, totalQuota / 400);
          },
          radiusPixels: 46,
          intensity: 1.35,
          threshold: 0.08,
        })
      );
    }

    if (showBuffers && validWarehouses.length > 0) {
      layers.push(
        new ScatterplotLayer<Warehouse>({
          id: 'lojagas-buffers',
          data: validWarehouses,
          pickable: false,
          stroked: true,
          filled: true,
          radiusUnits: 'meters',
          getPosition: (d) => [d.longitud!, d.latitud!],
          getRadius: 7500,
          getFillColor: [0, 157, 192, 26],
          getLineColor: [0, 157, 192, 110],
          lineWidthMinPixels: 1,
        })
      );
    }

    if (showClusters && clusters.length > 0) {
      layers.push(
        new ScatterplotLayer<CantonCluster>({
          id: 'lojagas-clusters',
          data: clusters,
          pickable: true,
          stroked: true,
          filled: true,
          radiusUnits: 'pixels',
          radiusMinPixels: 10,
          radiusMaxPixels: 28,
          getPosition: (d) => d.coordinates,
          getRadius: (d) => 9 + Math.min(18, d.count * 1.4),
          getFillColor: [30, 50, 100, 185],
          getLineColor: [117, 230, 239, 240],
          lineWidthMinPixels: 2,
          onHover: (info) => {
            if (info.object) {
              const c = info.object as CantonCluster;
              setHoverInfo({
                x: info.x,
                y: info.y,
                title: `Cluster: ${c.canton} (${c.count} bod.)`,
                subtitle: `${c.province} · Cupo acumulado: ${c.totalQuota.toLocaleString('es-EC')} cil.`,
              });
            } else {
              setHoverInfo(null);
            }
          },
        })
      );
    }

    if (showPoints && validWarehouses.length > 0 && !showClusters) {
      layers.push(
        new ScatterplotLayer<Warehouse>({
          id: 'lojagas-warehouses',
          data: validWarehouses,
          pickable: true,
          stroked: true,
          filled: true,
          radiusUnits: 'pixels',
          radiusMinPixels: 6,
          radiusMaxPixels: 14,
          getPosition: (d) => [d.longitud!, d.latitud!],
          getRadius: (d) => (d.tipoDistribuidor === 'cupo' ? 8 : 6.5),
          getFillColor: (d) => {
            if (colorBy === 'utilization') {
              const pct = getUtilizationPct(d);
              if (pct === null) return [148, 163, 184, 225];
              if (pct >= 75) return [22, 131, 93, 235];
              if (pct >= 40) return [244, 167, 19, 235];
              return [0, 157, 192, 235];
            }
            if (colorBy === 'status') {
              if (d.bloqueada) return [200, 63, 73, 235];
              if (d.documentacionARCH.advertencia) return [244, 167, 19, 235];
              if (!d.activa) return [148, 163, 184, 225];
              return [22, 131, 93, 235];
            }
            if (d.bloqueada) return [200, 63, 73, 235];
            if (d.tipoDistribuidor === 'cupo') return [244, 167, 19, 235];
            return [0, 157, 192, 235];
          },
          updateTriggers: {
            getFillColor: [colorBy],
          },
          getLineColor: [255, 255, 255, 245],
          lineWidthMinPixels: 2,
          onClick: (info) => {
            if (info.object) {
              onSelectWarehouse?.(info.object.idBodega);
            }
          },
          onHover: (info) => {
            if (info.object) {
              const w = info.object as Warehouse;
              const pct = getUtilizationPct(w);
              const pctTxt = pct !== null ? ` · Uso ${pct.toFixed(1)}%` : '';
              setHoverInfo({
                x: info.x,
                y: info.y,
                title: w.bodega,
                subtitle: `${w.cantonHint} · ${w.tipoDistribuidor.toUpperCase()}${pctTxt}${
                  w.bloqueada ? ' · BLOQUEADA' : ''
                }`,
              });
            } else {
              setHoverInfo(null);
            }
          },
        })
      );
    }

    if (competitors.length > 0) {
      layers.push(
        new ScatterplotLayer<CompetitorPoint>({
          id: 'lojagas-competitors',
          data: competitors,
          pickable: true,
          stroked: true,
          filled: true,
          radiusUnits: 'pixels',
          radiusMinPixels: 7,
          radiusMaxPixels: 12,
          getPosition: (d) => [d.longitud, d.latitud],
          getRadius: 8,
          getFillColor: [131, 89, 193, 235],
          getLineColor: [255, 255, 255, 245],
          lineWidthMinPixels: 2,
          onHover: (info) => {
            if (info.object) {
              const c = info.object as CompetitorPoint;
              setHoverInfo({
                x: info.x,
                y: info.y,
                title: c.nombre,
                subtitle: `Competidor (${c.tipo}) · ${c.canton} · ${c.fuente}`,
              });
            } else {
              setHoverInfo(null);
            }
          },
        })
      );
    }

    overlay.setProps({ layers });
  }, [
    geography,
    validWarehouses,
    clusters,
    selectedProvince,
    lockedProvince,
    territoryCounts,
    mode,
    showPolygons,
    showPoints,
    showBuffers,
    showHeatmap,
    showClusters,
    colorBy,
    competitors,
    webglFailed,
    onSelectProvince,
    onSelectWarehouse,
  ]);

  if (webglFailed) {
    return (
      <div>
        <div className="mb-2 rounded-lg border border-[#F3E2B9] bg-[#FFF9EA] px-3 py-2 text-xs text-[#73500D]">
          Modo SVG accesible activo (WebGL no disponible en este entorno).
        </div>
        <RegionalSvgMap
          geography={geography}
          selectedProvince={selectedProvince}
          lockedProvince={lockedProvince}
          territoryCounts={territoryCounts}
          warehouses={validWarehouses}
          competitors={competitors}
          showPoints={showPoints}
          onSelectProvince={onSelectProvince}
          onSelectWarehouse={onSelectWarehouse}
        />
      </div>
    );
  }

  const handleZoom = (delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ zoom: map.getZoom() + delta, duration: 220 });
  };

  const handleResetView = () => {
    const map = mapRef.current;
    if (!map) return;
    const viewport = getInitialViewport(lockedProvince);
    map.easeTo({ center: viewport.center, zoom: viewport.zoom, duration: 350 });
  };

  return (
    <div className="relative overflow-hidden rounded-[14px] border border-[#DCE5F2] bg-[#EFF4F9]">
      <div ref={containerRef} className={`w-full ${heightClass}`} aria-label="Mapa interactivo WebGL" />

      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-extrabold tracking-widest text-[#1E3264] shadow-sm">
        <Compass className="h-3.5 w-3.5 text-[#006C82]" aria-hidden="true" />
        <span>N</span>
      </div>

      <div className="absolute right-3 top-3 grid gap-1.5">
        <button
          type="button"
          onClick={() => handleZoom(0.75)}
          aria-label="Acercar mapa"
          className="grid h-10 w-10 place-items-center rounded-[10px] border border-[#DCE5F2] bg-white/95 text-[#1E3264] shadow-sm hover:bg-[#E8F7FB]"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(-0.75)}
          aria-label="Alejar mapa"
          className="grid h-10 w-10 place-items-center rounded-[10px] border border-[#DCE5F2] bg-white/95 text-[#1E3264] shadow-sm hover:bg-[#E8F7FB]"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleResetView}
          aria-label="Restablecer encuadre territorial"
          title="Restablecer encuadre"
          className="grid h-10 w-10 place-items-center rounded-[10px] border border-[#DCE5F2] bg-white/95 text-[#1E3264] shadow-sm hover:bg-[#E8F7FB]"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      {hoverInfo && (
        <div
          className="pointer-events-none absolute z-10 max-w-[260px] rounded-[10px] bg-[#10264E] px-3 py-2 text-xs text-white shadow-xl"
          style={{
            left: Math.min(hoverInfo.x + 14, 340),
            top: Math.max(hoverInfo.y - 12, 12),
          }}
        >
          <strong className="block font-bold">{hoverInfo.title}</strong>
          <span className="text-[11px] text-[#CAE1F2]">{hoverInfo.subtitle}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE5F2] bg-white px-4 py-2.5 text-xs text-[#53647A]">
        <div className="flex flex-wrap items-center gap-4">
          {showClusters ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-full bg-[#1E3264] ring-2 ring-[#75E6EF]" aria-hidden="true" />
              <span>Clusters cantonales ({clusters.length})</span>
            </span>
          ) : colorBy === 'utilization' ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#16835D]" aria-hidden="true" />
                <span>Uso ≥ 75 %</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#F4A713]" aria-hidden="true" />
                <span>Uso 40–74 %</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#009DC0]" aria-hidden="true" />
                <span>Uso &lt; 40 %</span>
              </span>
            </>
          ) : colorBy === 'status' ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#16835D]" aria-hidden="true" />
                <span>Activa</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#F4A713]" aria-hidden="true" />
                <span>Alerta ARCH</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#C83F49]" aria-hidden="true" />
                <span>Bloqueada</span>
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#009DC0]" aria-hidden="true" />
                <span>Meta ({validWarehouses.filter((w) => w.tipoDistribuidor === 'meta' && !w.bloqueada).length})</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rotate-45 rounded-[2px] bg-[#F4A713]" aria-hidden="true" />
                <span>Cupo ({validWarehouses.filter((w) => w.tipoDistribuidor === 'cupo' && !w.bloqueada).length})</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#C83F49]" aria-hidden="true" />
                <span>Bloqueada ({validWarehouses.filter((w) => w.bloqueada).length})</span>
              </span>
            </>
          )}
          {competitors.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#8359C1]" aria-hidden="true" />
              <span>Competencia ref. ({competitors.length})</span>
            </span>
          )}
        </div>
        <span>Deck.gl WebGL + GeoJSON ADM1 · {validWarehouses.length} puntos válidos</span>
      </div>
    </div>
  );
}

export function GeoMapViewer(props: GeoMapViewerProps) {
  return (
    <MapErrorBoundary
      fallback={
        <RegionalSvgMap
          geography={props.geography}
          selectedProvince={props.selectedProvince}
          lockedProvince={props.lockedProvince}
          territoryCounts={props.territoryCounts}
          warehouses={props.warehouses}
          competitors={props.competitors}
          showPoints={props.showPoints}
          onSelectProvince={props.onSelectProvince}
          onSelectWarehouse={props.onSelectWarehouse}
        />
      }
    >
      <DeckMapCanvas {...props} />
    </MapErrorBoundary>
  );
}
