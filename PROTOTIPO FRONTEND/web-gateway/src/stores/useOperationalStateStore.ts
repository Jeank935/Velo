import { create } from 'zustand';
import type {
  CompetitorPoint,
  ExpansionDecisionStatus,
  LocationValidationStatus,
} from '@/shared/contracts';

const OPS_STORAGE_KEY = 'lojagas_ops_state_v1';

export interface SyncConfigState {
  mode: 'controlada' | 'tiempoReal';
  frequency: string;
  lastSyncAt: string;
  recordsProcessed: number;
  duplicatesSkipped: number;
  geocodedBatchCount: number;
}

export interface LocationValidationEntry {
  status: LocationValidationStatus;
  note: string;
  updatedBy: string;
  updatedAt: string;
}

interface PersistedOpsState {
  syncConfig: SyncConfigState;
  locationValidations: Record<string, LocationValidationEntry>;
  competitors: CompetitorPoint[];
  expansionDecisions: Record<string, ExpansionDecisionStatus>;
}

const DEFAULT_COMPETITORS: CompetitorPoint[] = [
  {
    id: 'comp-1',
    nombre: 'Distribuidora SurGas (Referencia)',
    tipo: 'Centro de acopio',
    province: 'Loja',
    canton: 'Loja',
    latitud: -3.9985,
    longitud: -79.2051,
    fechaRegistro: '2026-12-14',
    fuente: 'Referencia / carga manual',
  },
  {
    id: 'comp-2',
    nombre: 'Punto ValleGas Catamayo (Referencia)',
    tipo: 'Depósito competidor',
    province: 'Loja',
    canton: 'Catamayo',
    latitud: -3.9874,
    longitud: -79.3572,
    fechaRegistro: '2026-12-14',
    fuente: 'Referencia / carga manual',
  },
  {
    id: 'comp-3',
    nombre: 'Comercializadora FronteraGas (Referencia)',
    tipo: 'Distribuidor local',
    province: 'Loja',
    canton: 'Macará',
    latitud: -4.3795,
    longitud: -79.9442,
    fechaRegistro: '2026-12-14',
    fuente: 'Referencia / carga manual',
  },
  {
    id: 'comp-4',
    nombre: 'Depósito Austral Calvas (Referencia)',
    tipo: 'Depósito competidor',
    province: 'Loja',
    canton: 'Calvas (Cariamanga)',
    latitud: -4.3278,
    longitud: -79.5554,
    fechaRegistro: '2026-12-14',
    fuente: 'Referencia / carga manual',
  },
  {
    id: 'comp-5',
    nombre: 'OrienteGas Zamora (Referencia)',
    tipo: 'Centro de acopio',
    province: 'Zamora Chinchipe',
    canton: 'Zamora',
    latitud: -4.0672,
    longitud: -78.9551,
    fechaRegistro: '2026-12-14',
    fuente: 'Referencia / carga manual',
  },
  {
    id: 'comp-6',
    nombre: 'Agencia Amazónica Yantzaza (Referencia)',
    tipo: 'Distribuidor local',
    province: 'Zamora Chinchipe',
    canton: 'Yantzaza',
    latitud: -3.8286,
    longitud: -78.7604,
    fechaRegistro: '2026-12-14',
    fuente: 'Referencia / carga manual',
  },
];

function buildDefaultOpsState(): PersistedOpsState {
  return {
    syncConfig: {
      mode: 'controlada',
      frequency: 'Cada 1 hora (incremental)',
      lastSyncAt: '2026-12-14T23:07:41Z',
      recordsProcessed: 134,
      duplicatesSkipped: 1,
      geocodedBatchCount: 104,
    },
    locationValidations: {},
    competitors: DEFAULT_COMPETITORS,
    expansionDecisions: {},
  };
}

