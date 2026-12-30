/* ---------- Fundstellen in den Zeichnungen ---------- */
// view: boat = Boot von oben (360 x 760), helm = Cockpit (640 x 420), none = nicht an einer Stelle.
const sp = (view, x, y, title, where) => ({ view, x, y, title, where });
export const PLACES = {
  tank: sp("boat", 180, 352, "Kraftstofftank", "Unter dem Cockpitboden"),
  belt: sp("boat", 180, 440, "Riementrieb", "Vorn am Motor"),
  pump: sp("boat", 118, 446, "Seewasserpumpe", "Vorn am Motor, im Riementrieb"),
  alternator: sp("boat", 242, 446, "Lichtmaschine", "Vorn am Motor, im Riementrieb"),
  thermostat: sp("boat", 180, 488, "Thermostat und Kühlmittel", "Vorn oben auf dem Motor"),
  manifold: sp("boat", 116, 500, "Abgaskrümmer", "Beidseitig am Motor"),
  ecu: sp("boat", 262, 496, "Motorsteuergerät", "Am Motor, Lage je nach Einbau"),
  ignition: sp("boat", 180, 536, "Zündung und Einspritzung", "Oben auf dem Motor"),
  oil: sp("boat", 132, 550, "Motoröl", "Peilstab seitlich am Motor"),
  sensor: sp("boat", 228, 546, "Öldrucksensor", "Am Motorblock"),
  starter: sp("boat", 262, 590, "Anlasser", "Unten am Motor"),
  fuel: sp("boat", 180, 586, "Kraftstofffilter und Pumpe", "Am Motor"),
  battery: sp("boat", 78, 594, "Batterie und Hauptschalter", "Im Heck, Lage je nach Boot"),
  bilge: sp("boat", 180, 306, "Bilge", "Tiefste Stelle im Rumpf"),
  trim: sp("boat", 122, 654, "Trimmzylinder", "Beidseitig am Antrieb"),
  bellows: sp("boat", 180, 640, "Gelenke und Faltenbalg", "Am Spiegel, zwischen Motor und Antrieb"),
  intake: sp("boat", 158, 684, "Wassereinlass", "Seitlich am Z-Antrieb"),
  gear: sp("boat", 206, 684, "Getriebe im Z-Antrieb", "Im Antrieb"),
  prop: sp("boat", 180, 730, "Propeller", "Hinten am Antrieb"),
  g_temp: sp("helm", 148, 135, "Temperaturanzeige", "Instrumente"),
  g_tach: sp("helm", 230, 150, "Drehzahlmesser", "Instrumente"),
  g_oil: sp("helm", 422, 135, "Öldruckanzeige", "Instrumente"),
  g_volt: sp("helm", 148, 217, "Voltmeter", "Instrumente"),
  g_trim: sp("helm", 422, 217, "Trimmanzeige", "Instrumente"),
  horn: sp("helm", 285, 84, "Warnsummer", "Unter dem Armaturenbrett"),
  display: sp("helm", 60, 150, "Display mit Fehlercodes", "Armaturenbrett"),
  panel: sp("helm", 60, 262, "Schalter und Sicherungen", "Armaturenbrett"),
  steer: sp("helm", 285, 300, "Lenkung", "Steuerrad und Lenksystem"),
  kill: sp("helm", 452, 306, "Quickstopp", "Neben dem Zündschloss"),
  shift: sp("helm", 562, 262, "Gas- und Schalthebel", "Seitlich am Fahrerstand"),
  wires: sp("none", 0, 0, "Leitungen und Sensorversorgung", "An mehreren Stellen im Kabelbaum"),
};
const CAUSE_AT = { kraftstoffmangel: "tank", notaus: "kill", relais: "panel", drossel: "shift", summer: "horn", versorgung: "wires" };
export const placeOfCause = c => CAUSE_AT[c.id] || c.part;
const FLAG_AT = { temp_hi: "g_temp", temp_lo: "g_temp", temp_last: "g_temp", uebertemp: "g_temp", oil_lo: "g_oil", oeldruck: "g_oil", oelstand: "oil", volt_lo: "g_volt", volt_hi: "g_volt", volt_ruhe: "g_volt", spannung: "g_volt", ladekontrolle: "g_volt",
  rpm_hi: "g_tach", rpm_lo: "g_tach", drehzahl: "g_tach", schutz: "g_tach", horn: "horn", horn_cfg: "horn", check_engine: "display", benzindruck: "fuel", wasser_benzin: "fuel", kuehlstand: "thermostat", wasserfluss: "intake", notaus: "kill", c_abgas: "manifold", c_ref: "wires", c_info: "wires" };
export const placeOfFinding = f => FLAG_AT[f.flag] || "display";
const DANGER_AT = { benzin: "tank", rauch: "ignition", wasser: "bilge" };

// Ordnet jeden Befund und jede Ursache einer Stelle zu. level: first = zuerst, soon = bald, clear = erledigt.
export function placesOf(s, res) {
  const map = new Map(), at = id => { if (!map.has(id)) map.set(id, { id, ...PLACES[id], dangers: [], findings: [], causes: [], cleared: [] }); return map.get(id); };
  for (const d of s.dangers) at(DANGER_AT[d]).dangers.push(d);
  for (const f of res.findings) at(placeOfFinding(f)).findings.push(f);
  for (const x of res.causes) at(placeOfCause(x)).causes.push(x);
  for (const x of res.cleared) at(placeOfCause(x)).cleared.push(x);
  const top = res.causes[0] && placeOfCause(res.causes[0]);
  return [...map.values()].map(p => {
    const open = p.dangers.length + p.findings.length + p.causes.length;
    const first = p.dangers.length || p.findings.some(f => f.level === "stop") || p.id === top;
    const measured = p.dangers.length || p.findings.some(f => f.src !== "Codeverzeichnis");
    return { ...p, open, level: !open ? "clear" : first ? "first" : "soon", mark: !open ? "✓" : measured ? "!" : String(p.causes.length + p.findings.length),
      rank: p.dangers.length ? 1000 : p.id === top ? 500 : first ? 400 : Math.max(0, ...p.causes.map(x => x.score)) };
  }).sort((a, b) => (b.open > 0) - (a.open > 0) || b.rank - a.rank);
}
