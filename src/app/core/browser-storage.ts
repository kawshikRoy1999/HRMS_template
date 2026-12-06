/** Read JSON with feature-owned validation and fallback values. */
export function readStoredJson(key: string, storage?: Pick<Storage, 'getItem'>): unknown {
  try {
    return JSON.parse((storage ?? localStorage).getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

/** Report persistence failure so callers can keep their existing recovery policy. */
export function writeStoredJson(key: string, value: unknown, storage?: Pick<Storage, 'setItem'>): boolean {
  try {
    (storage ?? localStorage).setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
