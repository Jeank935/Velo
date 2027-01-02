import { create } from 'zustand';
import type { ModuleId, ProvinceFilter, RoleId } from '@/shared/contracts';
import { ROLES } from '@/shared/rbac/roles';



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

export const useRbacPolicyStore = create<PersistedPolicy>(() => buildDefaultPolicy());
