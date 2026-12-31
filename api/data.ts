import type { VercelRequest, VercelResponse } from "@vercel/node";
import { readSessionCookie, verifySessionToken } from "./_lib/auth";
import { isStore, storeMutate, storeQuery } from "./_lib/store";

/**
 * Cookie-protected data endpoint for the cloud web build.
 *
 * GET  /api/data?store=<store>&action=<action>&<params>
 * POST /api/data { store, op, row? | rows? | id? | medicineId? | key?, value? }
 *
 * Only whitelisted stores/actions are reachable (see api/_lib/store.ts), so
 * no arbitrary queries can be made from the browser.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const user = verifySessionToken(readSessionCookie(req.headers.cookie));
  if (!user) {
    res.status(401).json({ error: "Sign in required." });
    return;
  }

  try {
    if (req.method === "GET") {
      const store = String(req.query.store ?? "");
      const action = String(req.query.action ?? "");
      if (!isStore(store)) throw new Error("Unknown store.");
      const params: Record<string, string> = {};
      for (const key of ["action", "id", "medicineId", "occurrenceId", "date", "from", "to", "recordId", "key"]) {
        const value = req.query[key];
        if (typeof value === "string") params[key] = value;
      }
      const result = await storeQuery(store, action, params);
      res.status(200).json(result);
      return;
    }

    if (req.method === "POST") {
      const body = req.body as {
        store?: string;
        op?: string;
        row?: unknown;
        rows?: unknown[];
        id?: string;
        medicineId?: string;
        key?: string;
        value?: string;
      };
      const store = body.store ?? "";
      if (!isStore(store)) throw new Error("Unknown store.");
      await storeMutate(store, body.op ?? "", {
        row: body.row,
        rows: body.rows,
        id: body.id,
        medicineId: body.medicineId,
        key: body.key,
        value: body.value,
      });
      res.status(200).json({ ok: true });
      return;
    }

    res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    res.status(400).json({
      error: error instanceof Error ? error.message : "Request failed.",
    });
  }
}
