/** Minimal JSON fetch helpers against the cookie-protected /api endpoints. */

/** Thrown when the server rejects a data call because the session ended. */
export class CloudAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CloudAuthError";
  }
}

async function request<T>(
  method: "GET" | "POST",
  path: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: "same-origin",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) throw new CloudAuthError("Sign in required.");
  const json = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(json.error ?? "Cloud request failed.");
  return json as T;
}

export function apiGet<T>(query: Record<string, string | undefined>): Promise<T> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, value);
  }
  return request<T>("GET", `/data?${params.toString()}`);
}

export function apiPost<T>(body: unknown): Promise<T> {
  return request<T>("POST", "/data", body);
}
