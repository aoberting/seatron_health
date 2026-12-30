// Liest und verdichtet Aufzeichnungen: CSV und CAN-Mitschnitte mit NMEA 2000.
import { fmt, num } from "./format.js";
import { STATUS1, STATUS2 } from "./rules/signals.js";

export const median = a => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y), h = b.length >> 1; return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2; };

// Verdichtet Rohpunkte {t, rpm?, temp?, oil?, volt?, st?:[]} auf höchstens 600 Zeitfenster mit Medianen.
export function condense(raw, max = 600) {
  const pts = raw.filter(p => isFinite(p.t));
  if (!pts.length) return null;
  let t0 = Infinity, t1 = -Infinity;
  for (const p of pts) { if (p.t < t0) t0 = p.t; if (p.t > t1) t1 = p.t; }
  const step = Math.max(1, Math.ceil((t1 - t0 + 1) / max)), map = new Map();
  for (const p of pts) {
    const i = Math.floor((p.t - t0) / step);
    let b = map.get(i); if (!b) map.set(i, b = { rpm: [], temp: [], oil: [], volt: [], st: new Set() });
    for (const k of ["rpm", "temp", "oil", "volt"]) if (typeof p[k] === "number" && isFinite(p[k])) b[k].push(p[k]);
    for (const f of p.st || []) b.st.add(f);
  }
  const points = [...map].sort((a, b) => a[0] - b[0]).map(([i, b]) => {
    const o = { t: i * step };
    for (const [k, d] of [["rpm", 0], ["temp", 1], ["oil", 2], ["volt", 2]]) { const v = median(b[k]); if (v !== null) o[k] = +v.toFixed(d); }
    if (b.st.size) o.st = [...b.st];
    return o;
  });
  return { step, dur: t1 - t0, count: pts.length, points };
}

export function pgnOf(id) { const pf = (id >> 16) & 0xff, dp = (id >> 24) & 1; return (dp << 16) | (pf << 8) | (pf >= 240 ? (id >> 8) & 0xff : 0); }
const u16 = (b, o) => { if (b.length < o + 2) return null; const v = b[o] | (b[o + 1] << 8); return v >= 0xfffd ? null : v; };
const i16 = (b, o) => { if (b.length < o + 2) return null; const v = b[o] | (b[o + 1] << 8); return v >= 0x7ffd && v <= 0x7fff ? null : v > 0x7fff ? v - 65536 : v; };
const bits = (b, o, map) => { if (b.length < o + 2) return []; const v = b[o] | (b[o + 1] << 8); return v === 0xffff ? [] : Object.keys(map).filter(k => v >> k & 1).map(k => map[k]); };

// NMEA 2000, Feldlagen nach canboat: 127488 Motor schnell, 127489 Motor dynamisch.
export function decode(pgn, b) {
  const o = { inst: b[0] };
  if (pgn === 127488) { const r = u16(b, 1); if (r !== null) o.rpm = r * 0.25; }
  else if (pgn === 127489) {
    const oil = u16(b, 1), t = u16(b, 5), v = i16(b, 7);
    if (oil !== null) o.oil = oil / 1000;
    if (t !== null) o.temp = t * 0.01 - 273.15;
    if (v !== null) o.volt = v * 0.01;
    o.st = [...bits(b, 20, STATUS1), ...bits(b, 22, STATUS2)];
  } else return null;
  return o;
}

function parseCan(lines) {
  const A = /^\s*\((\d+(?:\.\d+)?)\)\s+\S+\s+([0-9A-Fa-f]{8})#([0-9A-Fa-f]*)/, B = /^\s*\((\d+(?:\.\d+)?)\)\s+\S+\s+(?:[RT]X\s+(?:-\s*)*)?([0-9A-Fa-f]{8})\s+\[(\d+)\]\s+((?:[0-9A-Fa-f]{2}\s*)+)/;
  const fast = new Map(), pts = []; let frames = 0;
  for (const l of lines) {
    let m = A.exec(l), hex; if (m) hex = m[3]; else if ((m = B.exec(l))) hex = m[4].replace(/\s/g, ""); else continue;
    frames++;
    const id = parseInt(m[2], 16), pgn = pgnOf(id), b = (hex.match(/../g) || []).map(x => parseInt(x, 16)), t = +m[1];
    if (pgn === 127488) { const d = decode(pgn, b); pts.push({ t, ...d }); }
    if (pgn === 127489 && b.length > 1) {
      const key = (id & 0xff) + ":" + (b[0] >> 5), n = b[0] & 31;
      if (n === 0) fast.set(key, { len: b[1], next: 1, data: b.slice(2) });
      else { const f = fast.get(key); if (!f) continue; if (f.next !== n) { fast.delete(key); continue; } f.next++; f.data.push(...b.slice(1)); }
      const f = fast.get(key);
      if (f && f.data.length >= f.len) { fast.delete(key); pts.push({ t, ...decode(pgn, f.data.slice(0, f.len)) }); }
    }
  }
  return { frames, pts };
}

