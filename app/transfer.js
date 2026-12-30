// Fälle als Datei mitnehmen, etwa vom Klickdummy auf den eigenen Server.
import { clean } from "./state.js";
const FORMAT = "antriebsdiagnose.cases", UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const exportCases = docs => JSON.stringify({ format: FORMAT, version: 1, cases: [...docs].map(([id, d]) => ({ id, at: d.at, demo: d.demo === true, ai: d.ai || "", state: d.state })) });

export function parseCases(text) {
  let f; try { f = JSON.parse(text); } catch { f = null; }
  if (f?.format !== FORMAT || f.version !== 1 || !Array.isArray(f.cases)) throw new Error("Die Datei enthält keine Fälle aus der Antriebsdiagnose.");
  const cases = f.cases.filter(c => c && typeof c === "object" && typeof c.at === "string" && !isNaN(Date.parse(c.at)) && c.state && typeof c.state === "object")
    .map(c => ({ id: UUID.test(c.id) ? c.id : crypto.randomUUID(), at: new Date(c.at).toISOString(), demo: c.demo === true, ai: typeof c.ai === "string" ? c.ai.slice(0, 20000) : "", state: clean(c.state) }));
  return { cases, bad: f.cases.length - cases.length };
}
// Vorhandene Fälle werden nur durch einen neueren Stand ersetzt.
export async function importCases(cases, have, col) {
  const n = { added: 0, updated: 0, skipped: 0, failed: 0 };
  for (const { id, ...d } of cases) {
    const old = have.get(id); if (old && old.at >= d.at) { n.skipped++; continue; }
    try { await col.doc(id).set(d); n[old ? "updated" : "added"]++; } catch { n.failed++; }
  }
  return n;
}
