// Diagnoselogik ohne Oberfläche. Reine Funktionen, liest nur Daten und sendet nichts.
// Zahlen und Texte der Regeln stehen in rules/, Herkunft und Freigabe in rules/registry.js.
import { fmt as de, auto, num } from "./format.js";
import { LIMITS, MOTORS, VALUES, coolOf, isVP, lim } from "./rules/limits.js";
import { SOURCES } from "./rules/sources.js";
import { CODES, HORNS, STATUS_TEXT, STOP_STATUS, codesIn } from "./rules/signals.js";
import { CAUSES, CHECKS, DANGER_TEXT, FLUSH, STOP_SYMPTOMS, SYMPTOMS } from "./rules/causes.js";
import { median } from "./recording.js";

export { fmt, clock, num } from "./format.js";
export { MOTORS, COOLING, GENS, VALUES, coolOf, isVP } from "./rules/limits.js";
export { HORNS, hornsFor, CODES, codesIn, STATUS_TEXT } from "./rules/signals.js";
export { SYMPTOMS, DANGERS, CHECKS, CAUSES } from "./rules/causes.js";
export { PLACES, placeOfCause, placeOfFinding, placesOf } from "./rules/places.js";
export { parseRecording, sampleRecording, condense, decode, pgnOf } from "./recording.js";
export { basis, summary } from "./rules/registry.js";

export const CHARGE = lim("volt.charge");

// Mindestöldruck in bar. Unter 2000 U/min nennt Volvo Penta keinen Wert, dort gilt nur fehlender Druck als Befund.
export function oilMin(rpm, m = MOTORS["45-250"]) {
  const run = lim(`${m.maker}.oil.run`), [low, high] = lim("mc.oil.between");
  if (rpm >= high) return run;
  if (m.idleOil === null) return lim("vp.oil.idle");
  if (rpm <= low) return m.idleOil;
  return m.idleOil + (rpm - low) / (high - low) * (run - m.idleOil);
}
const oilRule = (rpm, m) => rpm >= 2000 ? `${m.maker}.oil.run` : m.idleOil === null ? "vp.oil.idle" : rpm <= 650 ? "mc.oil.idle" : "mc.oil.between";

// Befund zu einem Grenzwert. src nennt die Art der Quelle, rule den Eintrag im Verzeichnis.
const hit = (flag, key, level, rule, text) => ({ flag, key, level, rule, text, src: SOURCES[LIMITS[rule].source].kind });

