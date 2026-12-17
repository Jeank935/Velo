import type { RoleId, UserSession } from '@/shared/contracts';
import { ROLES } from '@/shared/rbac/roles';

function encodeBase64Url(obj: object): string {
  const json = JSON.stringify(obj);
  return btoa(unescape(encodeURIComponent(json)))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export function createSimulatedJwt(
  role: RoleId,
  email: string,
  authMethod: UserSession['authMethod']
): string {
  const header = encodeBase64Url({ alg: 'HS256', typ: 'JWT' });
  const now = Math.floor(Date.now() / 1000);
  const payload = encodeBase64Url({
    sub: email,
    role,
    scope: ROLES[role].views,
    accessLevel: ROLES[role].accessLevel,
    authMethod,
    iss: 'identity-auth-service.lojagas.local',
    iat: now,
    exp: now + 60 * 60 * 8,
  });
  return `${header}.${payload}.sim_sig_gateway`;
}
