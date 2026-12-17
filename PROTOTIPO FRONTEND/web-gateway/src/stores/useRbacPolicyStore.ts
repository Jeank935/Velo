import { create } from 'zustand';
import type { ModuleId, ProvinceFilter, RoleId } from '@/shared/contracts';
import { ROLES } from '@/shared/rbac/roles';

const POLICY_STORAGE_KEY = 'lojagas_rbac_policy_v1';

interface PersistedPolicy {
  viewsByRole: Record<RoleId, ModuleId[]>;
  territoryByRole: Record<RoleId, ProvinceFilter>;
}

function buildDefaultPolicy(): PersistedPolicy {
  return {
    viewsByRole: {
      invitado: [...ROLES.invitado.views],
      gerente: [...ROLES.gerente.views],
      jefe: [...ROLES.jefe.views],
      analista: [...ROLES.analista.views],
      operador: [...ROLES.operador.views],
      admin: [...ROLES.admin.views],
    },
    territoryByRole: {
      invitado: ROLES.invitado.defaultTerritory,
      gerente: ROLES.gerente.defaultTerritory,
      jefe: ROLES.jefe.defaultTerritory,
      analista: ROLES.analista.defaultTerritory,
      operador: ROLES.operador.defaultTerritory,
      admin: ROLES.admin.defaultTerritory,
    },
  };
}

function loadInitialPolicy(): PersistedPolicy {
  const defaults = buildDefaultPolicy();
  try {
    const raw = sessionStorage.getItem(POLICY_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedPolicy>;
    const viewsByRole = { ...defaults.viewsByRole };
    const territoryByRole = { ...defaults.territoryByRole };
    (Object.keys(ROLES) as RoleId[]).forEach((role) => {
      if (Array.isArray(parsed.viewsByRole?.[role])) {
        const clean = parsed.viewsByRole[role].filter((v): v is ModuleId =>
          ['home', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6'].includes(v)
        );
        viewsByRole[role] = clean.includes('home') ? clean : ['home', ...clean];
      }
      const terr = parsed.territoryByRole?.[role];
      if (terr === 'all' || terr === 'Loja' || terr === 'Zamora Chinchipe') {
        territoryByRole[role] = role === 'admin' ? 'all' : terr;
      }
    });
    return { viewsByRole, territoryByRole };
  } catch {
    return defaults;
  }
}

function persistPolicy(policy: PersistedPolicy) {
  try {
    sessionStorage.setItem(POLICY_STORAGE_KEY, JSON.stringify(policy));
  } catch {
    // Ignore storage quota errors
  }
}

interface RbacPolicyStoreState extends PersistedPolicy {
  policyVersion: number;
  toggleRoleModule: (role: RoleId, moduleId: ModuleId) => void;
  setRoleTerritory: (role: RoleId, territory: ProvinceFilter) => void;
  resetPolicy: () => void;
  getEffectiveViews: (role: RoleId) => ModuleId[];
  getEffectiveTerritory: (role: RoleId) => ProvinceFilter;
}

export const useRbacPolicyStore = create<RbacPolicyStoreState>((set, get) => {
  const initial = loadInitialPolicy();

  return {
    viewsByRole: initial.viewsByRole,
    territoryByRole: initial.territoryByRole,
    policyVersion: 1,

    toggleRoleModule(role, moduleId) {
      if (moduleId === 'home') return;
      if (role === 'admin' && (moduleId === 'm6' || moduleId === 'm4')) return;

      const currentViews = get().viewsByRole[role] || ROLES[role].views;
      const exists = currentViews.includes(moduleId);
      const nextRoleViews = exists
        ? currentViews.filter((m) => m !== moduleId)
        : [...currentViews, moduleId];

      const nextPolicy: PersistedPolicy = {
        viewsByRole: { ...get().viewsByRole, [role]: nextRoleViews },
        territoryByRole: get().territoryByRole,
      };
      persistPolicy(nextPolicy);
      set((state) => ({
        viewsByRole: nextPolicy.viewsByRole,
        policyVersion: state.policyVersion + 1,
      }));
    },

    setRoleTerritory(role, territory) {
      if (role === 'admin') return;
      const nextPolicy: PersistedPolicy = {
        viewsByRole: get().viewsByRole,
        territoryByRole: { ...get().territoryByRole, [role]: territory },
      };
      persistPolicy(nextPolicy);
      set((state) => ({
        territoryByRole: nextPolicy.territoryByRole,
        policyVersion: state.policyVersion + 1,
      }));
    },

    resetPolicy() {
      const defaults = buildDefaultPolicy();
      persistPolicy(defaults);
      set((state) => ({
        viewsByRole: defaults.viewsByRole,
        territoryByRole: defaults.territoryByRole,
        policyVersion: state.policyVersion + 1,
      }));
    },

    getEffectiveViews(role) {
      return get().viewsByRole[role] ?? ROLES[role].views;
    },

    getEffectiveTerritory(role) {
      return get().territoryByRole[role] ?? ROLES[role].defaultTerritory;
    },
  };
});
