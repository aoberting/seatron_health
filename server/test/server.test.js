// Braucht ein leeres Postgres: TEST_DATABASE_URL. Ohne diese Angabe schlagen die Tests absichtlich fehl.
import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { migrate } from "../db.js";
import { build } from "../app.js";
import { addUser, hashPassword, setPassword, verifyPassword } from "../auth.js";
import { emptyState, sampleRecording } from "../../app/engine.js";
import { RULES_VERSION } from "../../app/rules/registry.js";

const url = process.env.TEST_DATABASE_URL; if (!url) throw new Error("TEST_DATABASE_URL fehlt");
if (!/test/.test(new URL(url).pathname)) throw new Error("Die Testdatenbank muss „test“ im Namen tragen");
const PW = "ein langes Testpasswort"; let pool, app, hash;
const open = (o = {}) => build({ pool, secure: false, loginMax: 100, ...o });
before(async () => { pool = new pg.Pool({ connectionString: url }); await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public"); await migrate(pool); hash = await hashPassword(PW); app = await open(); });
beforeEach(async () => { await pool.query("TRUNCATE users CASCADE"); await pool.query("INSERT INTO users (login, password_hash) VALUES ('anna', $1), ('ben', $1)", [hash]); });
after(async () => { await app.close(); await pool.end(); });

const HOST = { host: "boot.test", origin: "http://boot.test" };
const login = async (user = "anna", password = PW, a = app) => a.inject({ method: "POST", url: "/api/login", headers: HOST, payload: { login: user, password } });
const as = async user => { const r = await login(user), c = r.cookies[0]; return (method, url, payload, headers = {}) => app.inject({ method, url, payload, headers: { ...HOST, cookie: `${c.name}=${c.value}`, ...headers } }); };
const doc = (o = {}, extra = {}) => ({ at: "2026-12-30T10:00:00.000Z", demo: false, ai: "", state: { ...emptyState(), ...o }, ...extra });

test("Migration läuft ein zweites Mal ohne Änderung", async () => {
  await migrate(pool); assert.equal((await pool.query("SELECT count(*)::int n FROM schema_migrations")).rows[0].n, 1);
});
test("Passwörter werden gesalzen gespeichert und geprüft", async () => {
  const a = await hashPassword(PW), b = await hashPassword(PW);
  assert.notEqual(a, b); assert.ok(!a.includes(PW)); assert.equal(await verifyPassword(PW, a), true); assert.equal(await verifyPassword("falsch", a), false);
});
test("kurze Passwörter und ungültige Namen werden abgelehnt", async () => {
  await assert.rejects(addUser(pool, "carla", "kurz"), /12 bis 200 Zeichen/); await assert.rejects(addUser(pool, "a b", PW), /Name/); await assert.rejects(addUser(pool, "Anna", PW), /gibt es schon/);
});
test("Anmeldung setzt ein geschütztes Cookie, die Datenbank kennt nur den Hash", async () => {
  const r = await login("Anna"); assert.equal(r.statusCode, 200);
  const c = r.cookies[0]; assert.equal(c.httpOnly, true); assert.equal(c.sameSite, "Strict");
  const { rows } = await pool.query("SELECT encode(token_hash, 'hex') h FROM sessions"); assert.equal(rows.length, 1); assert.notEqual(rows[0].h, c.value);
});
test("Secure-Cookie ist der Standard", async () => {
  const a = await build({ pool, loginMax: 100 }), r = await a.inject({ method: "POST", url: "/api/login", headers: { host: "boot.test", origin: "https://boot.test" }, payload: { login: "anna", password: PW } });
  assert.equal(r.cookies[0].secure, true); await a.close();
});
test("falsches Passwort und unbekannter Name geben dieselbe Antwort", async () => {
  const a = await login("anna", "falsches Passwort"), b = await login("niemand", PW);
  assert.equal(a.statusCode, 401); assert.equal(b.statusCode, 401); assert.equal(a.body, b.body);
});
test("zu viele Anmeldeversuche werden gebremst", async () => {
  const a = await open({ loginMax: 2 }); await login("anna", "x", a); await login("anna", "x", a);
  assert.equal((await login("anna", PW, a)).statusCode, 429); await a.close();
});
test("ohne Anmeldung kein Zugriff auf Fälle", async () => {
  for (const [method, path] of [["GET", ""], ["PUT", "/" + randomUUID()], ["DELETE", "/" + randomUUID()]])
    assert.equal((await app.inject({ method, url: "/api/cases" + path, headers: HOST, payload: method === "PUT" ? doc() : undefined })).statusCode, 401);
});
test("abgelaufene Sitzung und Abmeldung sperren den Zugriff", async () => {
  const a = await as("anna"); await pool.query("UPDATE sessions SET expires_at = now() - interval '1 s'"); assert.equal((await a("GET", "/api/cases")).statusCode, 401);
  const b = await as("anna"); assert.equal((await b("POST", "/api/logout")).statusCode, 204); assert.equal((await b("GET", "/api/cases")).statusCode, 401);
});
test("neues Passwort beendet alle Sitzungen", async () => {
  const a = await as("anna"); await setPassword(pool, "anna", "ein anderes Passwort"); assert.equal((await a("GET", "/api/me")).statusCode, 401); assert.equal((await login("anna", "ein anderes Passwort")).statusCode, 200);
});
test("Schreiben von fremden Seiten wird abgelehnt", async () => {
  const a = await as("anna"), id = randomUUID();
  assert.equal((await a("PUT", "/api/cases/" + id, doc(), { origin: "https://fremd.test" })).statusCode, 403);
  assert.equal((await a("DELETE", "/api/cases/" + id, undefined, { origin: "null" })).statusCode, 403);
  assert.equal((await app.inject({ method: "POST", url: "/api/login", headers: { host: "boot.test" }, payload: { login: "anna", password: PW } })).statusCode, 403);
});
test("Fall speichern, ändern, lesen und löschen", async () => {
  const a = await as("anna"), id = randomUUID();
  assert.equal((await a("PUT", "/api/cases/" + id, doc({ temp: "95" }))).statusCode, 200);
  await a("PUT", "/api/cases/" + id, doc({ temp: "75", note: "erledigt" }));
  const l = (await a("GET", "/api/cases")).json().data; assert.equal(l.length, 1); assert.equal(l[0].state.note, "erledigt"); assert.equal(l[0].at, "2026-12-30T10:00:00.000Z");
  assert.equal((await a("DELETE", "/api/cases/" + id)).statusCode, 204); assert.equal((await a("GET", "/api/cases")).json().data.length, 0);
});
test("niemand sieht, ändert oder löscht fremde Fälle", async () => {
  const a = await as("anna"), b = await as("ben"), id = randomUUID(); await a("PUT", "/api/cases/" + id, doc({ note: "von anna" }));
  assert.equal((await b("GET", "/api/cases")).json().data.length, 0); await b("DELETE", "/api/cases/" + id); await b("PUT", "/api/cases/" + id, doc({ note: "von ben" }));
  assert.equal((await a("GET", "/api/cases")).json().data[0].state.note, "von anna");
});
test("Server leitet Auswertungsspalten selbst ab und verwirft unbekannte Felder", async () => {
  const a = await as("anna"); await a("PUT", "/api/cases/" + randomUUID(), doc({ codes: "P0524 0107", gen: "f", boese: "<script>", motor: "vp-50gxi", level: "ok" }));
  const r = (await pool.query("SELECT * FROM cases")).rows[0];
  assert.deepEqual([r.motor, r.gen, r.level, r.codes, r.rules_version], ["vp-50gxi", "f", "stop", ["0524", "0107"], RULES_VERSION]); assert.ok(r.top_cause); assert.equal(r.state.boese, undefined);
});
test("Beispielaufzeichnung passt in einen Fall", async () => {
  const a = await as("anna"), rec = sampleRecording(); assert.equal((await a("PUT", "/api/cases/" + randomUUID(), doc({ rec }))).statusCode, 200);
  assert.equal((await a("GET", "/api/cases")).json().data[0].state.rec.points.length, rec.points.length);
});
test("ungültige Fälle werden mit Grund abgelehnt", async () => {
  const a = await as("anna"), id = randomUUID();
  for (const [path, body, code] of [["keine-uuid", doc(), 400], [id, { ...doc(), at: "gestern" }, 400], [id, { at: doc().at, demo: false, ai: "" }, 400], [id, { ...doc(), ai: "x".repeat(20001) }, 400], [id, doc({ note: "x".repeat(2e6) }), 413], [id, doc({ note: "null\u0000zeichen" }), 200]])
    assert.equal((await a("PUT", "/api/cases/" + path, body)).statusCode, code, path + code);
});
test("Fallzahl je Konto ist begrenzt, vorhandene Fälle bleiben änderbar", async () => {
  const s = await open({ maxCases: 1 }), c = (await login("anna", PW, s)).cookies[0], put = id => s.inject({ method: "PUT", url: "/api/cases/" + id, headers: { ...HOST, cookie: `${c.name}=${c.value}` }, payload: doc() }), id = randomUUID();
  assert.equal((await put(id)).statusCode, 200); assert.equal((await put(randomUUID())).statusCode, 409); assert.equal((await put(id)).statusCode, 200); await s.close();
});
test("Fehler der Datenbank verraten keine Einzelheiten", async () => {
  const bad = { query: async () => { throw new Error("geheim: password=abc"); } }, a = await build({ pool: bad, secure: false, log: false });
  const h = await a.inject({ url: "/api/health" }); assert.equal(h.statusCode, 503); assert.doesNotMatch(h.body, /geheim/);
  const r = await login("anna", PW, a); assert.equal(r.statusCode, 500); assert.doesNotMatch(r.body, /geheim/); await a.close();
});
test("Oberfläche wird mit Serverkennung und Schutzkopfzeilen ausgeliefert", async () => {
  const r = await app.inject({ url: "/" }); assert.equal(r.statusCode, 200); assert.match(r.body, /<html lang="de" data-backend="api">/); assert.match(r.headers["content-security-policy"], /default-src 'none'/);
  assert.equal((await app.inject({ url: "/engine.js" })).statusCode, 200); assert.equal((await app.inject({ url: "/regeln.html" })).statusCode, 200);
  for (const p of ["/../server/app.js", "/%2e%2e/server/app.js", "/.env"]) assert.equal((await app.inject({ url: p })).statusCode, 404, p);
  assert.equal((await app.inject({ url: "/api/nichts" })).json().error, "Nicht gefunden.");
});
