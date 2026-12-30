// Einziger Ort für Grenzwerte. Texte und Prüffragen setzen die Zahl von hier ein.
const L = (value, unit, source, name) => ({ value, unit, source, name });
export const LIMITS = {
  "vp.temp.std.low": L(68, "°C", "vp04", "Seewasserkühlung: Normalbereich ab"),
  "vp.temp.std.warn": L(82, "°C", "vp04", "Seewasserkühlung: Warnung ab"),
  "vp.temp.std.stop": L(92, "°C", "draft", "Seewasserkühlung: Motor abstellen ab"),
  "vp.temp.closed.low": L(85, "°C", "vp04d", "Zweikreiskühlung: Normalbereich ab"),
  "vp.temp.closed.warn": L(99, "°C", "vp04d", "Zweikreiskühlung: Warnung ab"),
  "vp.temp.closed.stop": L(106, "°C", "draft", "Zweikreiskühlung: Motor abstellen ab"),
  "vp.oil.run": L(1.24, "bar", "vp04", "Mindestöldruck ab 2.000 U/min"),
  "vp.oil.idle": L(0.1, "bar", "draft", "Öldruck unter 2.000 U/min: Motor abstellen unter. Ein Handbuchwert fehlt"),
  "vp.wot.min": L(4600, "U/min", "vp04", "Vollgasbereich von"),
  "vp.wot.max": L(5000, "U/min", "vp04", "Vollgasbereich bis"),
  "mc.temp.std.low": L(60, "°C", "draft", "Seewasserkühlung: Thermostat öffnet bei"),
  "mc.temp.std.warn": L(72, "°C", "draft", "Seewasserkühlung: Warnung ab"),
  "mc.temp.std.stop": L(85, "°C", "draft", "Seewasserkühlung: Motor abstellen ab"),
  "mc.temp.closed.low": L(77, "°C", "draft", "Zweikreiskühlung: Thermostat öffnet bei"),
  "mc.temp.closed.warn": L(90, "°C", "draft", "Zweikreiskühlung: Warnung ab"),
  "mc.temp.closed.stop": L(100, "°C", "draft", "Zweikreiskühlung: Motor abstellen ab"),
  "mc.oil.run": L(1.24, "bar", "mc17", "Mindestöldruck ab 2.000 U/min"),
  "mc.oil.idle": L(0.41, "bar", "mc17", "Mindestöldruck im Leerlauf bis 650 U/min"),
  "mc.oil.between": L([650, 2000], "U/min", "mc17d", "Mindestöldruck dazwischen linear ansteigend"),
  "mc.45-200.wot.min": L(4400, "U/min", "mc17", "4.5L 200 PS: Vollgasbereich von"),
  "mc.45-200.wot.max": L(4800, "U/min", "mc17", "4.5L 200 PS: Vollgasbereich bis"),
  "mc.45-200.limit": L(4950, "U/min", "mc17", "4.5L 200 PS: Drehzahlbegrenzer"),
  "mc.45-250.wot.min": L(4800, "U/min", "mc17", "4.5L 250 PS: Vollgasbereich von"),
  "mc.45-250.wot.max": L(5200, "U/min", "mc17", "4.5L 250 PS: Vollgasbereich bis"),
  "mc.45-250.limit": L(5350, "U/min", "mc17", "4.5L 250 PS: Drehzahlbegrenzer"),
  "mc.62-300.wot.min": L(5000, "U/min", "mc17", "6.2L 300 PS: Vollgasbereich von"),
  "mc.62-300.wot.max": L(5400, "U/min", "mc17", "6.2L 300 PS: Vollgasbereich bis"),
  "mc.62-300.limit": L(5550, "U/min", "mc17", "6.2L 300 PS: Drehzahlbegrenzer"),
  "mc.62-350.wot.min": L(5000, "U/min", "mc17", "6.2L 350 PS: Vollgasbereich von"),
  "mc.62-350.wot.max": L(5400, "U/min", "mc17", "6.2L 350 PS: Vollgasbereich bis"),
  "mc.62-350.limit": L(5550, "U/min", "mc17", "6.2L 350 PS: Drehzahlbegrenzer"),
  "volt.rest": L(12.4, "V", "plan", "Batterie in Ruhe mindestens"),
  "volt.charge": L(13.5, "V", "draft", "Laden bei laufendem Motor ab"),
  "volt.max": L(15.2, "V", "draft", "Bordspannung höchstens"),
  "oil.stop": L(0.6, "× Mindestwert", "draft", "Öldruck: Motor abstellen unter"),
  "temp.cold": L(15, "°C", "draft", "Zu kalt über 1.500 U/min: Normalbereich unterschritten um mehr als"),
  "temp.load": L(10, "°C", "draft", "Anstieg unter Last gegenüber Leerlauf auffällig ab"),
  "rpm.run": L(500, "U/min", "draft", "Motor gilt als laufend über"),
  "rec.hold": L(3, "s", "draft", "Befund in einer Aufzeichnung zählt ab"),
  "range.rpm": L([0, 9000], "U/min", "draft", "Mögliche Drehzahl"),
  "range.temp": L([-30, 150], "°C", "draft", "Mögliche Kühlmitteltemperatur"),
  "range.oil": L([-0.5, 15], "bar", "draft", "Möglicher Öldruck"),
  "range.volt": L([0, 20], "V", "draft", "Mögliche Bordspannung"),
};
export const lim = id => LIMITS[id].value;

