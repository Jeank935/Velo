import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { validar } from '../dist/validacion/validar.js';
import { CargaService } from '../dist/carga/carga.service.js';

// Importación explícita y única para una base local vacía, sin contactar con Odoo.
const url = new URL(process.env.DATABASE_URL);
if (
  !['localhost', '127.0.0.1'].includes(url.hostname) ||
  url.search ||
  process.env.NODE_ENV !== 'development'
) {
  throw new Error('Se requiere una base local de desarrollo');
}
const db = new pg.Client({ connectionString: url.href });
await db.connect();
const carga = new CargaService({ get: () => url.href });
try {
  const result = await db.query(
    'SELECT 1 FROM operacion.sincronizacion UNION ALL SELECT 1 FROM comercial.distribuidor LIMIT 1',
  );
  if (result.rowCount) throw new Error('La carga inicial solo admite una base vacía');
  const path = new URL('../../../PROTOTIPO FRONTEND/web-gateway/src/data/odooSnapshot.json', import.meta.url);
  const { distributors, warehouses, cutSummary } = JSON.parse(await readFile(path, 'utf8'));
  const respuestas = distributors
    .filter((d) => d.idCliente)
    .map((cliente) => ({
      ok: true,
      ruc: cliente.ruc,
      razonSocial: cliente.razonSocial,
      datos: {
        cliente,
        periodo: cliente.periodo,
        bodegas: warehouses
          .filter((w) => w.idCliente === cliente.idCliente)
          .map((w) => ({
            ...w,
            nombre: w.bodega,
            codigo: w.codigoBodega,
            ubicacion: w,
          })),
      },
    }));
  const lote = validar(
    { respuestas, duplicados: [], listados: respuestas.length, fechaCorte: cutSummary.cut },
    null,
  );
  if (!lote.periodo || !lote.cupos.length || lote.bodegas.length !== warehouses.length)
    throw new Error('Corte incompleto');
  const id = await carga.iniciar('manual');
  const cambios = await carga.cargar(lote, id);
  await carga.finalizar(id, 'completada', {
    ...cambios,
    ...lote.resumen,
    mensaje: 'Importación local del corte Odoo ' + cutSummary.cut,
  });
  console.log({ ...cambios, bodegas: lote.bodegas.length, cupos: lote.cupos.length });
} finally {
  await carga.onModuleDestroy();
  await db.end();
}