function loadInitialOpsState(): PersistedOpsState {
  const defaults = buildDefaultOpsState();
  try {
    const raw = sessionStorage.getItem(OPS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedOpsState>;
    return {
      syncConfig: parsed.syncConfig ? { ...defaults.syncConfig, ...parsed.syncConfig } : defaults.syncConfig,
      locationValidations: parsed.locationValidations ?? defaults.locationValidations,
      competitors: Array.isArray(parsed.competitors) ? parsed.competitors : defaults.competitors,
      expansionDecisions: parsed.expansionDecisions ?? defaults.expansionDecisions,
    };
  } catch {
    return defaults;
  }
}

function persistOpsState(state: PersistedOpsState) {
  try {
    sessionStorage.setItem(OPS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

interface OperationalStoreState extends PersistedOpsState {
  updateSyncConfig: (partial: Partial<SyncConfigState>) => void;
  runSimulatedSync: (actor: string) => void;
  runSimulatedGeocoding: (actor: string, count: number) => void;
  setLocationValidation: (
    idBodega: string,
    status: LocationValidationStatus,
    note: string,
    actor: string
  ) => void;
  addCompetitor: (point: Omit<CompetitorPoint, 'id' | 'fechaRegistro'>) => void;
  setExpansionDecision: (cantonKey: string, status: ExpansionDecisionStatus) => void;
}

export const useOperationalStateStore = create<OperationalStoreState>((set, get) => {
  const initial = loadInitialOpsState();

  const save = (next: PersistedOpsState) => {
    persistOpsState(next);
    set(next);
  };

  return {
    ...initial,

    updateSyncConfig(partial) {
      const next: PersistedOpsState = {
        syncConfig: { ...get().syncConfig, ...partial },
        locationValidations: get().locationValidations,
        competitors: get().competitors,
        expansionDecisions: get().expansionDecisions,
      };
      save(next);
    },

    runSimulatedSync(_actor) {
      const curr = get().syncConfig;
      const next: PersistedOpsState = {
        syncConfig: {
          ...curr,
          lastSyncAt: new Date().toISOString(),
          recordsProcessed: curr.recordsProcessed,
          duplicatesSkipped: curr.duplicatesSkipped,
        },
        locationValidations: get().locationValidations,
        competitors: get().competitors,
        expansionDecisions: get().expansionDecisions,
      };
      save(next);
    },

    runSimulatedGeocoding(_actor, count) {
      const curr = get().syncConfig;
      const next: PersistedOpsState = {
        syncConfig: {
          ...curr,
          lastSyncAt: new Date().toISOString(),
          geocodedBatchCount: curr.geocodedBatchCount + count,
        },
        locationValidations: get().locationValidations,
        competitors: get().competitors,
        expansionDecisions: get().expansionDecisions,
      };
      save(next);
    },

    setLocationValidation(idBodega, status, note, actor) {
      const next: PersistedOpsState = {
        syncConfig: get().syncConfig,
        locationValidations: {
          ...get().locationValidations,
          [idBodega]: {
            status,
            note,
            updatedBy: actor,
            updatedAt: new Date().toISOString(),
          },
        },
        competitors: get().competitors,
        expansionDecisions: get().expansionDecisions,
      };
      save(next);
    },

    addCompetitor(point) {
      const newPoint: CompetitorPoint = {
        ...point,
        id: `comp-${Date.now()}`,
        fechaRegistro: new Date().toISOString().slice(0, 10),
      };
      const next: PersistedOpsState = {
        syncConfig: get().syncConfig,
        locationValidations: get().locationValidations,
        competitors: [newPoint, ...get().competitors],
        expansionDecisions: get().expansionDecisions,
      };
      save(next);
    },

    setExpansionDecision(cantonKey, status) {
      const next: PersistedOpsState = {
        syncConfig: get().syncConfig,
        locationValidations: get().locationValidations,
        competitors: get().competitors,
        expansionDecisions: {
          ...get().expansionDecisions,
          [cantonKey]: status,
        },
      };
      save(next);
    },
  };
});