const cool = (maker, ref) => Object.fromEntries(["std", "closed"].map(k => { const id = `${maker}.temp.${k}`; return [k, { id, lo: lim(id + ".low"), warn: lim(id + ".warn"), stop: lim(id + ".stop"), ref: ref(k, id) }]; }));
const MC = { maker: "mc", idleOil: lim("mc.oil.idle"), cool: cool("mc", (k, id) => `der Thermostat öffnet bei ${lim(id + ".low")} °C`) };
const mc = (id, name) => ({ ...MC, id: "mc." + id, name: "MerCruiser " + name, wot: [lim(`mc.${id}.wot.min`), lim(`mc.${id}.wot.max`)], limit: lim(`mc.${id}.limit`) });
export const MOTORS = {
  "vp-50gxi": { id: "vp", name: "Volvo Penta 5.0 GXi", maker: "vp", wot: [lim("vp.wot.min"), lim("vp.wot.max")], limit: null, idleOil: null,
    cool: cool("vp", (k, id) => `normal sind ${k === "closed" ? "etwa " : ""}${lim(id + ".low")} bis ${lim(id + ".warn") - 1} °C`) },
  "45-200": mc("45-200", "4.5L 200 PS"), "45-250": mc("45-250", "4.5L 250 PS"), "62-300": mc("62-300", "6.2L 300 PS"), "62-350": mc("62-350", "6.2L 350 PS"),
};
export const COOLING = { std: { name: "Seewasserkühlung" }, closed: { name: "Zweikreiskühlung" } };
export const GENS = { unknown: "Noch unbekannt", e: "GXi-A bis GXi-E", f: "GXi-F oder GXi-FF", later: "Neuer als GXi-F" };
export const coolOf = s => MOTORS[s.motor].cool[s.cooling];
export const isVP = s => MOTORS[s.motor].maker === "vp";

// Technisch mögliche Werte. Außerhalb liegt ein Tippfehler oder Sensorausfall vor, kein Motorzustand.
const range = (k, name) => ({ name, unit: LIMITS["range." + k].unit, min: lim("range." + k)[0], max: lim("range." + k)[1] });
export const VALUES = { rpm: range("rpm", "Drehzahl"), temp: range("temp", "Kühlmittel"), oil: range("oil", "Öldruck"), volt: range("volt", "Bordspannung") };
