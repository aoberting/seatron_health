import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../app/engine.js";

const run = (o = {}) => E.diagnose({ ...E.emptyState(), ...o });
const level = o => run(o).verdict.level;
const csv = (head, row, n = 30) => E.parseRecording([head, ...Array.from({ length: n }, (_, t) => row(t))].join("\n"));

/* ---------- Bestehendes Verhalten ---------- */
test("Regelumfang entspricht der Designübergabe", () => {
  assert.deepEqual([E.CAUSES.length, Object.keys(E.CHECKS).length, Object.keys(E.CODES).length, Object.keys(E.PLACES).length], [42, 23, 98, 31]);
});
test("alle Verweise der Ursachen zeigen auf vorhandene Prüfungen, Beobachtungen und Stellen", () => {
  for (const c of E.CAUSES) {
    assert.ok(E.PLACES[E.placeOfCause(c)], c.id);
    for (const k in c.chk) assert.ok(E.CHECKS[k], `${c.id}: ${k}`);
    for (const k in c.sym) assert.ok(E.SYMPTOMS[k], `${c.id}: ${k}`);
  }
});
test("leerer Fall bleibt bereit", () => assert.equal(level(), "none"));
test("Kühlmittelgrenzen: normal, Warnung und Abstellen", () => {
  assert.equal(level({ temp: "75" }), "ok");
  assert.equal(level({ temp: "82" }), "warn");
  assert.equal(level({ temp: "92" }), "stop");
});
test("Zweikreiskühlung hat eigene Kühlmittelgrenzen", () => {
  assert.equal(level({ temp: "95", cooling: "closed" }), "ok");
  assert.equal(level({ temp: "106", cooling: "closed" }), "stop");
});
test("Öldruck unter dem Handbuchwert wird ab 2.000 U/min erkannt", () => {
  assert.equal(level({ rpm: "3000", oil: "1,1" }), "warn");
  assert.equal(level({ rpm: "3000", oil: "0,5" }), "stop");
});
test("Code 0524 führt bei GXi-F und unbekannter Ausführung zum Abstellen", () => {
  assert.equal(level({ codes: "0524", gen: "f" }), "stop");
  assert.equal(level({ codes: "P0524" }), "stop");
});
test("Gefahr geht jeder anderen Einstufung vor", () => {
  const v = run({ dangers: ["benzin"], temp: "75" }).verdict;
  assert.deepEqual([v.level, v.title], ["stop", "Nicht starten"]);
});
test("Prüfergebnis schließt eine Ursache aus", () => {
  const r = run({ symptoms: ["heiss"], checks: { einlass: "ok" } });
  assert.ok(r.cleared.some(c => c.id === "einlass"));
  assert.ok(!r.causes.some(c => c.id === "einlass"));
});
test("Beispielfahrt führt zum Wassereinlass", () => {
  const s = { ...E.emptyState(), rec: E.sampleRecording() }, r = E.diagnose(s);
  assert.equal(r.verdict.level, "stop");
  assert.equal(E.placesOf(s, r)[0].id, "intake");
});
test("CSV rechnet Fahrenheit und psi um", () => {
  const p = csv("time;rpm;coolant temp F;oil pressure psi;volt", t => `${t};3000;167;45;14,1`).points[0];
  assert.equal(p.temp, 75); assert.equal(p.oil, 3.1);
});
test("NMEA-2000-Mitschnitt liefert Drehzahl und Motordaten", () => {
  const hex = b => b.map(x => x.toString(16).padStart(2, "0")).join(""), le = v => [v & 255, v >> 8];
  const fast = [0, ...le(3100), 255, 255, ...le(34815), ...le(1410), ...Array(17).fill(0)]; // 3,1 bar, 75 °C, 14,1 V
  const frames = [[0, fast.length, ...fast.slice(0, 6)], [1, ...fast.slice(6, 13)], [2, ...fast.slice(13, 20)], [3, ...fast.slice(20)]];
  const speed = hex([0, ...le(3000 / 0.25), 255, 255, 255, 255, 255]), lines = [];
  for (let t = 0; t < 10; t++) lines.push(`(${t}.0) can0 09F20000#${speed}`, ...frames.map((f, i) => `(${t}.${i + 1}) can0 09F20100#${hex(f)}`));
  const r = E.parseRecording(lines.join("\n"));
  assert.equal(r.kind, "NMEA 2000"); assert.equal(r.points[0].rpm, 3000); assert.deepEqual([r.points[0].oil, r.points[0].temp, r.points[0].volt], [3.1, 75, 14.1]);
});
test("unlesbare Aufzeichnungen werden mit Grund abgelehnt", () => {
  assert.throws(() => E.parseRecording("nur eine Zeile"), /keine auswertbaren Zeilen/);
  assert.throws(() => E.parseRecording("rpm;temp\n1;2"), /Zeitspalte/);
  assert.throws(() => E.parseRecording("zeit;foo\n1;2"), /Messspalte/);
});

