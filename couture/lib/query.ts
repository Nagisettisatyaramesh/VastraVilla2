export type Search = Record<string, string | string[] | undefined>;
const ALLOWED = ["q", "category", "fabric", "color", "occasion", "weave", "min", "max", "available", "sort", "page"];
export function toQuery(s: Search, extra: Record<string, string> = {}) {
  const q = new URLSearchParams(extra);
  for (const k of ALLOWED) if (s[k]) q.set(k, ([] as string[]).concat(s[k]!).join(","));
  q.sort();
  return q.toString();
}