const HEAD = {
  t: /^(t|time|zeit|sekunden?|seconds?|timestamp|zeitstempel)\b/i, rpm: /(rpm|drehzahl|engine ?speed)/i, temp: /(coolant.*temp|temp.*(coolant|kühl|motor)|kühl.*temp|^temp|motortemp|ect)/i,
  oil: /(oil.*press|öl.*druck|oel.*druck|öldruck)/i, volt: /(volt|spannung|battery|alternator)/i,
};
function time(v) {
  const m = /^(\d+):(\d{1,2})(?::(\d{1,2}(?:[.,]\d+)?))?$/.exec(v);
  if (m) return m[3] !== undefined ? +m[1] * 3600 + +m[2] * 60 + +m[3].replace(",", ".") : +m[1] * 60 + +m[2];
  const n = num(v); if (n !== null) return n > 1e11 ? n / 1000 : n;
  const d = Date.parse(v); return isNaN(d) ? NaN : d / 1000;
}
function parseCsv(lines) {
  const head = lines[0], sep = [";", "\t", ","].map(x => [x, head.split(x).length]).sort((a, b) => b[1] - a[1])[0][0];
  const cut = l => l.split(sep).map(x => x.trim().replace(/^"|"$/g, "")), h = cut(head), col = {};
  for (const k in HEAD) { const i = h.findIndex((x, j) => HEAD[k].test(x) && !Object.values(col).includes(j)); if (i >= 0) col[k] = i; }
  if (col.t === undefined) throw new Error("In der Kopfzeile fehlt eine Zeitspalte, zum Beispiel „Zeit“ oder „time“.");
  if (!["rpm", "temp", "oil", "volt"].some(k => col[k] !== undefined)) throw new Error("Keine bekannte Messspalte gefunden. Erwartet werden Drehzahl, Kühlmitteltemperatur, Öldruck oder Spannung.");
  const f = col.temp !== undefined && /(°\s*f|\bf\b|fahrenheit)/i.test(h[col.temp]), oh = col.oil !== undefined ? h[col.oil] : "";
  const ok = /psi/i.test(oh) ? 0.0689476 : /kpa/i.test(oh) ? 0.01 : 1;
  return lines.slice(1).map(l => {
    const r = cut(l), p = { t: time(r[col.t] || "") };
    for (const k of ["rpm", "temp", "oil", "volt"]) if (col[k] !== undefined) { let v = num(r[col[k]]); if (v === null) continue; if (k === "temp" && f) v = (v - 32) / 1.8; if (k === "oil") v *= ok; p[k] = v; }
    return p;
  });
}

export function parseRecording(text) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(l => l.trim() && !/^\s*[#*]/.test(l));
  if (lines.length < 2) throw new Error("Die Datei enthält keine auswertbaren Zeilen.");
  const can = parseCan(lines);
  if (can.frames > lines.length / 2) {
    if (!can.pts.length) throw new Error(`${fmt(can.frames)} CAN-Telegramme gelesen, aber keine Motordaten nach NMEA 2000 (PGN 127488 oder 127489). Reines SmartCraft wird noch nicht entschlüsselt.`);
    const inst = [...new Set(can.pts.map(p => p.inst))].sort();
    return { ...condense(can.pts.filter(p => p.inst === inst[0])), kind: "NMEA 2000", instances: inst.length };
  }
  const rec = condense(parseCsv(lines));
  if (!rec || !rec.points.some(p => Object.keys(p).length > 1)) throw new Error("In der Datei stehen keine lesbaren Messwerte.");
  return { ...rec, kind: "CSV", instances: 1 };
}

// Erfundene Beispielfahrt: Seewasserförderung reicht unter Last nicht aus.
export function sampleRecording() {
  const pts = []; let temp = 24;
  for (let t = 0; t <= 900; t += 2) {
    const rpm = t < 150 ? 650 : t < 210 ? 650 + (t - 150) * 48 : t < 640 ? 3530 : t < 670 ? 3530 - (t - 640) * 95 : 680;
    const goal = rpm > 2500 ? 98 : 72; temp += (goal - temp) * (rpm > 2500 ? 0.011 : 0.022);
    const w = Math.sin(t / 7) + Math.sin(t / 2.3) * 0.6;
    pts.push({ t, rpm: rpm + w * 14, temp: temp + w * 0.3, oil: (rpm > 2000 ? 3.1 : 1.5) - (temp - 60) * 0.006 + w * 0.03, volt: 14.1 + w * 0.05 });
  }
  return { ...condense(pts), kind: "Beispiel", instances: 1, name: "Beispielfahrt (erfunden)" };
}