function judgeTemp(p, s, run) {
  const cool = coolOf(s);
  if (p.temp >= cool.warn) { const stop = p.temp >= cool.stop; return [hit("temp_hi", "temp", stop ? "stop" : "warn", `${cool.id}.${stop ? "stop" : "warn"}`, `Kühlmittel ${de(p.temp)} °C, ${cool.ref}`)]; }
  if (run && p.rpm > 1500 && p.temp < cool.lo - lim("temp.cold")) return [hit("temp_lo", "temp", "warn", "temp.cold", `Kühlmittel nur ${de(p.temp)} °C unter Last, ${cool.ref}`)];
  return [];
}
function judgeOil(p, m) {
  const min = oilMin(p.rpm, m); if (p.oil >= min) return [];
  if (m.idleOil === null && p.rpm < 2000) return [hit("oil_lo", "oil", "stop", "vp.oil.idle", `Kaum Öldruck: ${de(p.oil, 2)} bar bei ${de(p.rpm)} U/min`)];
  const stop = p.oil < min * lim("oil.stop");
  return [hit("oil_lo", "oil", stop ? "stop" : "warn", stop ? "oil.stop" : oilRule(p.rpm, m), `Öldruck ${de(p.oil, 2)} bar bei ${de(p.rpm)} U/min, Richtwert mindestens ${de(min, 2)} bar`)];
}
function judgeVolt(p, run) {
  const rest = lim("volt.rest"), charge = lim("volt.charge"), v = `${de(p.volt, 1)} V`;
  if (p.volt > lim("volt.max")) return [hit("volt_hi", "volt", "warn", "volt.max", `Bordspannung ${v} ist zu hoch`)];
  if (run) return p.volt < charge ? [hit("volt_lo", "volt", "warn", "volt.charge", `Bordspannung ${v} bei laufendem Motor, Laden erwartet ab ${auto(charge)} V`)] : [];
  if (p.volt >= rest) return [];
  // Ohne Drehzahl ist eine Spannung unter der Ruhegrenze trotzdem auffällig: zu wenig für Ruhe und für laufenden Motor.
  if (p.rpm === undefined) return [hit("volt_ruhe", "volt", "warn", "volt.rest", `Bordspannung ${v} ist mit und ohne laufenden Motor zu niedrig`)];
  return p.rpm === 0 ? [hit("volt_ruhe", "volt", "warn", "volt.rest", `Ruhespannung ${v}, erwartet mindestens ${auto(rest)} V. Batterie laden und erneut messen`)] : [];
}
function judgeRpm(p, m, run) {
  const out = [], [lo, hi] = m.wot;
  if (p.rpm > (m.limit ?? hi)) out.push(hit("rpm_hi", "rpm", "warn", m.limit ? `${m.id}.limit` : `${m.id}.wot.max`, m.limit ? `${de(p.rpm)} U/min liegen über dem Drehzahlbegrenzer von ${de(m.limit)}` : `${de(p.rpm)} U/min liegen über dem Vollgasbereich bis ${de(hi)}`));
  if (run && p.wot && p.rpm < lo) out.push(hit("rpm_lo", "rpm", "warn", `${m.id}.wot.min`, `Vollgas erreicht nur ${de(p.rpm)} U/min, vorgesehen sind ${de(lo)} bis ${de(hi)}`));
  return out;
}
// Bewertet einen Messpunkt. Ergebnis: [{flag, level: "stop"|"warn", key, rule, text, src}]
export function judge(p, s) {
  const m = MOTORS[s.motor], has = k => typeof p[k] === "number" && isFinite(p[k]), run = has("rpm") && p.rpm > lim("rpm.run");
  return [...has("temp") ? judgeTemp(p, s, run) : [], ...has("oil") && run ? judgeOil(p, m) : [], ...has("volt") ? judgeVolt(p, run) : [], ...has("rpm") ? judgeRpm(p, m, run) : []];
}

/* ---------- Lücken: was sich nicht beurteilen lässt ---------- */
const KEYS = Object.keys(VALUES);
export const plausible = (k, v) => v >= VALUES[k].min && v <= VALUES[k].max;
// Fehlertext zu einem Eingabefeld, null bei leerem oder gültigem Feld.
export function inputIssue(k, raw) {
  if (!String(raw ?? "").trim()) return null;
  const v = num(raw), q = VALUES[k];
  if (v === null) return `${q.name}: Die Eingabe ist keine Zahl.`;
  return plausible(k, v) ? null : `${q.name}: ${de(v, v % 1 ? 1 : 0)} ${q.unit} ist nicht möglich, erwartet werden ${de(q.min, q.min % 1 ? 1 : 0)} bis ${de(q.max)}.`;
}

// Messwerte, für die der Bezug fehlt. Ergebnis: [{key, text}]
export function pointGaps(p, s) {
  const out = [], has = k => typeof p[k] === "number", m = MOTORS[s.motor], add = (key, text) => out.push({ key, text });
  const known = judge(p, s).map(f => f.key), cranking = p.rpm > 0 && p.rpm <= 500;
  if (has("oil") && !has("rpm")) add("oil_rpm", "Öldruck: Dazu fehlt die Drehzahl.");
  if (has("volt") && !has("rpm") && !known.includes("volt")) add("volt_rpm", "Bordspannung: Dazu fehlt die Drehzahl, bei stehendem Motor 0 eintragen.");
  if (cranking && (has("oil") || has("volt")) && !known.includes("volt")) add("crank", "Öldruck und Bordspannung: Unter 500 U/min gibt es dafür keinen Richtwert.");
  if (has("oil") && p.rpm > 500 && p.rpm < 2000 && m.idleOil === null && p.oil < lim("vp.oil.run") && !known.includes("oil")) add("oil_idle", `Öldruck ${de(p.oil, 2)} bar: Unter 2.000 U/min liegt für diesen Motor kein Handbuchwert vor.`);
  return out;
}

