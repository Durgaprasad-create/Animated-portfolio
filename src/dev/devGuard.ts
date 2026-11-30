export interface DevGuardCheckInput {
  isDev?: boolean;
  enableFlag?: string | undefined;
  disableFlag?: string | undefined;
  hostname?: string | null;
}

const LOCAL_PREVIEW_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/**
 * Excludes development-only calibration labs from live production hosts while keeping
 * them active during local development (`npm run dev`), unit tests, and explicit local verification.
 */
export function isDevLabsEnabled(overrides?: DevGuardCheckInput): boolean {
  const disableFlag = overrides?.disableFlag ?? import.meta.env.VITE_DISABLE_DEV_LABS;
  if (disableFlag === 'true') {
    return false;
  }

  const isDev = overrides?.isDev ?? import.meta.env.DEV;
  const enableFlag = overrides?.enableFlag ?? import.meta.env.VITE_ENABLE_DEV_LABS;
  if (isDev || enableFlag === 'true') {
    return true;
  }

  const hostname =
    overrides?.hostname !== undefined
      ? overrides.hostname
      : typeof window !== 'undefined'
        ? window.location.hostname
        : null;

  return typeof hostname === 'string' && LOCAL_PREVIEW_HOSTS.has(hostname);
}
