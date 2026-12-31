import type { VercelRequest, VercelResponse } from "@vercel/node";
import { clearCookieHeader } from "./_lib/auth";

/** POST /api/logout -> clears the session cookie. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed." });
    return;
  }
  res.setHeader("Set-Cookie", clearCookieHeader());
  res.status(200).json({ ok: true });
}
