import { LoginUser } from '../types/auth.types';

const ACTIVE_ROLE_STORAGE_PREFIX = 'active_role_';

/**
 * Extracts normalized unique roles for a user in descending privilege order.
 */
export function extractUserRoles(user: LoginUser | null | undefined): string[] {
  if (!user) return [];

  const roleSet = new Set<string>();
  const rawRole = user.role || '';
  const tokens = rawRole
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .filter(Boolean);

  if (Array.isArray(user.roles)) {
    for (const r of user.roles) {
      const clean = String(r).trim().toLowerCase();
      if (clean) tokens.push(clean);
    }
  }

  if (tokens.includes('admin') || user.isAdmin) {
    roleSet.add('admin');
  }
  if (tokens.includes('lop_truong') || user.isMonitor) {
    roleSet.add('lop_truong');
  }
  roleSet.add('sinh_vien');

  return Array.from(roleSet);
}

/**
 * Resolves the effective active role for a user.
 * - Uses `storedRole` only when it is still permitted in the user's current roles.
 * - Otherwise falls back to the highest-privilege role (`admin` > `lop_truong` > `sinh_vien`).
 */
export function resolveActiveRoleForUser(
  user: LoginUser | null | undefined,
  storedRole?: string | null
): string {
  if (!user) return 'sinh_vien';

  const roles = extractUserRoles(user);
  const normalizedStored = storedRole?.trim().toLowerCase();

  if (normalizedStored && roles.includes(normalizedStored)) {
    return normalizedStored;
  }

  if (roles.includes('admin')) return 'admin';
  if (roles.includes('lop_truong')) return 'lop_truong';
  return 'sinh_vien';
}

export function getStoredActiveRoleForUser(username?: string | null): string | null {
  if (typeof window === 'undefined' || !username) return null;
  try {
    return localStorage.getItem(`${ACTIVE_ROLE_STORAGE_PREFIX}${username}`);
  } catch {
    return null;
  }
}

export function persistActiveRoleForUser(username: string, role: string): void {
  if (typeof window === 'undefined' || !username) return;
  try {
    localStorage.setItem(`${ACTIVE_ROLE_STORAGE_PREFIX}${username}`, role);
  } catch {
    // Ignore storage write errors
  }
}
