import { create } from 'zustand';
import { gatewayClient, setBearer } from '@/services/api/gatewayClient';
import type { ModuleId, ProvinceFilter, UserSession } from '@/shared/contracts';
import { ROLES } from '@/shared/rbac/roles';
import { useRbacPolicyStore } from './useRbacPolicyStore';
import { useFilterStore } from './useFilterStore';

interface Account {
  id: number;
  nombre: string;
  correo: string;
  rol: 'admin' | 'jefe' | 'analista';
  modulos: ModuleId[];
  territorio: { provincias: string[]; cantones: string[] };
}

interface Auth {
  session: UserSession | null;
  isAuthenticated: boolean;
  login(token: string): Promise<void>;
  logout(): void;
}

// Solo en memoria. El servidor resuelve los permisos, incluso al cambiar de pestaña o recargar.
export const useAuthStore = create<Auth>((set) => ({
  session: null,
  isAuthenticated: false,
  async login(input) {
    const token = input.trim().replace(/^Bearer\s+/i, '');
    const { data } = await gatewayClient.get<Account>('/access/me', {
      headers: { Authorization: 'Bearer ' + token },
    });
    const { rol, territorio, modulos } = data;
    const codes = [...new Set([...territorio.provincias, ...territorio.cantones.map((c) => c.slice(0, 2))])];
    const area: ProvinceFilter =
      codes.length === 1 && codes[0] === '11'
        ? 'Loja'
        : codes.length === 1 && codes[0] === '19'
          ? 'Zamora Chinchipe'
          : 'all';
    useRbacPolicyStore.setState((state) => ({
      viewsByRole: { ...state.viewsByRole, [rol]: modulos },
      territoryByRole: { ...state.territoryByRole, [rol]: area },
    }));
    useFilterStore.getState().resetFilters(area);
    setBearer(token);
    set({
      isAuthenticated: true,
      session: {
        userId: String(data.id),
        displayName: data.nombre,
        email: data.correo,
        role: rol,
        authMethod: 'jwt',
        accessLevel: ROLES[rol].accessLevel,
        territoryScope: [...territorio.provincias, ...territorio.cantones].join(', ') || 'Regional',
      },
    });
  },
  logout() {
    setBearer('');
    set({ session: null, isAuthenticated: false });
  },
}));
