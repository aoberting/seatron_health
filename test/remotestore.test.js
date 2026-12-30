import test from "node:test";
import assert from "node:assert/strict";
import { remoteStore } from "../app/remotestore.js";
const server = routes => { const calls = [], f = async (url, o = {}) => { const k = `${o.method || "GET"} ${url}`; calls.push([k, o.body && JSON.parse(o.body)]); const r = routes[k]; if (r instanceof Error) throw r; const [status, data, error = null] = r; return { ok: status < 300, status, json: async () => ({ data, error }) }; }; return { f, calls }; };
const watch = col => { const seen = []; col.onSnapshot(q => seen.push(q.docs.map(d => [d.id, d.data()]))); return seen; };
const A = { id: "a", at: "1", demo: false, ai: "", state: {} }, { id: _, ...DATA } = A;

test("angemeldet: Fälle laden, speichern und löschen", async () => {
  const { f, calls } = server({ "GET api/me": [200, { login: "anna" }], "GET api/cases": [200, [A]], "PUT api/cases/b": [200, { ...A, id: "b" }], "DELETE api/cases/a": [204] }), s = remoteStore(f);
  assert.equal(await s.me(), "anna"); const seen = watch(s.col); await s.load();
  await s.col.doc("b").set(DATA); await s.col.doc("a").delete();
  assert.deepEqual(seen.map(l => l.map(x => x[0])), [[], ["a"], ["a", "b"], ["b"]]); assert.deepEqual(seen[1][0][1], DATA); assert.deepEqual(calls[2], ["PUT api/cases/b", DATA]);
});
test("nicht angemeldet ist kein Fehler", async () => assert.equal(await remoteStore(server({ "GET api/me": [401, null, "Bitte anmelden."] }).f).me(), null));
test("Serverfehler und fehlende Verbindung haben lesbare Meldungen", async () => {
  await assert.rejects(remoteStore(server({ "GET api/me": [500, null, "Der Server hat einen Fehler."] }).f).me(), /Der Server hat einen Fehler/);
  await assert.rejects(remoteStore(server({ "GET api/me": new TypeError("fetch") }).f).me(), /Keine Verbindung zum Server/);
});
test("abgelaufene Sitzung meldet sich und leert die Liste", async () => {
  let out = 0; const s = remoteStore(server({ "GET api/cases": [200, [A]], "PUT api/cases/a": [401, null, "Bitte anmelden."] }).f, () => out++), seen = watch(s.col);
  await s.load(); await assert.rejects(s.col.doc("a").set(DATA), /Bitte anmelden/); assert.equal(out, 1); assert.deepEqual(seen.at(-1), []);
});
test("falsches Passwort zeigt die Meldung des Servers und gilt nicht als Abmeldung", async () => {
  let out = 0; const s = remoteStore(server({ "POST api/login": [401, null, "Name oder Passwort stimmt nicht."] }).f, () => out++);
  await assert.rejects(s.login("anna", "x"), /Name oder Passwort/); assert.equal(out, 0);
});
test("Anmelden und Abmelden", async () => {
  const { f } = server({ "POST api/login": [200, { login: "anna" }], "GET api/cases": [200, [A]], "POST api/logout": [204] }), s = remoteStore(f), seen = watch(s.col);
  assert.equal(await s.login("anna", "pw"), "anna"); await s.load(); await s.logout(); assert.deepEqual(seen.at(-1), []);
});