const splitPlausible = p => {
  const ok = { ...p }, bad = [];
  for (const k of KEYS) if (p[k] !== undefined && !plausible(k, p[k])) { delete ok[k]; bad.push(k); }
  return { ok, bad };
};
const cleanRecording = rec => rec && { ...rec, points: rec.points.map(p => splitPlausible(p).ok) };

function recordingGaps(raw, rec, s) {
  if (!raw) return [];
  const bad = new Set(raw.points.flatMap(p => splitPlausible(p).bad)), any = k => rec.points.some(p => p[k] !== undefined), out = [];
  for (const k of bad) out.push({ key: "rec_bad_" + k, text: `Aufzeichnung: ${VALUES[k].name} enthält unmögliche Werte, sie wurden nicht ausgewertet.` });
  if (!any("rpm")) for (const k of ["oil", "volt"]) if (any(k)) out.push({ key: "rec_rpm_" + k, text: `Aufzeichnung: ${VALUES[k].name} ist ohne Drehzahl nicht beurteilbar.` });
  // Kurze Lücken, etwa beim Anlassen, zählen wie Befunde erst ab 3 s.
  const last = {}; let n = 0, prev = null;
  for (const p of rec.points) {
    if (prev !== null && p.t - prev > Math.max(5, rec.step * 3)) { n = 0; for (const k of KEYS) delete last[k]; }
    prev = p.t;
    for (const k of KEYS) if (p[k] !== undefined) last[k] = p[k];
    const g = pointGaps(last, s).find(x => x.key === "oil_idle"); n = g ? n + 1 : 0;
    if (n * rec.step >= lim("rec.hold")) { out.push({ key: "rec_oil_idle", text: `Aufzeichnung: ${g.text}` }); break; }
  }
  return out;
}

const NO_CODE = /^(keine?r?|nein|ohne|-|–)\.?$/i;
export const codesKnown = s => isVP(s) && (s.gen === "f" || s.gen === "unknown");
function codeGaps(s) {
  const raw = String(s.codes || "").trim(); if (!raw || NO_CODE.test(raw)) return [];
  const got = codesIn(raw); if (!got.length) return [{ key: "codes", text: "Fehlercodes: In der Eingabe steht kein vierstelliger Code." }];
  const miss = codesKnown(s) ? got.filter(k => !CODES[k]) : got; if (!miss.length) return [];
  return [{ key: "codes", text: `Fehlercode ${miss.join(", ")}: ${codesKnown(s) ? "steht nicht im Codeverzeichnis." : "Für diesen Motor ist keine Codeliste hinterlegt."}` }];
}

// Wertet eine verdichtete Aufzeichnung aus. Ein Befund zählt erst ab 3 s Dauer.
export function judgeRecording(rec, s) {
  if (!rec) return [];
  const found = new Map(), streak = new Map(), last = {};
  let prev = null;
  for (const p of rec.points) {
    const gap = prev !== null && p.t - prev > Math.max(5, rec.step * 3);
    if (gap) { streak.clear(); for (const k in last) delete last[k]; }
    prev = p.t;
    // Werte kommen in getrennten Telegrammen: letzten Wert bis zur nächsten Lücke halten.
    for (const k of ["rpm", "temp", "oil", "volt"]) if (p[k] !== undefined) last[k] = p[k];
    const now = new Set();
    for (const f of judge(last, s)) {
      now.add(f.flag);
      const st = streak.get(f.flag) || { t: p.t, n: 0 }; st.n++; streak.set(f.flag, st);
      if (st.n * rec.step < lim("rec.hold")) continue;
      const v = last[f.key], old = found.get(f.flag);
      const worse = !old || (["temp_hi", "volt_hi", "rpm_hi"].includes(f.flag) ? v > old.v : f.level === "stop" && old.level !== "stop" || (f.level === old.level && v < old.v));
      if (worse) found.set(f.flag, { ...f, v, at: old ? old.at : st.t });
    }
    for (const k of [...streak.keys()]) if (!now.has(k)) streak.delete(k);
    for (const st of p.st || []) if (!found.has("st_" + st)) found.set("st_" + st, {
      flag: st, key: "st", at: p.t, src: "Statusmeldung", text: `Der Motor meldet: ${STATUS_TEXT[st]}`,
      level: STOP_STATUS.includes(st) ? "stop" : "warn" });
  }
  const pts = rec.points.filter(p => p.rpm !== undefined && p.temp !== undefined && p.rpm > 500);
  if (found.has("temp_hi")) {
    const hi = pts.filter(p => p.rpm > 2500), lo = pts.filter(p => p.rpm < 1500);
    if (hi.length > 5 && lo.length > 5 && Math.max(...hi.map(p => p.temp)) - median(lo.map(p => p.temp)) > lim("temp.load"))
      found.set("temp_last", { ...hit("temp_last", "temp", "warn", "temp.load", `Die Temperatur ist unter Last über ${lim("temp.load")} °C höher als im Leerlauf`), at: null });
  }
  return [...found.values()].map(f => ({ ...f, rec: true }));
}

