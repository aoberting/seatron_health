import test from "node:test";
import assert from "node:assert/strict";
import { localCases } from "../app/localstore.js";

const memory = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const watch = col => { const seen = []; col.onSnapshot(q => seen.push(q.docs.map(d => [d.id, d.data()]))); return seen; };

test("gespeicherte Fälle erscheinen und bleiben nach Neuladen erhalten", async () => {
  const storage = memory(), col = localCases(storage), seen = watch(col);
  await col.doc("a").set({ at: "1" });
  assert.deepEqual(seen, [[], [["a", { at: "1" }]]]);
  assert.deepEqual(watch(localCases(storage))[0], [["a", { at: "1" }]]);
});
test("Löschen entfernt nur den gewählten Fall", async () => {
  const col = localCases(memory()); await col.doc("a").set({ n: 1 }); await col.doc("b").set({ n: 2 }); await col.doc("a").delete();
  assert.deepEqual(watch(col)[0], [["b", { n: 2 }]]);
});
test("beschädigter Speicher führt zu einer leeren Liste", () => assert.deepEqual(watch(localCases(memory({ "antriebsdiagnose.cases.v1": "{kaputt" })))[0], []));
test("voller Speicher wird als Fehler gemeldet", async () => {
  const col = localCases({ getItem: () => null, setItem: () => { throw new Error("voll"); } });
  await assert.rejects(col.doc("a").set({}), /voll/);
});
