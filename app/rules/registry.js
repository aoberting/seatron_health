// Verzeichnis aller Regeln mit Herkunft und Freigabe. Grundlage für die Anzeige und die Prüfliste regeln.html.
import { auto } from "../format.js";
import { SOURCES } from "./sources.js";
import { LIMITS } from "./limits.js";
import { CODES, HORNS, STATUS_TEXT, STOP_STATUS } from "./signals.js";
import { CAUSES, CHECKS, DANGERS, DANGER_TEXT, STOP_SYMPTOMS, SYMPTOMS, FLUSH } from "./causes.js";
import { REVIEWS } from "./reviews.js";

const MAKER = { vp: "Volvo Penta 5.0 GXi, ", mc: "MerCruiser, " };
const LEVEL = { stop: "Motor abstellen", warn: "Prüfen" };
const span = v => Array.isArray(v) ? v.map(auto).join(" bis ") : auto(v);
const weights = (o, name) => Object.entries(o).map(([k, w]) => `${name(k)} ${Array.isArray(w) ? w.map(auto).join("/") : auto(w)}`).join(", ") || "keine";
const draft = (id, group, name, text) => ({ id, group, name, text, source: "draft" });
const names = (list, map) => list.map(k => map[k]).join(", ");

export const RULES = [
  ...Object.entries(LIMITS).map(([id, r]) => ({ id, group: "Grenzwerte", name: (MAKER[id.split(".")[0]] || "") + r.name, text: `${span(r.value)} ${r.unit}`, source: r.source })),
  draft("level.symptoms", "Einstufungen", "Diese Beobachtungen führen zu „Motor abstellen“", names(STOP_SYMPTOMS, SYMPTOMS)),
  draft("level.status", "Einstufungen", "Diese Statusmeldungen führen zu „Motor abstellen“", names(STOP_STATUS, STATUS_TEXT)),
  ...Object.keys(DANGERS).map(k => draft("danger." + k, "Einstufungen", DANGERS[k], DANGER_TEXT[k])),
  draft("advice.flush", "Einstufungen", "Volvo Penta, Kühlmittel erhöht, auf dem Wasser", FLUSH),
  ...Object.entries(HORNS).filter(([, h]) => h.maker).map(([k, h]) => ({ id: "horn." + k, group: "Warntöne", name: h.t, text: h.level ? `${h.text}. Stufe: ${LEVEL[h.level]}` : "Normale Meldung", source: h.maker === "vp" ? "vp04" : "mc17" })),
  ...Object.entries(CODES).sort().map(([k, x]) => ({ id: "code." + k, group: "Fehlercodes", name: k, text: `${x.t}. Stufe laut Entwurf: ${LEVEL[x.level]}`, source: "vp06" })),
  ...CAUSES.map(x => draft("cause." + x.id, "Ursachen", x.name, `${x.fix} Beobachtungen: ${weights(x.sym, k => SYMPTOMS[k])}. Befunde: ${weights(x.ev, k => k)}. Prüfungen (gut/schlecht): ${weights(x.chk, k => k)}.`)),
  ...Object.entries(CHECKS).map(([k, x]) => draft("check." + k, "Prüfungen", x.q, `${x.how} Antworten: ${x.yes} / ${x.no}. ${x.see ? "An Bord möglich" : "Nur im Hafen"}.`)),
];
const BY_ID = new Map(RULES.map(r => [r.id, r]));
export const ruleOf = id => BY_ID.get(id);

// Kurzes Prüfzeichen (FNV-1a) über Inhalt und Quelle. Erkennt Änderungen, schützt nicht vor Fälschung.
export function fingerprint(r) {
  let h = 0x811c9dc5;
  for (const ch of JSON.stringify([r.id, r.name, r.text, r.source])) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, "0");
}
// open: nicht freigegeben, approved: freigegeben, stale: seit der Freigabe geändert.
export function statusOf(id, reviews = REVIEWS) {
  const e = reviews[id], r = ruleOf(id);
  if (!r || !e?.by || !e.on || !e.print) return "open";
  return e.print === fingerprint(r) ? "approved" : "stale";
}
export function statusText(id, reviews = REVIEWS) {
  const st = statusOf(id, reviews);
  return st === "approved" ? `freigegeben am ${reviews[id].on.split("-").reverse().join(".")}` : st === "stale" ? "seit der Freigabe geändert" : "nicht freigegeben";
}
// Herkunft und Freigabe eines Befunds in einer Zeile.
export function basis(f, reviews = REVIEWS) {
  const r = ruleOf(f.rule); if (!r) return f.src;
  return `${SOURCES[r.source].short}, ${statusText(r.id, reviews)}`;
}
export function summary(reviews = REVIEWS, rules = RULES) {
  const n = { total: rules.length, approved: 0, stale: 0, open: 0 };
  for (const r of rules) n[statusOf(r.id, reviews)]++;
  return n;
}
// Kennung des gesamten Regelstands, damit ein gespeicherter Fall sagt, womit er bewertet wurde.
export const RULES_VERSION = fingerprint({ id: "all", name: "", source: "", text: RULES.map(fingerprint).join("") });