export const emptyState = () => ({ motor: "vp-50gxi", gen: "unknown", cooling: "std", place: "see", hours: "", symptoms: [], rpm: "", temp: "", oil: "", volt: "", wot: false, horn: "none", dangers: [], codes: "", note: "", checks: {}, done: [], rec: null });

const ALIAS = { uebertemp: "temp_hi", oeldruck: "oil_lo", spannung: "volt_lo", drehzahl: "rpm_hi" };

export function diagnose(s) {
  const p = { wot: s.wot };
  for (const k of KEYS) if (!inputIssue(k, s[k])) { const v = num(s[k]); if (v !== null) p[k] = v; }
  const rec = cleanRecording(s.rec), findings = [...judge(p, s), ...judgeRecording(rec, s)];
  const gaps = [...KEYS.map(k => ({ key: k, text: inputIssue(k, s[k]) })).filter(g => g.text), ...pointGaps(p, s), ...codeGaps(s), ...recordingGaps(s.rec, rec, s)];
  const h = HORNS[s.horn]; if (h?.level) findings.push({ flag: h.flag || "horn", level: h.level, rule: "horn." + s.horn, text: h.text, src: "Handbuch" });
  if (codesKnown(s)) for (const k of codesIn(s.codes)) if (CODES[k]) findings.push({ flag: CODES[k].flag, level: CODES[k].level, rule: "code." + k, src: "Codeverzeichnis", text: `Code ${k}: ${CODES[k].t}${s.gen === "unknown" ? ", gültig für GXi-F" : ""}` });
  const flags = new Set(findings.flatMap(f => [f.flag, ALIAS[f.flag]].filter(Boolean)));

  const all = CAUSES.filter(x => !(x.id === "kuehlmittel" && s.cooling === "std")).map(x => {
    let score = 0; const why = [];
    for (const k of s.symptoms) if (x.sym[k]) { score += x.sym[k]; why.push(SYMPTOMS[k]); }
    for (const k in x.ev) if (flags.has(k)) { score += x.ev[k]; const f = findings.find(f => f.flag === k || ALIAS[f.flag] === k); if (f) why.push(f.text); }
    const open = score > 0; let proven = false, checked = false;
    for (const k in x.chk) {
      const a = s.checks[k]; if (a !== "ok" && a !== "bad") continue;
      const d = x.chk[k][a === "ok" ? 0 : 1];
      if (open || d >= 5) { score += d; checked = true; }
      if (d >= 5) { proven = true; why.push(`${CHECKS[k].q} ${a === "ok" ? CHECKS[k].yes : CHECKS[k].no}`); }
    }
    return { ...x, open, score, why, proven, checked, strength: proven ? "Durch Prüfung gestützt" : score >= 6 ? "Stark" : score >= 3 ? "Mittel" : "Schwach" };
  }).filter(x => x.open || x.score > 0).sort((a, b) => b.score - a.score);
  const isDone = x => (s.done || []).includes(x.id);
  const causes = all.filter(x => x.score > 0 && !isDone(x));
  const cleared = all.filter(x => x.score <= 0 || isDone(x)).map(x => ({ ...x, how: isDone(x) ? "Als erledigt markiert" : "Durch Prüfung ausgeschlossen" }));

  const rel = {};
  for (const x of causes.slice(0, 8)) for (const k in x.chk) rel[k] = (rel[k] || 0) + x.score * (Math.abs(x.chk[k][0]) + Math.abs(x.chk[k][1]));
  const checks = Object.keys(rel).filter(k => k !== "kuehlstand" || s.cooling === "closed")
    .map(k => ({ id: k, ...CHECKS[k], rel: rel[k], doable: s.place === "land" || CHECKS[k].see }))
    .sort((a, b) => (b.doable - a.doable) || b.rel - a.rel);

  const stop = findings.some(f => f.level === "stop") || s.symptoms.some(k => STOP_SYMPTOMS.includes(k))
    || causes.some(x => x.proven && x.id === "oelverduennt");
  const sea = s.place === "see", gapText = gaps.map(g => g.text).join(" ");
  const missing = KEYS.filter(k => p[k] === undefined && !rec?.points.some(q => q[k] !== undefined)).map(k => VALUES[k].name);
  let v;
  if (s.dangers.length) v = { level: "stop", title: s.dangers.includes("wasser") && s.dangers.length === 1 ? "Erst das Wasser stoppen" : "Nicht starten", text: [
    s.dangers.includes("benzin") && DANGER_TEXT.benzin,
    s.dangers.includes("rauch") && DANGER_TEXT.rauch,
    s.dangers.includes("wasser") && DANGER_TEXT.wasser,
    sea && "Besteht Gefahr für Personen, Notruf über UKW-Kanal 16 absetzen."].filter(Boolean).join(" ") };
  else if (stop) v = { level: "stop", title: "Motor abstellen", text: (sea ? "Boot erst aus der Gefahrenzone bringen und ankern. " : "") + "Mit abgestelltem Motor prüfen und erst wieder starten, wenn die Ursache gefunden ist." };
  else if (findings.length && p.rpm === 0 && !rec) v = findings.every(f => f.flag === "volt_ruhe")
    ? { level: "warn", title: "Batterie laden und prüfen", text: `Die Batterie liegt in Ruhe unter ${auto(lim("volt.rest"))} V. ${sea ? "Unnötige Verbraucher ausschalten und möglichst laden, bevor Sie sich auf den nächsten Start verlassen." : "Vor der nächsten Fahrt laden und erneut messen."}` }
    : { level: "warn", title: "Vor dem Start prüfen", text: "Mindestens ein Wert ist auffällig, der Motor steht. Erst die Ursache klären, dann starten." };
  else if (findings.length) v = { level: "warn", title: "Last verringern und prüfen", text: "Mindestens ein Wert ist auffällig. " + (sea && isVP(s) && flags.has("temp_hi") ? FLUSH : sea ? "Mit wenig Gas den nächsten Hafen ansteuern und die Anzeigen beobachten." : "Vor der nächsten Fahrt die Ursache klären.") };
  else if (s.symptoms.length) v = { level: "warn", title: "Erst prüfen, dann tauschen", text: "Die Beobachtung passt zu mehreren Ursachen. Die Prüfungen unten grenzen sie ein." };
  else if (gaps.length) v = { level: "unknown", title: "Nicht beurteilbar", text: gapText + (sea ? " Bis das geklärt ist, Anzeigen beobachten und bei Alarm den Motor abstellen." : " Vor der nächsten Fahrt klären.") };
  else if (Object.keys(p).length > 1 || s.rec) v = { level: "ok", title: "Keine Auffälligkeit gefunden", text: "Die vorhandenen Werte liegen im erwarteten Bereich. " + (missing.length ? `Nicht eingetragen: ${missing.join(", ")}. ` : "") + "Das ersetzt keine Wartung und keine Prüfung vor Ort." };
  else v = { level: "none", title: "Was macht der Antrieb?", text: "Beobachtung wählen, Messwerte eintragen oder eine Aufzeichnung laden. Die Auswertung erscheint sofort." };
  if (v.level === "warn" && gaps.length) v = { ...v, text: `${v.text} Nicht beurteilt: ${gapText}` };
  return { findings, gaps, causes, cleared, checks, verdict: v, flags: [...flags] };
}
