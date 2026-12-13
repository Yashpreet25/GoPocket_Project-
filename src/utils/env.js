/**
 * Reads Vite environment variables safely with fallback defaults.
 */
export function getEnv(key, fallback = '') {
  return import.meta.env?.[key] || fallback;
}
