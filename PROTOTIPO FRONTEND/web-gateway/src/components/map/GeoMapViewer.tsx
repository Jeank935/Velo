import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { MapboxOverlay } from '@deck.gl/mapbox';
import { GeoJsonLayer, ScatterplotLayer } from '@deck.gl/layers';
import { HeatmapLayer } from '@deck.gl/aggregation-layers';
import { Compass, Minus, Plus, RotateCcw } from 'lucide-react';
import { RegionalSvgMap } from '@/components/map/RegionalSvgMap';
import type { GeoFeatureCollection, ProvinceFilter, Warehouse } from '@/shared/contracts';

interface GeoMapViewerProps {
  geography: GeoFeatureCollection;
  warehouses: Warehouse[];
  selectedProvince: ProvinceFilter;
  territoryCounts: { Loja: number; 'Zamora Chinchipe': number };
  mode?: 'points' | 'heatmap';
  showPolygons?: boolean;
  showPoints?: boolean;
  showBuffers?: boolean;
  onSelectProvince: (province: ProvinceFilter) => void;
  onSelectWarehouse?: (idBodega: string) => void;
  heightClass?: string;
}

const DEFAULT_CENTER: [number, number] = [-79.22, -4.15];
const DEFAULT_ZOOM = 7.7;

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

function DeckMapCanvas({
  geography,
  warehouses,
  selectedProvince,
  territoryCounts,
  mode = 'points',
  showPolygons = true,
  showPoints = true,
  showBuffers = false,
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

  // Filtrar estrictamente bodegas válidas georreferenciadas (nunca coordenadas corruptas en WebGL)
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

  // Inicializar MapLibre + Deck.gl MapboxOverlay
  useEffect(() => {
    if (webglFailed || !containerRef.current) return;

    let disposed = false;
    let map: maplibregl.Map | null = null;
    let overlay: MapboxOverlay | null = null;

    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: getBaseMapStyle(),
        center: DEFAULT_CENTER,
        zoom: DEFAULT_ZOOM,
        attributionControl: false,
      });

      map.on('error', () => {
        // Ignorar errores de red de teselas en modo offline: las capas Deck.gl siguen visibles sobre #EFF4F9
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

  // Actualizar capas Deck.gl cuando cambian datos o filtros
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
          getLineColor: [30, 50, 100, 220],
          getFillColor: (f: unknown) => {
            const name = (f as { properties?: { shapeName?: string } })?.properties?.shapeName;
            if (selectedProvince !== 'all' && name === selectedProvince) {
              return [244, 198, 101, 135];
            }
            return [165, 214, 226, 95];
          },
          updateTriggers: {
            getFillColor: [selectedProvince],
          },
          onClick: (info) => {
            const name = info.object?.properties?.shapeName as ProvinceFilter | undefined;
            if (name) {
              onSelectProvince(selectedProvince === name ? 'all' : name);
            }
          },
          onHover: (info) => {
            if (info.object && !showPoints) {
              const name = info.object.properties?.shapeName as 'Loja' | 'Zamora Chinchipe';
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

    if (mode === 'heatmap' && validWarehouses.length > 0) {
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

    if (showPoints && validWarehouses.length > 0) {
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
            if (d.bloqueada) return [200, 63, 73, 235];
            if (d.tipoDistribuidor === 'cupo') return [244, 167, 19, 235];
            return [0, 157, 192, 235];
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
              setHoverInfo({
                x: info.x,
                y: info.y,
                title: w.bodega,
                subtitle: `${w.cantonHint} · ${w.tipoDistribuidor.toUpperCase()}${w.bloqueada ? ' · BLOQUEADA' : ''}`,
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
    selectedProvince,
    territoryCounts,
    mode,
    showPolygons,
    showPoints,
    showBuffers,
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
          territoryCounts={territoryCounts}
          warehouses={validWarehouses}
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
    map.easeTo({ center: DEFAULT_CENTER, zoom: DEFAULT_ZOOM, duration: 350 });
  };

  return (
    <div className="relative overflow-hidden rounded-[14px] border border-[#DCE5F2] bg-[#EFF4F9]">
      <div ref={containerRef} className={`w-full ${heightClass}`} aria-label="Mapa interactivo WebGL" />

      {/* Norte */}
      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-extrabold tracking-widest text-[#1E3264] shadow-sm">
        <Compass className="h-3.5 w-3.5 text-[#006C82]" aria-hidden="true" />
        <span>N</span>
      </div>

      {/* Controles de zoom */}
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
          aria-label="Restablecer encuadre Loja y Zamora"
          title="Restablecer encuadre"
          className="grid h-10 w-10 place-items-center rounded-[10px] border border-[#DCE5F2] bg-white/95 text-[#1E3264] shadow-sm hover:bg-[#E8F7FB]"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      {/* Tooltip flotante */}
      {hoverInfo && (
        <div
          className="pointer-events-none absolute z-10 max-w-[240px] rounded-[10px] bg-[#10264E] px-3 py-2 text-xs text-white shadow-xl"
          style={{
            left: Math.min(hoverInfo.x + 14, 340),
            top: Math.max(hoverInfo.y - 12, 12),
          }}
        >
          <strong className="block font-bold">{hoverInfo.title}</strong>
          <span className="text-[11px] text-[#CAE1F2]">{hoverInfo.subtitle}</span>
        </div>
      )}

      {/* Leyenda */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE5F2] bg-white px-4 py-2.5 text-xs text-[#53647A]">
        <div className="flex flex-wrap items-center gap-4">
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
          territoryCounts={props.territoryCounts}
          warehouses={props.warehouses}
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
