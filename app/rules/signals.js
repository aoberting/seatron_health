// Was der Motor selbst meldet: Warntöne, Fehlercodes, NMEA-2000-Status.
import { MOTORS } from "./limits.js";

// level null: normale Meldung, kein Befund.
export const HORNS = {
  none: { t: "Kein Warnton" },
  vp_test: { t: "Zwei kurze Töne bei Zündung an", maker: "vp", level: null },
  vp_alarm: { t: "Alarm bei laufendem Motor", maker: "vp", level: "stop", text: "Der Alarm meldet ein vom Steuergerät erkanntes Problem. Auslöser sind Öldruck, Überhitzung, fehlendes Abgaskühlwasser oder niedrige Spannung" },
  caution: { t: "Sechs kurze Töne", maker: "mc", level: "warn", text: "Sechs kurze Töne bedeuten eine Warnung" },
  critical: { t: "Dauerton, sechs Sekunden", maker: "mc", level: "stop", text: "Dauerton über sechs Sekunden bedeutet einen kritischen Alarm" },
  config: { t: "Fünf kurze Töne", maker: "mc", level: "warn", flag: "horn_cfg", text: "Fünf kurze Töne bedeuten bei DTS einen nicht konfigurierten Steuerstand" },
};
export const hornsFor = motor => Object.fromEntries(Object.entries(HORNS).filter(([, h]) => !h.maker || h.maker === MOTORS[motor].maker));

// Fehlercodes laut Codeverzeichnis im Volvo-Penta-Werkstatthandbuch 7746872 für 5.0GXi-F/FF. [Codes, Bedeutung, Befund, Stufe]
const RAW = [
  ["0524", "Öldruck niedrig", "oil_lo", "stop"], ["0522 0523", "Signal des Öldrucksensors außerhalb des Bereichs", "c_oel"],
  ["0116 0217", "Kühlmitteltemperatur höher als erwartet", "temp_hi", "stop"], ["0117 0118", "Signal des Kühlmittelsensors außerhalb des Bereichs", "c_ect"],
  ["2428", "Abgastemperatur hoch", "c_abgas", "stop"], ["0562", "Systemspannung niedrig", "volt_lo"], ["0563", "Systemspannung hoch", "volt_hi"],
  ["0627 0628 0629", "Relaiskreis der Kraftstoffpumpe", "c_pumpe"], ["0685 0686 0687", "Kreis des Zündungsrelais", "c_relais"],
  ["0336 0337", "Signal des Kurbelwellensensors", "c_kw"], ["0341 0342 0016", "Signal des Nockenwellensensors oder Synchronisation", "c_kw"],
  ["0261 0262 0264 0265 0267 0268 0270 0271 0273 0274 0276 0277 0279 0280 0282 0283", "Ansteuerung eines Einspritzventils", "c_inj"],
  ["0107 0108", "Signal des Saugrohrdrucksensors", "c_map"], ["0111 0112 0113 0127", "Ansauglufttemperatur oder ihr Sensor", "c_info"],
  ["0121 0122 0123 0221 0222 0223", "Signal des Drosselklappensensors", "c_gas"], ["1121 1122 2115 2116 2120 2121 2122 2123 2125 2126 2127 2128 2130 2131 2135 2139 2140", "Signal des Gashebelsensors", "c_gas"],
  ["2111 2112", "Drosselklappe schließt oder öffnet nicht", "c_gas", "stop"], ["0508 0509", "Kreis des Leerlaufstellers", "c_gas"],
  ["0326 0327 0331 0332", "Klopfsensorkreis", "c_info"], ["0219 1111 1112", "Drehzahlgrenze erreicht", "rpm_hi"],
  ["0601 0604 0606", "Interner Fehler im Steuergerät", "c_ecu"], ["0642 0643 0652 0653 1611", "Sensorversorgung 5 V außerhalb des Bereichs", "c_ref"],
  ["1628", "Adresskonflikt auf dem CAN-Bus", "c_info"], ["1511", "Signal des Trimmsensors hoch", "c_info"],
  ["1631 1632 1633 1634 1635 1636 2618 2619", "Ausgang für ein Anzeigeinstrument", "c_info"], ["1641 1642 1643", "Kreis des Warnsummers", "c_summer"],
];
export const CODES = Object.fromEntries(RAW.flatMap(([k, t, flag, level]) => k.split(" ").map(c => [c, { t, flag, level: level || "warn" }])));
export const codesIn = v => [...new Set([...String(v || "").matchAll(/(?<![\dA-Za-z])[Pp]?(\d{4})(?!\d)/g)].map(m => m[1]))].slice(0, 12);

export const STATUS1 = { 0: "check_engine", 1: "uebertemp", 2: "oeldruck", 3: "oelstand", 4: "benzindruck", 5: "spannung", 6: "kuehlstand", 7: "wasserfluss", 8: "wasser_benzin", 9: "ladekontrolle", 12: "drehzahl", 15: "notaus" };
export const STATUS2 = { 2: "schutz" };
export const STATUS_TEXT = {
  check_engine: "Motorkontrollleuchte", uebertemp: "Übertemperatur", oeldruck: "Niedriger Öldruck", oelstand: "Niedriger Ölstand",
  benzindruck: "Niedriger Kraftstoffdruck", spannung: "Niedrige Bordspannung", kuehlstand: "Niedriger Kühlmittelstand", wasserfluss: "Wasserdurchfluss",
  wasser_benzin: "Wasser im Kraftstoff", ladekontrolle: "Ladekontrolle", drehzahl: "Drehzahlgrenze überschritten", notaus: "Not-Aus", schutz: "Leistung reduziert",
};
// Diese Statusmeldungen verlangen das Abstellen.
export const STOP_STATUS = ["uebertemp", "oeldruck"];
