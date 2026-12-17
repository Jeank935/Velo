import type {
  CompetitorPoint,
  GeoFeatureCollection,
  ProvinceFilter,
  Warehouse,
} from '@/shared/contracts';
import { formatNumber } from '@/shared/utils/format';

interface RegionalSvgMapProps {
  geography: GeoFeatureCollection;
  selectedProvince: ProvinceFilter;
  lockedProvince?: ProvinceFilter;
  territoryCounts: { Loja: number; 'Zamora Chinchipe': number };
  warehouses?: Warehouse[];
  competitors?: CompetitorPoint[];
  showPoints?: boolean;
  onSelectProvince: (province: ProvinceFilter) => void;
  onSelectWarehouse?: (idBodega: string) => void;
}

function mapProject(lon: number, lat: number): [number, number] {
  const scale = 253;
  return [300 + (lon + 79.423) * scale, 230 - (lat + 4.174) * scale];
}

function mapPath(geometry: GeoFeatureCollection['features'][number]['geometry']): string {
  const rings: number[][][] =
    geometry.type === 'Polygon'
      ? (geometry.coordinates as number[][][])
      : (geometry.coordinates as unknown as number[][][][]).flat();
  return rings
    .map(
      (ring) =>
        ring
          .map(([lon, lat], index) => {
            const [x, y] = mapProject(lon, lat).map((v) => v.toFixed(1));
            return `${index === 0 ? 'M' : 'L'}${x},${y}`;
          })
          .join(' ') + ' Z'
    )
    .join(' ');
}

export function RegionalSvgMap({
  geography,
  selectedProvince,
  lockedProvince = 'all',
  territoryCounts,
  warehouses = [],
  competitors = [],
  showPoints = true,
  onSelectProvince,
  onSelectWarehouse,
}: RegionalSvgMapProps) {
  const validPoints = showPoints
    ? warehouses.filter(
        (w) => w.geoStatus === 'assigned' && w.latitud !== null && w.longitud !== null
      )
    : [];

  return (
    <div className="rounded-[14px] border border-[#DCE5F2] bg-[#EFF4F9] p-1.5">
      <svg
        className="lojagas-svg-map block h-auto max-h-[460px] w-full"
        viewBox="0 0 600 460"
        role="group"
        aria-labelledby="svg-map-title"
      >
        <title id="svg-map-title">Mapa provincial de Loja y Zamora Chinchipe</title>
        {geography.features.map((feature, idx) => {
          const name = feature.properties.shapeName;
          const count = territoryCounts[name];
          const isLockedOut = lockedProvince !== 'all' && lockedProvince !== name;
          const isPressed = selectedProvince === name;
          const label = isLockedOut
            ? `${name}, acceso restringido por rol`
            : `${name}, bodegas: ${formatNumber(count)}`;
          return (
            <path
              key={name}
              id={`svg-map-prov-${idx}`}
              d={mapPath(feature.geometry)}
              fillRule="evenodd"
              role="button"
              tabIndex={isLockedOut ? -1 : 0}
              aria-disabled={isLockedOut || undefined}
              aria-pressed={isPressed}
              aria-label={label}
              style={isLockedOut ? { opacity: 0.25, cursor: 'not-allowed' } : undefined}
              onClick={() => {
                if (isLockedOut || lockedProvince !== 'all') return;
                onSelectProvince(isPressed ? 'all' : name);
              }}
              onKeyDown={(e) => {
                if (isLockedOut || lockedProvince !== 'all') return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectProvince(isPressed ? 'all' : name);
                }
              }}
            >
              <title>{label}</title>
            </path>
          );
        })}

        {validPoints.map((w) => {
          const [cx, cy] = mapProject(w.longitud!, w.latitud!);
          const fill = w.bloqueada
            ? '#C83F49'
            : w.tipoDistribuidor === 'cupo'
            ? '#F4A713'
            : '#009DC0';
          return (
            <circle
              key={w.idBodega}
              cx={cx}
              cy={cy}
              r={4.2}
              fill={fill}
              stroke="#FFFFFF"
              strokeWidth={1.3}
              className="cursor-pointer"
              onClick={() => onSelectWarehouse?.(w.idBodega)}
            >
              <title>{`${w.bodega} (${w.cantonHint})`}</title>
            </circle>
          );
        })}

        {competitors.map((comp) => {
          const [cx, cy] = mapProject(comp.longitud, comp.latitud);
          return (
            <rect
              key={comp.id}
              x={cx - 4}
              y={cy - 4}
              width={8}
              height={8}
              rx={2}
              fill="#8359C1"
              stroke="#FFFFFF"
              strokeWidth={1.3}
            >
              <title>{`${comp.nombre} (${comp.canton} · Referencia)`}</title>
            </rect>
          );
        })}

        <text x="190" y="203" className="province-label" aria-hidden="true">
          Loja
        </text>
        <text x="424" y="245" className="province-label" aria-hidden="true">
          Zamora
        </text>
        <text x="424" y="269" className="province-label" aria-hidden="true">
          Chinchipe
        </text>
      </svg>
    </div>
  );
}
