/**
 * Registers the PWA service worker (offline web build, §3/§11).
 *
 * Skipped on file:// (Electron production) and Capacitor native builds -
 * the service worker is only meaningful for the http(s) web deployment.
 */
export function registerPwa(): void {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  if (!location.protocol.startsWith("http")) return;
  const capacitor = (
    window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }
  ).Capacitor;
  if (capacitor?.isNativePlatform?.()) return;

  void import("virtual:pwa-register").then(({ registerSW }) => {
    registerSW({ immediate: true, onNeedRefresh() {}, onOfflineReady() {} });
  });
}
