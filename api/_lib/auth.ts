import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { AUTH_SECRET } from "./db";

const SESSION_COOKIE = "mt_session";
const SESSION_DAYS = 30;

export interface SessionUser {
  username: string;
}

/** scrypt password hash (server-side only). */
export function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString("hex");
}

export function verifyPassword(
  password: string,
  salt: string,
  expectedHash: string,
): boolean {
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function sign(payload: string): string {
  return createHmac("sha256", AUTH_SECRET ?? "").update(payload).digest("hex");
}

/** Cookie value: username.expiryMs.signature (HMAC-SHA256, AUTH_SECRET). */
export function createSessionToken(username: string): string {
  const expiry = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const payload = `${username}.${expiry}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(
  token: string | undefined,
): SessionUser | null {
  if (!token || !AUTH_SECRET) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [username, expiry, signature] = parts;
  const payload = `${username}.${expiry}`;
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(expiry) < Date.now()) return null;
  return { username };
}

export function sessionCookieHeader(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? " Secure;" : "";
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly;${secure} SameSite=Lax; Max-Age=${SESSION_DAYS * 24 * 60 * 60}`;
}

export function clearCookieHeader(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function readSessionCookie(cookies: string | undefined): string | undefined {
  if (!cookies) return undefined;
  for (const part of cookies.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE) return rest.join("=");
  }
  return undefined;
}

export function randomSalt(): string {
  return randomBytes(16).toString("hex");
}
