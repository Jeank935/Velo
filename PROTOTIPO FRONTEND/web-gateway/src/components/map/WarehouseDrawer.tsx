import { useEffect } from 'react';
import { AlertTriangle, MapPin, ShieldAlert, Truck, User, X } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useWarehouseDetailQuery } from '@/services/api/endpoints';
import { maskAccountForRole } from '@/shared/lopdp/privacy';
import { formatNumber } from '@/shared/utils/format';
import { useAuthStore } from '@/stores/useAuthStore';
import { useUiStore } from '@/stores/useUiStore';

export function WarehouseDrawer() {
  const selectedWarehouseId = useUiStore((s) => s.selectedWarehouseId);
  const closeWarehouseDrawer = useUiStore((s) => s.closeWarehouseDrawer);
  const role = useAuthStore((s) => s.session?.role ?? 'invitado');

  const { data, isLoading } = useWarehouseDetailQuery(selectedWarehouseId);

  useEffect(() => {
    if (!selectedWarehouseId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeWarehouseDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedWarehouseId, closeWarehouseDrawer]);

  if (!selectedWarehouseId) return null;

  const w = data?.warehouse;

  return (
    <>
      <div
        className="fixed inset-0 z-[70] bg-[#0B1A34]/35"
        onClick={closeWarehouseDrawer}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Ficha de bodega y distribuidor"
        className="fixed inset-y-0 right-0 z-[71] w-full max-w-[460px] overflow-y-auto bg-white shadow-[-22px_0_80px_rgba(9,28,61,0.22)]"
      >
        <div className="relative bg-gradient-to-br from-[#193562] to-[#0D7291] p-6 text-white">
          <button
            type="button"
            onClick={closeWarehouseDrawer}
            aria-label="Cerrar ficha de bodega"
            className="absolute right-3.5 top-3.5 grid h-10 w-10 place-items-center rounded-[10px] border border-white/50 bg-[#1E3264] text-white hover:bg-[#10234B]"
          >
            <X className="h-4 w-4" />
          </button>
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A4E5EF]">
            Detalle de bodega · Odoo ERP
          </span>
          <h2 className="mt-2 pr-10 text-xl font-extrabold leading-tight">
            {isLoading ? 'Cargando ficha...' : w?.bodega || 'Bodega'}
          </h2>
          {w && (
            <p className="mt-1 text-xs text-[#CDE2F1]">
              {w.razonSocial} · Código {w.codigoBodega || w.idBodega}
            </p>
          )}
        </div>

        <div className="grid gap-5 p-5 text-xs">
          {isLoading || !w ? (
            <div className="animate-pulse space-y-3">
              <div className="h-16 rounded-xl bg-[#F0F4F8]" />
              <div className="h-32 rounded-xl bg-[#F0F4F8]" />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <Badge variant={w.activa ? 'live' : 'gray'}>
                  {w.activa ? 'Bodega activa' : 'Inactiva'}
                </Badge>
                <Badge variant={w.tipoDistribuidor === 'cupo' ? 'demo' : 'info'}>
                  Modalidad: {w.tipoDistribuidor.toUpperCase()}
                </Badge>
                {w.bloqueada && <Badge variant="danger">Bloqueada</Badge>}
              </div>

              {w.bloqueada && w.motivoBloqueo && (
                <div className="flex items-start gap-2 rounded-xl border border-[#F3C5C9] bg-[#FDEEEF] p-3 text-[#9E2B37]">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <strong className="block">Motivo de bloqueo</strong>
                    <span>{w.motivoBloqueo}</span>
                  </div>
                </div>
              )}

              {w.documentacionARCH.advertencia && (
                <div className="flex items-start gap-2 rounded-xl border border-[#F6E1AC] bg-[#FFF8E6] p-3 text-[#73500D]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <strong className="block">Advertencia ARCH</strong>
                    <span>{w.documentacionARCH.advertencia}</span>
                  </div>
                </div>
              )}

              <div className="divide-y divide-[#E9EFF5] rounded-xl border border-[#DCE5F2] px-3.5">
                <div className="flex justify-between gap-3 py-2.5">
                  <span className="text-[#53647A]">RUC / ID</span>
                  <b className="text-right text-[#1E3264]">{w.ruc}</b>
                </div>
                <div className="flex justify-between gap-3 py-2.5">
                  <span className="text-[#53647A]">Territorio</span>
                  <b className="text-right text-[#1E3264]">
                    {w.province || 'Sin provincia asignada'} · {w.cantonHint}
                  </b>
                </div>
                <div className="flex justify-between gap-3 py-2.5">
                  <span className="text-[#53647A]">Dirección</span>
                  <b className="max-w-[260px] text-right text-[#1E3264]">{w.direccion || '—'}</b>
                </div>
                <div className="flex justify-between gap-3 py-2.5">
                  <span className="text-[#53647A]">Geolocalización</span>
                  <b className="inline-flex items-center gap-1 text-right text-[#1E3264]">
                    <MapPin className="h-3.5 w-3.5 text-[#006C82]" />
                    {w.geoStatus === 'assigned'
                      ? `${w.latitud?.toFixed(5)}, ${w.longitud?.toFixed(5)}`
                      : w.geoReason}
                  </b>
                </div>
                <div className="flex justify-between gap-3 py-2.5">
                  <span className="text-[#53647A]">Autorización ARCH</span>
                  <b className="text-right text-[#1E3264]">
                    {w.documentacionARCH.codigo || 'Sin código'}{' '}
                    {w.documentacionARCH.fechaAutorizacion && `(${w.documentacionARCH.fechaAutorizacion})`}
                  </b>
                </div>
              </div>

              {/* Cupos por producto */}
              <div>
                <h3 className="mb-2 text-sm font-extrabold text-[#1E3264]">
                  Cupos por producto ({w.cupos.length})
                </h3>
                {w.cupos.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#DCE5F2] p-3 text-[#53647A]">
                    Sin líneas de cupo registradas para esta bodega.
                  </p>
                ) : (
                  <div className="grid gap-2">
                    {w.cupos.map((c) => {
                      const pct =
                        c.asignado > 0 ? Math.min(100, Math.round((c.consumido / c.asignado) * 100)) : 0;
                      return (
                        <div
                          key={`${c.idProducto}-${c.codigo}`}
                          className="rounded-xl border border-[#DCE5F2] bg-[#F8FBFD] p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-[#1E3264]">{c.producto}</strong>
                            <Badge variant={c.concilia ? 'info' : 'danger'}>
                              {c.concilia ? `${pct} %` : 'Descuadre'}
                            </Badge>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#E4EDF4]">
                            <div
                              className="h-full rounded-full bg-[#009DC0]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="mt-1.5 flex justify-between text-[11px] text-[#53647A] tabular-nums">
                            <span>Asignado: {formatNumber(c.asignado)}</span>
                            <span>Consumido: {formatNumber(c.consumido)}</span>
                            <span>Disponible: {formatNumber(c.disponible)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Flota y conductores */}
              {data?.vehicles && data.vehicles.length > 0 && (
                <div>
                  <h3 className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-[#1E3264]">
                    <Truck className="h-4 w-4 text-[#006C82]" />
                    Vehículos asociados ({data.vehicles.length})
                  </h3>
                  <div className="grid gap-1.5">
                    {data.vehicles.slice(0, 6).map((v) => (
                      <div
                        key={v.idVehiculo}
                        className="flex items-center justify-between rounded-lg border border-[#E6EEF5] px-3 py-2"
                      >
                        <div>
                          <strong className="text-[#1E3264]">{v.placa}</strong>
                          <span className="block text-[11px] text-[#53647A]">{v.conductor || 'Sin conductor'}</span>
                        </div>
                        <span className="font-bold text-[#006C82] tabular-nums">
                          Cap. {formatNumber(v.capacidadAprobada)} cil.
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {data?.drivers && data.drivers.length > 0 && (
                <div>
                  <h3 className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-[#1E3264]">
                    <User className="h-4 w-4 text-[#006C82]" />
                    Conductores autorizados ({data.drivers.length})
                  </h3>
                  <div className="grid gap-1.5">
                    {data.drivers.slice(0, 5).map((d) => (
                      <div
                        key={d.idConductor}
                        className="flex items-center justify-between rounded-lg border border-[#E6EEF5] px-3 py-2"
                      >
                        <span className="font-semibold text-[#1E3264]">{d.nombre}</span>
                        <span className="text-[11px] text-[#53647A] tabular-nums">CI: {d.cedula}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Estado de cuenta (solo roles financieros) */}
              <div className="rounded-xl border border-[#DCE5F2] bg-[#F5F9FC] p-3.5">
                <div className="flex items-center justify-between">
                  <strong className="text-[#1E3264]">Estado de cuenta (cartera)</strong>
                  <span className="text-[11px] text-[#53647A]">
                    {data?.distributor?.estadoCartera || 'Control LOPDP'}
                  </span>
                </div>
                <div className="mt-2 flex justify-between text-xs">
                  <span className="text-[#53647A]">Saldo adeudado distribuidor:</span>
                  <strong className="text-[#1E3264] tabular-nums">
                    {maskAccountForRole(data?.accountStatus?.saldoAdeudado, role)}
                  </strong>
                </div>
              </div>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