/* ---------- Keine falsche Entwarnung ---------- */
const UNKNOWN = {
  "Öldruck 0 bar ohne Drehzahl": { oil: "0" },
  "Spannung 12,8 V ohne Drehzahl": { volt: "12,8" },
  "niedriger Öldruck unter 2.000 U/min ohne Handbuchwert": { rpm: "1900", oil: "0,2" },
  "Öldruck bei Anlassdrehzahl": { rpm: "200", oil: "0,5" },
  "Code 0524 bei GXi-E mit normaler Temperatur": { codes: "0524", gen: "e", temp: "75" },
  "Code 0524 bei GXi-E ohne Messwert": { codes: "0524", gen: "e" },
  "Code 0524 bei MerCruiser": { codes: "0524", motor: "45-250", temp: "65" },
  "unbekannter Code": { codes: "9999", temp: "75" },
  "zweistelliger Code": { codes: "14", temp: "75" },
  "Tippfehler im Öldruck": { temp: "75", oil: "abc" },
  "unmögliche Temperatur nach oben": { temp: "750" },
  "unmögliche Temperatur nach unten": { temp: "-40" },
};
for (const [name, o] of Object.entries(UNKNOWN)) test(`nicht beurteilbar: ${name}`, () => {
  const r = run(o);
  assert.equal(r.verdict.level, "unknown");
  assert.ok(r.gaps.length > 0);
  assert.ok(r.verdict.text.includes(r.gaps[0].text));
});
test("Spannung außerhalb jedes erwarteten Bereichs fällt auch ohne Drehzahl auf", () => {
  assert.equal(level({ volt: "9" }), "warn");
  assert.equal(level({ volt: "16" }), "warn");
});
test("ein kritischer Befund wird durch eine Lücke nicht abgeschwächt", () => {
  const r = run({ temp: "95", oil: "abc" });
  assert.equal(r.verdict.level, "stop"); assert.equal(r.gaps.length, 1);
});
test("Lücken bleiben auch bei Warnung sichtbar", () => {
  const r = run({ temp: "84", oil: "0" });
  assert.equal(r.verdict.level, "warn"); assert.ok(r.verdict.text.includes("Nicht beurteilt"));
});
test("vollständige normale Werte bleiben unauffällig", () => {
  const r = run({ rpm: "3000", temp: "75", oil: "3", volt: "14,1" });
  assert.equal(r.verdict.level, "ok"); assert.equal(r.gaps.length, 0);
});
test("Unauffällig nennt die nicht eingetragenen Werte", () => {
  assert.match(run({ temp: "75" }).verdict.text, /Nicht eingetragen: .*Öldruck/);
});
test("Motor aus: kein Öldruck ist normal", () => assert.equal(level({ rpm: "0", oil: "0", volt: "12,8" }), "ok"));
test("verneinte Codeeingabe ist keine Lücke", () => assert.equal(level({ temp: "75", codes: "keine" }), "ok"));

test("Aufzeichnung mit Öldruck, aber ohne Drehzahl ist nicht beurteilbar", () => {
  const rec = csv("zeit;temp;öldruck", t => `${t};75;0`);
  assert.equal(level({ rec }), "unknown");
});
test("Aufzeichnung mit unmöglichen Werten ist nicht beurteilbar und löst keinen Befund aus", () => {
  const r = run({ rec: csv("zeit;rpm;temp", t => `${t};3000;-40`) });
  assert.equal(r.verdict.level, "unknown"); assert.equal(r.findings.length, 0);
});
test("kurzer Anlassvorgang macht eine normale Aufzeichnung nicht unbeurteilbar", () => {
  const rec = csv("zeit;rpm;temp;öldruck;volt", t => t < 3 ? `${t};200;70;0,3;10` : `${t};3000;75;3;14`);
  assert.equal(level({ rec }), "ok");
});
test("leicht negativer Öldruck durch Sensorrauschen zählt als fehlender Druck", () => {
  assert.equal(level({ rpm: "3000", oil: "-0,02" }), "stop");
});

/* ---------- Rat bei stehendem Motor ---------- */
test("schwache Batterie bei stehendem Motor: laden statt Hafen ansteuern", () => {
  const v = run({ rpm: "0", volt: "12,1" }).verdict;
  assert.deepEqual([v.level, v.title], ["warn", "Batterie laden und prüfen"]);
  assert.doesNotMatch(v.text, /Hafen ansteuern|Gas/);
});
test("anderer Befund bei stehendem Motor: kein Rat zum Weiterfahren", () => {
  const v = run({ rpm: "0", temp: "84" }).verdict;
  assert.equal(v.level, "warn"); assert.doesNotMatch(v.text, /Hafen ansteuern|Leerlauf/); assert.match(v.text, /steht/);
});
test("bei laufendem Motor bleibt der Rat zum Hafen", () => assert.match(run({ rpm: "3000", volt: "12,9" }).verdict.text, /Hafen ansteuern/));
