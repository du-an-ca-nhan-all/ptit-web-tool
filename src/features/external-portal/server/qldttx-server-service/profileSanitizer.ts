/**
 * Pure sanitization, normalization, merging, and token usability helpers
 * shared across QLDTTX profile sync and Auth profile endpoints.
 */

const PLACEHOLDER_STRINGS = new Set([
  'null',
  'undefined',
  'n/a',
  'na',
  'none',
]);

/**
 * Normalizes an optional profile field into a trimmed non-empty string or null.
 * Rejects booleans, empty/whitespace strings, and literal placeholder strings
 * such as "null", "undefined", "N/A", "none".
 */
export function cleanProfileString(value: unknown): string | null {
  if (value === null || value === undefined || typeof value === 'boolean') {
    return null;
  }

  const trimmed = String(value).trim();
  if (!trimmed) {
    return null;
  }

  if (PLACEHOLDER_STRINGS.has(trimmed.toLowerCase())) {
    return null;
  }

  return trimmed;
}

/**
 * Normalizes gender values from QLDTTX or stored DB rows into human-readable
 * Vietnamese labels ("Nam" / "Nữ") without turning booleans into "true"/"false".
 */
export function normalizeGenderValue(value: unknown): string | null {
  if (value === null || value === undefined || typeof value === 'boolean') {
    return null;
  }

  const cleaned = cleanProfileString(value);
  if (!cleaned) {
    return null;
  }

  const lower = cleaned.toLowerCase();
  if (lower === 'nam' || lower === 'male' || lower === '1') {
    return 'Nam';
  }
  if (lower === 'nữ' || lower === 'nu' || lower === 'female' || lower === '0') {
    return 'Nữ';
  }

  return cleaned;
}

/**
 * Merges an incoming synced profile value over an existing stored value.
 * Prefers a valid incoming value, preserves a valid existing value when incoming
 * is empty/placeholder, and overwrites stale empty/placeholder DB values.
 */
export function mergeProfileField(incoming: unknown, existing: unknown): string | null {
  return cleanProfileString(incoming) ?? cleanProfileString(existing) ?? null;
}

/**
 * Merges gender values using normalized gender parsing on both incoming and existing values.
 */
export function mergeGenderField(incoming: unknown, existing: unknown): string | null {
  return normalizeGenderValue(incoming) ?? normalizeGenderValue(existing) ?? null;
}

/**
 * Determines whether a stored QLDTTX token is usable for an API request.
 * Treats empty strings and error sentinel strings (e.g. "ERROR_...") as unusable.
 */
export function isUsableQldttxToken(token: string | null | undefined): boolean {
  if (!token) {
    return false;
  }

  const trimmed = token.trim();
  if (!trimmed) {
    return false;
  }

  return !trimmed.toUpperCase().startsWith('ERROR');
}
