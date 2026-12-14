/** Browser → API. The session lives in an httpOnly cookie; X-VV-Client proves the request came from this site. */
export async function call<T>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch("/api" + path, { method, headers: { "Content-Type": "application/json", "X-VV-Client": "1" }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new Error("You seem to be offline. Please check your connection and try again.");
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error ?? "Something went wrong on our side. Please try again."), { status: r.status });
  return d as T;
}
