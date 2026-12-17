import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const XLSX = require('xlsx');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const protoRoot = path.resolve(projectRoot, '..');
const repoRoot = path.resolve(protoRoot, '..');

const HTML_V7_PATH = path.join(protoRoot, 'LOJAGAS_Prototipo_v7.0_Loja_Zamora.html');
const HTML_LOGIN_PATH = path.join(repoRoot, 'prototipo', 'Inicio_Sesion_LOJAGAS_Propuesta.html');
const XLSX_PATH = path.join(protoRoot, 'lojagas_datos_20261214_1810.xlsx');
const CSV_PATH = path.join(protoRoot, 'lojagas_bodegas_20261214_1810.csv');

const OUT_DATA_DIR = path.join(projectRoot, 'src', 'data');
const OUT_ASSETS_DIR = path.join(projectRoot, 'src', 'assets');

fs.mkdirSync(OUT_DATA_DIR, { recursive: true });
fs.mkdirSync(OUT_ASSETS_DIR, { recursive: true });

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`Assertion failed for ${label}: expected ${expected}, got ${actual}`);
  }
}

function pointInRing(pt, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > pt[1] !== yj > pt[1] &&
      pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function classifyProvince(lon, lat, geo) {
  for (const feature of geo.features) {
    const geom = feature.geometry;
    const rings = geom.type === 'Polygon' ? geom.coordinates : geom.coordinates.flat();
    if (rings.some((ring) => pointInRing([lon, lat], ring))) {
      return feature.properties.shapeName;
    }
  }
  return null;
}

function normalizeCanton(address) {
  const clean = String(address || '').trim();
  if (!clean) return 'Sin dirección';
  const upper = clean
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  const knownCantons = [
    ['ZAMORA', 'Zamora'],
    ['YANTZAZA', 'Yantzaza'],
    ['YANZATZA', 'Yantzaza'],
    ['YACUAMBI', 'Yacuambi'],
    ['ZUMBI', 'Centinela del Cóndor (Zumbi)'],
    ['CHINCHIPE', 'Chinchipe'],
    ['ZUMBA', 'Chinchipe (Zumba)'],
    ['PALANDA', 'Palanda'],
    ['PAQUISHA', 'Paquisha'],
    ['PANGUI', 'El Pangui'],
    ['NANGARITZA', 'Nangaritza'],
    ['GUALAQUIZA', 'Gualaquiza'],
    ['CATAMAYO', 'Catamayo'],
    ['SARAGURO', 'Saraguro'],
    ['MACARA', 'Macará'],
    ['CARIAMANGA', 'Calvas (Cariamanga)'],
    ['GONZANAMA', 'Gonzanamá'],
    ['CATACOCHA', 'Paltas (Catacocha)'],
    ['PALTAS', 'Paltas'],
    ['CELICA', 'Celica'],
    ['ZAPOTILLO', 'Zapotillo'],
    ['ESPINDOLA', 'Espíndola'],
    ['OLMEDO', 'Olmedo'],
    ['CHAGUARPAMBA', 'Chaguarpamba'],
    ['QUILANGA', 'Quilanga'],
    ['SOZORANGA', 'Sozoranga'],
    ['PUYANGO', 'Puyango'],
    ['ALAMOR', 'Puyango (Alamor)'],
    ['MALACATOS', 'Loja (Malacatos)'],
    ['VILCABAMBA', 'Loja (Vilcabamba)'],
    ['YANGANA', 'Loja (Yangana)'],
    ['SAN LUCAS', 'Loja (San Lucas)'],
    ['EL CISNE', 'Loja (El Cisne)'],
    ['TAQUIL', 'Loja (Taquil)'],
    ['GUALEL', 'Loja (Gualel)'],
    ['QUINARA', 'Loja (Quinara)'],
    ['LOJA', 'Loja'],
  ];

  const parts = upper.split(',').map((p) => p.trim()).filter(Boolean);
  const lastPart = parts[parts.length - 1] || upper;

  for (const [needle, label] of knownCantons) {
    if (lastPart.includes(needle)) return label;
  }
  for (const [needle, label] of knownCantons) {
    if (upper.includes(needle)) return label;
  }
  return parts[parts.length - 1]
    ? parts[parts.length - 1].slice(0, 28)
    : 'Otra localidad';
}

function parseBool(val) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  const s = String(val ?? '').trim().toLowerCase();
  return s === '1' || s === 'true' || s === 'si' || s === 'sí';
}

