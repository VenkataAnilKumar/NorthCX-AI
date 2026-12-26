const RETURN_TO_BASE = 'http://localhost';

/**
 * Only same-origin destinations survive: a path with a single leading slash.
 * `new URL(value, origin)` would keep an absolute or protocol-relative URL
 * intact, which would turn the sign-in callback into an open redirect. URL
 * parsing also drops tabs and newlines and reads `\` as `/`, so a value is
 * kept only when it still resolves to the same origin after parsing.
 */
export const sanitizeReturnTo = (value: string | null | undefined): string | undefined => {
  if (!value) return undefined;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return undefined;
  try {
    if (new URL(value, RETURN_TO_BASE).origin !== RETURN_TO_BASE) return undefined;
  } catch {
    return undefined;
  }
  return value;
};
