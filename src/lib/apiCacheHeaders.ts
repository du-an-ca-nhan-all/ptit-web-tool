/**
 * Public API routes that intentionally emit cacheable responses (e.g. ICS calendar feeds).
 */
const CACHEABLE_PUBLIC_API_PREFIXES = ['/api/calendar/timetable'];

export function shouldApplyNoStoreHeaders(pathname: string): boolean {
  if (!pathname.startsWith('/api/')) return false;
  return !CACHEABLE_PUBLIC_API_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export const NO_STORE_API_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
  Expires: '0',
  Vary: 'Cookie, Authorization',
};
