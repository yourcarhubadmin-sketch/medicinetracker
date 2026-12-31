import type { VercelRequest, VercelResponse } from "@vercel/node";
import { readSessionCookie, verifySessionToken } from "./_lib/auth";

/** GET /api/session -> { authenticated, username? } */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const user = verifySessionToken(readSessionCookie(req.headers.cookie));
  res.status(200).json({
    authenticated: user !== null,
    username: user?.username,
  });
}
