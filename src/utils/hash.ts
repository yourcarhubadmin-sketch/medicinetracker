/** SHA-256 hex digest (WebCrypto) - used for the optional PIN lock (§12). */
export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

const PIN_PATTERN = /^\d{5}$/;

/** The PIN is exactly 5 digits (web requirement), stored only as a hash. */
export const PIN_LENGTH = 5;

export function isValidPin(pin: string): boolean {
  return PIN_PATTERN.test(pin);
}