function parseNum(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function parseJsonSafe(raw, fallback = []) {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

// 1. Extract GeoJSON & SVG logos from HTML files
console.log('Reading HTML reference files...');
const htmlV7 = fs.readFileSync(HTML_V7_PATH, 'utf8');
const geoMatch = htmlV7.match(/const GEOGRAPHY = (\{.*?\});/);
if (!geoMatch) throw new Error('Could not find GEOGRAPHY constant in LOJAGAS_Prototipo_v7.0_Loja_Zamora.html');
const geography = JSON.parse(geoMatch[1]);
fs.writeFileSync(path.join(OUT_DATA_DIR, 'geography.json'), JSON.stringify(geography, null, 2));

const cutMatch = htmlV7.match(/const CUT = (\{.*?\});/);
if (!cutMatch) throw new Error('Could not find CUT constant in LOJAGAS_Prototipo_v7.0_Loja_Zamora.html');
const v7CutReference = JSON.parse(cutMatch[1]);

const logoWhiteMatch = htmlV7.match(/src="data:image\/svg\+xml;base64,([^"]+)"/);
if (!logoWhiteMatch) throw new Error('Could not find white logo SVG in v7 HTML');
const logoWhiteSvg = Buffer.from(logoWhiteMatch[1], 'base64').toString('utf8');
fs.writeFileSync(path.join(OUT_ASSETS_DIR, 'lojagas-logo-white.svg'), logoWhiteSvg);

let logoColorSvg = logoWhiteSvg.replace(/fill="white"/g, 'fill="#1E3264"');
if (fs.existsSync(HTML_LOGIN_PATH)) {
  const htmlLogin = fs.readFileSync(HTML_LOGIN_PATH, 'utf8');
  const matches = [...htmlLogin.matchAll(/src="data:image\/svg\+xml;base64,([^"]+)"/g)];
  if (matches.length >= 2) {
    logoColorSvg = Buffer.from(matches[1][1], 'base64').toString('utf8');
  } else if (matches.length === 1) {
    logoColorSvg = Buffer.from(matches[0][1], 'base64').toString('utf8');
  }
}
fs.writeFileSync(path.join(OUT_ASSETS_DIR, 'lojagas-logo-color.svg'), logoColorSvg);

// 2. Parse Excel workbook (all 10 sheets)
console.log('Reading Odoo Excel workbook...');
const workbook = XLSX.readFile(XLSX_PATH);
const toRows = (sheetName) => {
  const ws = workbook.Sheets[sheetName];
  if (!ws) throw new Error(`Missing sheet: ${sheetName}`);
  return XLSX.utils.sheet_to_json(ws, { defval: '' });
};

const resumenRows = toRows('Resumen');
const distRows = toRows('Distribuidores');
const bodegaRows = toRows('Bodegas');
const errorRows = toRows('Errores');
const camposApiRows = toRows('Campos API');
const vehiculoRows = toRows('Extra_vehiculos');
const conductorRows = toRows('Extra_conductores');
const cupoRows = toRows('Extra_cupo');
const periodoRows = toRows('Extra_periodo');
const estadoCuentaRows = toRows('Extra_estadoCuenta');

// Cross-check CSV exists and has same warehouse count
const csvRaw = fs.readFileSync(CSV_PATH, 'utf8').trim().split(/\r?\n/);
assertEqual(csvRaw.length - 1, bodegaRows.length, 'CSV vs XLSX Bodegas row count');

// Environments
const environments = resumenRows
  .filter((r) => String(r['Ambiente'] || '').startsWith('Ambiente'))
  .map((r) => ({
    ambiente: String(r['Ambiente']),
    servidor: String(r['Servidor'] || ''),
    httpLista: Number(r['HTTP lista'] || 0),
    detalle: String(r['Detalle'] || ''),
    totalDistribuidoresApi: parseNum(r['Total distribuidores (API)']),
    consultados: Number(r['Consultados'] || 0),
    conDatos: Number(r['Con datos (200)'] || 0),
    conError: Number(r['Con error'] || 0),
    bodegas: Number(r['Bodegas'] || 0),
    conUbicacion: Number(r['Con ubicacion'] || 0),
    sinUbicacion: Number(r['Sin ubicacion'] || 0),
  }));

// Period map by RUC
const periodByRuc = new Map();
for (const r of periodoRows) {
  periodByRuc.set(String(r['RUC']), String(r['valor'] || '2026-12'));
}

// Distributors
const distributors = distRows.map((r, index) => ({
  rowIndex: index + 1,
  ambiente: String(r['Ambiente']),
  ruc: String(r['RUC']),
  razonSocial: String(r['Razon social']),
  codigoUsado: String(r['Codigo usado'] || ''),
  http: Number(r['HTTP'] || 0),
  resultado: String(r['Resultado'] || ''),
  idCliente: String(r['idCliente'] || ''),
  estadoCartera: String(r['Estado cartera'] || ''),
  nBodegas: parseNum(r['N bodegas']) ?? 0,
  nConUbicacion: parseNum(r['N con ubicacion']) ?? 0,
  periodo: periodByRuc.get(String(r['RUC'])) || '2026-12',
}));

// Warehouses + Geospatial Classification
const warehousesByRuc = new Map();
const warehouses = bodegaRows.map((r) => {
  const ruc = String(r['RUC']);
  const idBodega = String(r['idBodega']);
  const hasLocationFlag = String(r['Tiene ubicacion'] || '').trim().toLowerCase() === 'si';
  const lat = parseNum(r['Latitud']);
  const lon = parseNum(r['Longitud']);
  const direccion = String(r['Direccion'] || '');

  let province = null;
  let geoStatus = 'missing';
  let geoReason = 'Sin coordenadas registradas en Odoo';

  if (!hasLocationFlag || lat === null || lon === null) {
    geoStatus = 'missing';
    geoReason = 'Ubicación ausente en origen';
  } else if (Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    geoStatus = 'malformed_scale';
    geoReason = `Coordenada sin separador decimal (${lat}, ${lon})`;
  } else {
    province = classifyProvince(lon, lat, geography);
    if (province) {
      geoStatus = 'assigned';
      geoReason = `Polígono ${province}`;
    } else if (Math.abs(lat) <= 6 && Math.abs(lon) >= 77 && Math.abs(lon) <= 82) {
      geoStatus = 'flipped_sign';
      geoReason = `Signo invertido en lat/lon (${lat}, ${lon})`;
    } else {
      geoStatus = 'outside_polygon';
      geoReason = `Coordenadas fuera de límites Loja/Zamora (${lat}, ${lon})`;
    }
  }

  const rawCupos = parseJsonSafe(r['cupos'], []);
  const cupos = rawCupos.map((c) => {
    const asignado = Number(c.asignado || 0);
    const consumido = Number(c.consumido || 0);
    const disponible = Number(c.disponible || 0);
    return {
      idProducto: String(c.idProducto),
      codigo: String(c.codigo),
      producto: String(c.producto),
      tipo: String(c.tipo || r['tipoDistribuidor'] || 'meta'),
      asignado,
      consumido,
      disponible,
      inicial: Number(c.inicial || 0),
      ajuste: Number(c.ajuste || 0),
      limita: Boolean(c.limita),
      concilia: asignado - consumido === disponible,
    };
  });

  if (!warehousesByRuc.has(ruc)) warehousesByRuc.set(ruc, new Set());
  warehousesByRuc.get(ruc).add(idBodega);

  return {
    ambiente: String(r['Ambiente']),
    ruc,
    razonSocial: String(r['Razon social']),
    idCliente: String(r['idCliente']),
    idBodega,
    bodega: String(r['Bodega']),
    direccion,
    cantonHint: normalizeCanton(direccion),
    codigoBodega: String(r['Codigo bodega'] || ''),
    activa: parseBool(r['Activa']),
    bloqueada: parseBool(r['Bloqueada']),
    latitud: lat,
    longitud: lon,
    tieneUbicacion: hasLocationFlag,
    province,
    geoStatus,
    geoReason,
    tipoDistribuidor: String(r['tipoDistribuidor'] || 'meta'),
    motivoBloqueo: String(r['motivoBloqueo'] || ''),
    idDistribuidor: String(r['idDistribuidor'] || ruc),
    documentacionARCH: {
      codigo: String(r['documentacionARCH.codigo'] || ''),
      fechaAutorizacion: String(r['documentacionARCH.fechaAutorizacion'] || ''),
      fechaExtincion: String(r['documentacionARCH.fechaExtincion'] || ''),
      advertencia: String(r['documentacionARCH.advertencia'] || ''),
    },
    cupos,
  };
});

// Vehicles & Drivers
const drivers = conductorRows.map((r) => ({
  ruc: String(r['RUC']),
  razonSocial: String(r['Razon social']),
  idConductor: String(r['idConductor']),
  nombre: String(r['nombre']),
  cedula: String(r['cedula']),
}));

const driverSetByRuc = new Map();
for (const d of drivers) {
  if (!driverSetByRuc.has(d.ruc)) driverSetByRuc.set(d.ruc, new Set());
  driverSetByRuc.get(d.ruc).add(d.idConductor);
}

let vehicleDriverUnmatched = 0;
const vehicles = vehiculoRows.map((r) => {
  const ruc = String(r['RUC']);
  const idConductor = String(r['idConductor'] || '');
  if (idConductor && !(driverSetByRuc.get(ruc)?.has(idConductor))) {
    vehicleDriverUnmatched++;
  }
  return {
    ruc,
    razonSocial: String(r['Razon social']),
    idVehiculo: String(r['idVehiculo']),
    placa: String(r['placa']),
    conductor: String(r['conductor'] || ''),
    idConductor,
    capacidadAprobada: Number(r['capacidadAprobada'] || 0),
    propio: parseBool(r['propio']),
    idDistribuidor: String(r['idDistribuidor'] || ruc),
  };
});

// Distributor quotas
const distributorQuotas = cupoRows.map((r) => {
  const idCupo = String(r['idCupo'] || '');
  const cupoAsignado = parseNum(r['cupoAsignado']);
  const cupoConsumido = parseNum(r['cupoConsumido']);
  const cupoDisponible = parseNum(r['cupoDisponible']);
  const hasQuota = Boolean(idCupo);
  const concilia =
    hasQuota &&
    cupoAsignado !== null &&
    cupoConsumido !== null &&
    cupoDisponible !== null &&
    cupoAsignado - cupoConsumido === cupoDisponible;
  return {
    ruc: String(r['RUC']),
    razonSocial: String(r['Razon social']),
    idCupo,
    hasQuota,
    cupoAsignado: cupoAsignado ?? 0,
    cupoConsumido: cupoConsumido ?? 0,
    cupoDisponible: cupoDisponible ?? 0,
    concilia,
    idDistribuidor: String(r['idDistribuidor'] || r['RUC']),
  };
});

// Account statuses
let accountWarehouseCount = 0;
let accountWarehouseUnmatched = 0;
const accountStatuses = estadoCuentaRows.map((r) => {
  const ruc = String(r['RUC']);
  const porBodega = parseJsonSafe(r['porBodega'], []).map((item) => {
    accountWarehouseCount++;
    const idBod = String(item.idBodega);
    const matched = warehousesByRuc.get(ruc)?.has(idBod) ?? false;
    if (!matched) accountWarehouseUnmatched++;
    return {
      idBodega: idBod,
      nombre: String(item.nombre || ''),
      saldoAdeudado: Number(item.saldoAdeudado || 0),
      facturasAbiertas: Number(item.facturasAbiertas || 0),
      matched,
    };
  });
  return {
    ruc,
    razonSocial: String(r['Razon social']),
    idEstadoCuenta: String(r['idEstadoCuenta']),
    saldoAdeudado: Number(r['saldoAdeudado'] || 0),
    saldoFavor: Number(r['saldoFavor'] || 0),
    anticipos: Number(r['anticipos'] || 0),
    idDistribuidor: String(r['idDistribuidor'] || ruc),
    porBodega,
  };
});

const errors = errorRows.map((r) => ({
  ambiente: String(r['Ambiente']),
  ruc: String(r['RUC']),
  razonSocial: String(r['Razon social']),
  codigoUsado: String(r['Codigo usado'] || ''),
  http: Number(r['HTTP'] || 0),
  error: String(r['Error'] || ''),
  requiereCodigo: parseBool(r['Requiere codigo']),
}));

const apiFields = camposApiRows.map((r) => ({
  endpoint: String(r['Endpoint']),
  campo: String(r['Campo']),
  tipo: String(r['Tipo']),
  ejemplo: String(r['Ejemplo'] ?? ''),
  apariciones: Number(r['Apariciones'] || 0),
}));

// Compute cutSummary & run strict assertions against v7.0 CUT
const uniqueRucs = new Set(distributors.map((d) => d.ruc));
const okDistributors = distributors.filter((d) => d.http === 200);
const lojaCount = warehouses.filter((w) => w.province === 'Loja').length;
const zamoraCount = warehouses.filter((w) => w.province === 'Zamora Chinchipe').length;
const missingCount = warehouses.filter((w) => w.geoStatus === 'missing').length;
const unassignedCount = warehouses.filter((w) => w.province === null && w.geoStatus !== 'missing').length;

const validQuotas = distributorQuotas.filter((q) => q.hasQuota);
const reconciledQuotas = validQuotas.filter((q) => q.concilia);
const totalAssigned = reconciledQuotas.reduce((acc, q) => acc + q.cupoAsignado, 0);
const totalConsumed = reconciledQuotas.reduce((acc, q) => acc + q.cupoConsumido, 0);
const exactPct = totalAssigned > 0 ? Number(((totalConsumed / totalAssigned) * 100).toFixed(2)) : 0;
const bandStart = Math.floor(exactPct / 10) * 10;

const allWarehouseQuotas = warehouses.flatMap((w) => w.cupos);
const distinctProducts = new Set(allWarehouseQuotas.map((c) => c.codigo));
const warehouseQuotaMismatch = allWarehouseQuotas.filter((c) => !c.concilia).length;

const distinctVehicles = new Set(vehicles.map((v) => v.idVehiculo));
const distinctDrivers = new Set(drivers.map((d) => d.idConductor));

const cutSummary = {
  cut: v7CutReference.cut,
  listed: distributors.length,
  listedUnique: uniqueRucs.size,
  clients: okDistributors.length,
  warehouses: warehouses.length,
  failedEnvironments: environments.filter((e) => e.httpLista !== 200).length,
  territory: {
    Loja: lojaCount,
    'Zamora Chinchipe': zamoraCount,
  },
  territoryExceptions: {
    missing: missingCount,
    unassigned: unassignedCount,
  },
  periods: {
    '2026-12': {
      contributors: reconciledQuotas.length,
      bandStart,
      exactPct,
      totalAssigned,
      totalConsumed,
    },
  },
  modelCounts: {
    client: okDistributors.length,
    warehouse: warehouses.length,
    quota: validQuotas.length,
    warehouseQuota: allWarehouseQuotas.length,
    product: distinctProducts.size,
    vehicle: distinctVehicles.size,
    driver: distinctDrivers.size,
    vehicleLink: vehicles.length,
    driverLink: drivers.length,
    account: accountStatuses.length,
    accountWarehouse: accountWarehouseCount,
  },
  quality: {
    duplicateListingRows: distributors.length - uniqueRucs.size,
    detailErrors: errors.length,
    missingDetail: uniqueRucs.size - okDistributors.length,
    missingQuota: okDistributors.length - validQuotas.length,
    quotaMismatch: validQuotas.length - reconciledQuotas.length,
    warehouseQuotaMismatch,
    vehicleDriverUnmatched,
    accountWarehouseUnmatched,
  },
};

// Strict assertions against v7.0 CUT reference
assertEqual(cutSummary.listed, v7CutReference.listed, 'listed');
assertEqual(cutSummary.listedUnique, v7CutReference.listedUnique, 'listedUnique');
assertEqual(cutSummary.clients, v7CutReference.clients, 'clients');
assertEqual(cutSummary.warehouses, v7CutReference.warehouses, 'warehouses');
assertEqual(cutSummary.failedEnvironments, v7CutReference.failedEnvironments, 'failedEnvironments');
assertEqual(cutSummary.territory.Loja, v7CutReference.territory.Loja, 'territory.Loja');
assertEqual(cutSummary.territory['Zamora Chinchipe'], v7CutReference.territory['Zamora Chinchipe'], 'territory.Zamora Chinchipe');
assertEqual(cutSummary.territoryExceptions.missing, v7CutReference.territoryExceptions.missing, 'territoryExceptions.missing');
assertEqual(cutSummary.territoryExceptions.unassigned, v7CutReference.territoryExceptions.unassigned, 'territoryExceptions.unassigned');
assertEqual(cutSummary.periods['2026-12'].contributors, v7CutReference.periods['2026-12'].contributors, 'periods.2026-12.contributors');
assertEqual(cutSummary.periods['2026-12'].bandStart, v7CutReference.periods['2026-12'].bandStart, 'periods.2026-12.bandStart');

for (const [k, v] of Object.entries(v7CutReference.modelCounts)) {
  assertEqual(cutSummary.modelCounts[k], v, `modelCounts.${k}`);
}
for (const [k, v] of Object.entries(v7CutReference.quality)) {
  assertEqual(cutSummary.quality[k], v, `quality.${k}`);
}

const snapshot = {
  cutSummary,
  environments,
  distributors,
  warehouses,
  distributorQuotas,
  vehicles,
  drivers,
  accountStatuses,
  errors,
  apiFields,
};

fs.writeFileSync(path.join(OUT_DATA_DIR, 'odooSnapshot.json'), JSON.stringify(snapshot, null, 2));

console.log('Odoo snapshot successfully generated and verified against v7.0 CUT:');
console.log(JSON.stringify(cutSummary, null, 2));
