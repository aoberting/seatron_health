import test from "node:test";
import assert from "node:assert/strict";
import { emptyState } from "../app/engine.js";
import { exportCases, parseCases, importCases } from "../app/transfer.js";
const id = "11111111-1111-4111-8111-111111111111", at = "2026-12-30T10:00:00.000Z";
const kase = (o = {}) => ({ at, demo: false, ai: "", state: { ...emptyState(), note: "x" }, ...o });

test("exportierte Fälle lassen sich unverändert wieder einlesen", () => {
  assert.deepEqual(parseCases(exportCases(new Map([[id, kase()]]))), { cases: [{ id, ...kase() }], bad: 0 });
});
test("fremde und kaputte Dateien werden mit Grund abgelehnt", () => {
  for (const t of ["{", "[]", "null", '{"format":"anderes","cases":[]}', '{"format":"antriebsdiagnose.cases","version":2,"cases":[]}', '{"format":"antriebsdiagnose.cases","version":1}']) assert.throws(() => parseCases(t), /keine Fälle aus der Antriebsdiagnose/, t);
});
test("unlesbare Fälle werden gezählt, ungültige Kennungen ersetzt, Inhalte geprüft", () => {
  const raw = JSON.stringify({ format: "antriebsdiagnose.cases", version: 1, cases: [{ id: "alt", ...kase({ ai: 5, demo: "ja" }), state: { note: "x", boese: 1 } }, { id, at: "gestern", state: {} }, null, { id, at }] });
  const r = parseCases(raw); assert.equal(r.bad, 3); assert.equal(r.cases.length, 1); assert.match(r.cases[0].id, /^[0-9a-f-]{36}$/); assert.deepEqual([r.cases[0].ai, r.cases[0].demo, r.cases[0].state.boese], ["", false, undefined]);
});
test("Import überschreibt nur ältere Fälle und zählt Fehlschläge", async () => {
  const saved = [], col = { doc: i => ({ set: async d => { if (i.startsWith("3")) throw new Error("voll"); saved.push([i, d.at]); } }) };
  const later = "2026-12-31T10:00:00.000Z", b = "22222222-2222-4222-8222-222222222222", c = "33333333-3333-4333-8333-333333333333";
  const have = new Map([[id, kase({ at: later })], [b, kase()]]);
  const r = await importCases([{ id, ...kase() }, { id: b, ...kase({ at: later }) }, { id: c, ...kase() }], have, col);
  assert.deepEqual(r, { added: 0, updated: 1, skipped: 1, failed: 1 }); assert.deepEqual(saved, [[b, later]]);
});
