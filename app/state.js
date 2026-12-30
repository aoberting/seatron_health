// Prüft einen gespeicherten Fall. Browser und Server nutzen dieselbe Prüfung.
import * as E from "./engine.js";
export const LISTS = { symptoms: E.SYMPTOMS, dangers: E.DANGERS }, TEXT = ["hours", "rpm", "temp", "oil", "volt", "codes", "note"];
const has = (o, k) => typeof k === "string" && Object.hasOwn(o, k);

// Gespeicherte Daten nur mit bekannten Feldern und Typen übernehmen.
export function clean(d) {
  const o = E.emptyState(); if (!d || typeof d !== "object") return o;
  if (has(E.MOTORS, d.motor)) o.motor = d.motor; if (has(E.COOLING, d.cooling)) o.cooling = d.cooling; if (has(E.GENS, d.gen)) o.gen = d.gen; if (has(E.hornsFor(o.motor), d.horn)) o.horn = d.horn; if (d.place === "land") o.place = "land";
  for (const k of TEXT) if (typeof d[k] === "string") o[k] = d[k].slice(0, 5000);
  for (const k in LISTS) if (Array.isArray(d[k])) o[k] = d[k].filter(x => has(LISTS[k], x));
  o.wot = d.wot === true;
  for (const k in d.checks || {}) if (has(E.CHECKS, k) && ["ok", "bad"].includes(d.checks[k])) o.checks[k] = d.checks[k];
  if (Array.isArray(d.done)) o.done = E.CAUSES.map(c => c.id).filter(id => d.done.includes(id));
  const r = d.rec; if (r && Array.isArray(r.points) && r.points.length && r.points.length <= 700) {
    const n = v => typeof v === "number" && isFinite(v);
    o.rec = { step: n(r.step) ? r.step : 1, dur: n(r.dur) ? r.dur : 0, count: n(r.count) ? r.count : 0, kind: String(r.kind || "").slice(0, 40), name: String(r.name || "").slice(0, 120), instances: n(r.instances) ? r.instances : 1,
      points: r.points.filter(p => p && n(p.t)).map(p => { const q = { t: p.t }; for (const k of ["rpm", "temp", "oil", "volt"]) if (n(p[k])) q[k] = p[k]; if (Array.isArray(p.st)) q.st = p.st.filter(x => has(E.STATUS_TEXT, x)); return q; }) };
  }
  return o;
}
