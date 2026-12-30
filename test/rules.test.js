import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../app/engine.js";
import { SOURCES } from "../app/rules/sources.js";
import { LIMITS } from "../app/rules/limits.js";
import { REVIEWS } from "../app/rules/reviews.js";
import { RULES, ruleOf, statusOf, fingerprint, basis, summary } from "../app/rules/registry.js";

const run = (o = {}) => E.diagnose({ ...E.emptyState(), ...o });
const flag = (o, f) => run(o).findings.find(x => x.flag === f);

/* ---------- Spannung: eine Grenze, überall gleich ---------- */
test("Ruhespannung: Befund und Prüffrage nutzen dieselbe Grenze von 12,4 V", () => {
  assert.equal(LIMITS["volt.rest"].value, 12.4);
  assert.match(E.CHECKS.ruhespannung.q, /12,4 V/);
  assert.ok(flag({ rpm: "0", volt: "12,3" }, "volt_ruhe"));
  assert.equal(flag({ rpm: "0", volt: "12,4" }, "volt_ruhe"), undefined);
});
test("Ladespannung: Befund und Prüffrage nutzen dieselbe Grenze von 13,5 V", () => {
  assert.equal(LIMITS["volt.charge"].value, 13.5);
  assert.match(E.CHECKS.ladespannung.q, /13,5 V/);
  assert.ok(flag({ rpm: "3000", volt: "13,4" }, "volt_lo"));
  assert.equal(flag({ rpm: "3000", volt: "13,5" }, "volt_lo"), undefined);
});
test("ohne Drehzahl gilt unter der Ruhegrenze eine Warnung, darüber eine Lücke", () => {
  assert.equal(run({ volt: "12,3" }).verdict.level, "warn");
  assert.equal(run({ volt: "12,4" }).verdict.level, "unknown");
});

/* ---------- Herkunft ---------- */
test("jede Regel hat eindeutige Kennung, bekannte Quelle und lesbaren Inhalt", () => {
  assert.equal(new Set(RULES.map(r => r.id)).size, RULES.length);
  for (const r of RULES) { assert.ok(SOURCES[r.source], r.id); assert.ok(r.group && r.name && r.text, r.id); assert.doesNotMatch(r.text, /undefined|NaN|\[object/, r.id); }
});
test("Verzeichnis enthält alle Grenzwerte, Codes, Ursachen, Prüfungen und Warntöne", () => {
  const ids = new Set(RULES.map(r => r.id)), need = [...Object.keys(LIMITS), ...Object.keys(E.CODES).map(k => "code." + k), ...E.CAUSES.map(c => "cause." + c.id),
    ...Object.keys(E.CHECKS).map(k => "check." + k), ...Object.entries(E.HORNS).filter(([, h]) => h.maker).map(([k]) => "horn." + k)];
  for (const id of need) assert.ok(ids.has(id), id);
});
test("jeder Befund nennt seine Regel, außer Statusmeldungen des Motors", () => {
  const cases = [{ temp: "84" }, { temp: "95" }, { rpm: "3000", temp: "40" }, { rpm: "3000", oil: "1,1" }, { rpm: "3000", oil: "0,2" }, { rpm: "900", oil: "0" }, { rpm: "0", volt: "11" }, { volt: "11" }, { volt: "16" }, { rpm: "3000", volt: "12" },
    { rpm: "5400" }, { rpm: "4000", wot: true }, { horn: "vp_alarm" }, { codes: "0524" }, { rec: E.sampleRecording() },
    ...["45-200", "45-250", "62-300", "62-350"].flatMap(motor => [{ motor, rpm: "1200", oil: "0,5" }, { motor, rpm: "6000", temp: "90" }, { motor, rpm: "600", oil: "0,3" }, { motor, horn: "critical" }])];
  for (const c of cases) { const f = run(c).findings; assert.ok(f.length, JSON.stringify(c)); for (const x of f) assert.ok(ruleOf(x.rule), `${x.flag}: ${x.rule}`); }
});
test("Abschaltgrenzen gelten nie als Handbuchwert", () => {
  assert.equal(flag({ temp: "95" }, "temp_hi").src, "Prototyp");
  assert.equal(flag({ rpm: "3000", oil: "0,2" }, "oil_lo").src, "Prototyp");
  assert.equal(flag({ rpm: "3000", oil: "1,1" }, "oil_lo").src, "Handbuch");
});

/* ---------- Freigabe ---------- */
test("ohne Eintrag ist eine Regel nicht freigegeben", () => {
  assert.equal(statusOf("volt.rest", {}), "open");
  assert.match(basis({ rule: "volt.rest" }, {}), /Projektvorgabe.*nicht freigegeben/);
});
test("eine Freigabe gilt nur für den geprüften Inhalt", () => {
  const r = ruleOf("volt.rest"), ok = { "volt.rest": { by: "Prüfer", on: "2027-01-10", print: fingerprint(r) } };
  assert.equal(statusOf("volt.rest", ok), "approved");
  assert.match(basis({ rule: "volt.rest" }, ok), /freigegeben am 10\.01\.2027/);
  assert.notEqual(fingerprint({ ...r, text: r.text + "x" }), fingerprint(r));
  assert.equal(statusOf("volt.rest", { "volt.rest": { ...ok["volt.rest"], print: "alt" } }), "stale");
});
test("unvollständige Freigaben zählen nicht", () => {
  const print = fingerprint(ruleOf("volt.rest"));
  for (const e of [{ print }, { by: "Prüfer", print }, { on: "2027-01-10", print }]) assert.equal(statusOf("volt.rest", { "volt.rest": e }), "open");
});
test("hinterlegte Freigaben zeigen auf vorhandene, unveränderte Regeln", () => {
  for (const id in REVIEWS) { assert.ok(ruleOf(id), id); assert.equal(statusOf(id), "approved", id); }
});
test("Übersicht zählt Regeln und Freigaben", () => {
  const s = summary({}); assert.deepEqual([s.total, s.approved, s.open], [RULES.length, 0, RULES.length]);
});
test("Grenzwerte eines Herstellers nennen ihn im Namen", () => {
  assert.match(ruleOf("vp.temp.std.stop").name, /^Volvo Penta 5\.0 GXi, /);
  assert.match(ruleOf("mc.temp.std.stop").name, /^MerCruiser, /);
  assert.doesNotMatch(ruleOf("volt.rest").name, /Volvo|MerCruiser/);
});
