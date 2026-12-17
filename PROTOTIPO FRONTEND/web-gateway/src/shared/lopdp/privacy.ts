import type { RoleId } from '@/shared/contracts';
import { ROLES } from '@/shared/rbac/roles';

/**
 * Utilidades de cumplimiento LOPDP (Ley Orgánica de Protección de Datos Personales)
 * para enmascaramiento de identificadores en la capa de presentación y Gateway simulado.
 */
export function canViewFinancials(role: RoleId): boolean {
  return ROLES[role].accessLevel === 'financiero';
}

export function canViewOperationalDetail(role: RoleId): boolean {
  return ROLES[role].accessLevel !== 'agregado';
}

export function maskRuc(ruc: string, role: RoleId): string {
  if (!ruc) return '—';
  if (ROLES[role].accessLevel === 'financiero') return ruc;
  if (ROLES[role].accessLevel === 'operativo') {
    return `${ruc.slice(0, 4)}•••••${ruc.slice(-4)}`;
  }
  return 'Reservado (LOPDP)';
}

export function maskCedula(cedula: string, role: RoleId): string {
  if (!cedula) return '—';
  if (role === 'admin') return cedula;
  if (ROLES[role].accessLevel === 'agregado') return 'Reservado';
  return `${cedula.slice(0, 2)}••••••${cedula.slice(-2)}`;
}

export function maskAccountForRole(value: number | null | undefined, role: RoleId): string {
  if (value === null || value === undefined) return 'Reservado';
  if (!canViewFinancials(role)) return 'Reservado (LOPDP)';
  return new Intl.NumberFormat('es-EC', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(value);
}
