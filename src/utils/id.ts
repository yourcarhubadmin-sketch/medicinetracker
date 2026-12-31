/**
 * Identifier helpers. Uses crypto.randomUUID where available (all target
 * platforms: Chromium/Electron, modern browsers, Capacitor WebView) with a
 * small fallback for safety.
 */
export function newId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") {
    return c.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
