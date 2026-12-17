import { create } from 'zustand';
import type { RoleId, UserSession } from '@/shared/contracts';
import { createSimulatedJwt } from '@/shared/rbac/jwt';
import { ROLES } from '@/shared/rbac/roles';
import { gatewayClient } from '@/services/api/gatewayClient';

const STORAGE_KEY = 'lojagas_session_v1';

function loadInitialSession(): UserSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserSession;
    if (!parsed.token || !ROLES[parsed.role] || parsed.expiresAt < Date.now()) {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

interface AuthStoreState {
  session: UserSession | null;
  isAuthenticated: boolean;
  isAuthenticating: boolean;
  authError: string | null;
  loginWithCredentials: (identifier: string, password: string) => Promise<boolean>;
  loginWithSso: (role?: RoleId) => Promise<boolean>;
  loginAsDemoRole: (role: RoleId) => Promise<boolean>;
  switchRole: (role: RoleId) => void;
  logout: () => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthStoreState>((set, get) => {
  const initial = loadInitialSession();

  const persistSession = (session: UserSession) => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage quota errors in restricted browsers
    }
    set({ session, isAuthenticated: true, authError: null, isAuthenticating: false });
  };

  return {
    session: initial,
    isAuthenticated: Boolean(initial),
    isAuthenticating: false,
    authError: null,

    async loginWithCredentials(identifier, password) {
      set({ isAuthenticating: true, authError: null });
      try {
        const res = await gatewayClient.post<{ session: UserSession }>('/auth/login', {
          identifier: identifier.trim(),
          password,
        });
        persistSession(res.data.session);
        return true;
      } catch (err: unknown) {
        const message =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'No fue posible validar tus credenciales en identity-auth-service.';
        set({ isAuthenticating: false, authError: message });
        return false;
      }
    },

    async loginWithSso(role = 'gerente') {
      set({ isAuthenticating: true, authError: null });
      try {
        const res = await gatewayClient.post<{ session: UserSession }>('/auth/sso', { role });
        persistSession(res.data.session);
        return true;
      } catch {
        set({ isAuthenticating: false, authError: 'Error al negociar aserción SAML2 / SSO.' });
        return false;
      }
    },

    async loginAsDemoRole(role) {
      set({ isAuthenticating: true, authError: null });
      try {
        const res = await gatewayClient.post<{ session: UserSession }>('/auth/demo', { role });
        persistSession(res.data.session);
        return true;
      } catch {
        const def = ROLES[role];
        const fallbackSession: UserSession = {
          userId: `demo-${role}`,
          email: def.demoEmail,
          displayName: def.name,
          role,
          accessLevel: def.accessLevel,
          authMethod: 'demo',
          token: createSimulatedJwt(role, def.demoEmail, 'demo'),
          expiresAt: Date.now() + 8 * 60 * 60 * 1000,
          territoryScope: def.territoryScope,
        };
        persistSession(fallbackSession);
        return true;
      }
    },

    switchRole(role) {
      const current = get().session;
      const def = ROLES[role];
      const nextSession: UserSession = {
        userId: current?.userId || `demo-${role}`,
        email: def.demoEmail,
        displayName: def.name,
        role,
        accessLevel: def.accessLevel,
        authMethod: current?.authMethod || 'demo',
        token: createSimulatedJwt(role, def.demoEmail, current?.authMethod || 'demo'),
        expiresAt: Date.now() + 8 * 60 * 60 * 1000,
        territoryScope: def.territoryScope,
      };
      persistSession(nextSession);
    },

    logout() {
      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
      set({ session: null, isAuthenticated: false, authError: null });
    },

    clearError() {
      set({ authError: null });
    },
  };
});
