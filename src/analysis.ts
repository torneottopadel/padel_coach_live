import { catalog, variants, type Hit } from "./model";
const known = new Set(
  catalog.flatMap((n) => [n, ...variants(n).map((v) => n + " · " + v)]),
);
export async function analyze(hits: Hit[], key: string) {
  const grouped = new Map<string, number>();
  for (const h of hits) {
    const group = JSON.stringify([
      h.p + 1,
      h.z,
      h.c,
      known.has(h.shot) ? h.shot : h.shot ? "Personalizzato" : "Non indicato",
    ]);
    grouped.set(group, (grouped.get(group) || 0) + 1);
  }
  const rows = Array.from(grouped, ([k, n]) => [...JSON.parse(k), n]);
  if (!navigator.onLine) throw Error("Dispositivo offline");
  const res = await fetch("/api/analysis", {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: "Bearer " + key.trim(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ rows }),
    signal: AbortSignal.timeout(24000),
  });
  if (!res.ok)
    throw Error(
      [400, 401].includes(res.status)
        ? "Verifica la chiave API"
        : res.status === 429
          ? "Limite API raggiunto"
          : "Servizio IA non disponibile",
    );
  const data = await res.json();
  if (typeof data.text !== "string" || !data.text.trim())
    throw Error("Nessuna analisi ricevuta");
  return data.text;
}
