import type { VercelRequest, VercelResponse } from "@vercel/node";
import { query } from "./_lib/db";
import {
  sessionCookieHeader,
  verifyPassword,
} from "./_lib/auth";

/** POST /api/login { username, password } -> sets the HttpOnly session cookie. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed." });
    return;
  }
  const { username, password } = req.body ?? {};
  if (typeof username !== "string" || typeof password !== "string") {
    res.status(400).json({ error: "Username and password are required." });
    return;
  }
  const rows = await query(
    "SELECT username, password_hash, salt FROM mt_users WHERE username = $1",
    [username],
  );
  const row = rows[0] as
    | { username: string; password_hash: string; salt: string }
    | undefined;
  if (!row || !verifyPassword(password, row.salt, row.password_hash)) {
    res.status(401).json({ error: "Wrong username or password." });
    return;
  }
  res.setHeader("Set-Cookie", sessionCookieHeader(row.username));
  res.status(200).json({ ok: true, username: row.username });
}
