/**
 * Runtime platform detection (DevDocument.md §2: one React frontend with
 * platform-specific adapters). Used to pick storage/notification adapters.
 */
export type Platform = "web" | "android" | "electron";

export function detectPlatform(): Platform {
  if (typeof window === "undefined") return "web";
  const capacitor = (
    window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }
  ).Capacitor;
  if (capacitor?.isNativePlatform?.()) {
    return "android";
  }
  if (typeof navigator !== "undefined" && /electron/i.test(navigator.userAgent)) {
    return "electron";
  }
  return "web";
}
