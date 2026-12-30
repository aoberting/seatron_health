// Diagnoselogik ohne Oberfläche. Reine Funktionen, liest nur Daten und sendet nichts.
// Quelle "Handbuch": Volvo Penta 7743722 (10-2004, 5.0GXi-E/EF), Codes aus 7746872 (2006, 5.0GXi-F/FF),
// Mercury MerCruiser 90-8M0128973 (Mai 2017). Quelle "Prototyp": eigene Grenzwerte, fachlich nicht geprüft.

const MC = { maker: "mc", idleOil: 0.41, cool: {
  std: { lo: 60, warn: 72, stop: 85, src: "Prototyp", ref: "der Thermostat öffnet bei 60 °C" },
  closed: { lo: 77, warn: 90, stop: 100, src: "Prototyp", ref: "der Thermostat öffnet bei 77 °C" } } };
export const MOTORS = {
  "vp-50gxi": { name: "Volvo Penta 5.0 GXi", maker: "vp", wot: [4600, 5000], limit: null, idleOil: null, cool: {
    std: { lo: 68, warn: 82, stop: 92, src: "Handbuch", ref: "normal sind 68 bis 81 °C" },
    closed: { lo: 85, warn: 99, stop: 106, src: "Handbuch", ref: "normal sind etwa 85 bis 98 °C" } } },
  "45-200": { ...MC, name: "MerCruiser 4.5L 200 PS", wot: [4400, 4800], limit: 4950 },
  "45-250": { ...MC, name: "MerCruiser 4.5L 250 PS", wot: [4800, 5200], limit: 5350 },
  "62-300": { ...MC, name: "MerCruiser 6.2L 300 PS", wot: [5000, 5400], limit: 5550 },
  "62-350": { ...MC, name: "MerCruiser 6.2L 350 PS", wot: [5000, 5400], limit: 5550 },
};
export const COOLING = { std: { name: "Seewasserkühlung" }, closed: { name: "Zweikreiskühlung" } };
export const GENS = { unknown: "Noch unbekannt", e: "GXi-A bis GXi-E", f: "GXi-F oder GXi-FF", later: "Neuer als GXi-F" };
export const coolOf = s => MOTORS[s.motor].cool[s.cooling];
export const isVP = s => MOTORS[s.motor].maker === "vp";
export const SYMPTOMS = {
  heiss: "Motor wird zu heiß",
  oel: "Öldruck zu niedrig",
  stumm: "Anlasser dreht nicht",
  startet_nicht: "Dreht, springt nicht an",
  unrund: "Läuft unrund oder ohne Kraft",
  begrenzt: "Drehzahl wird begrenzt",
  laedt_nicht: "Batterie wird nicht geladen",
  kein_schub: "Drehzahl steigt, kein Schub",
  geraeusch: "Vibration oder Geräusch am Antrieb",
  trimm: "Trimm bewegt sich nicht",
  lenkung: "Lenkung schwergängig",
};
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

export const DANGERS = {
  benzin: "Benzingeruch",
  rauch: "Rauch oder Brandgeruch",
  wasser: "Wasser im Boot",
};

// see: an Bord ohne Kran und Spezialwerkzeug möglich. Prüfungen immer mit Motor aus, sofern nicht anders genannt.
export const CHECKS = {
  einlass: { q: "Sind die Wassereinlässe am Antrieb frei?", how: "Motor aus, Antrieb hochtrimmen, Einlassgitter auf Tüten, Kraut und Bewuchs ansehen.", see: true, yes: "Frei", no: "Zugesetzt" },
  auspuffwasser: { q: "Tritt bei Leerlauf Kühlwasser am Auspuff aus?", how: "Nur kurz im Leerlauf beobachten. Bei steigender Temperatur sofort abstellen.", see: true, yes: "Ja, kräftig", no: "Wenig oder nichts" },
  keilriemen: { q: "Ist der Keilrippenriemen vorhanden und gespannt?", how: "Motor aus, Zündschlüssel abziehen. Auf Risse, Glanzstellen und Spannung prüfen.", see: true, yes: "In Ordnung", no: "Lose, gerissen, fehlt" },
  kuehlstand: { q: "Stimmt der Kühlmittelstand?", how: "Nur bei Zweikreiskühlung. Am Ausgleichsbehälter ablesen, heißen Deckel nie öffnen.", see: true, yes: "Ja", no: "Zu niedrig" },
  impeller: { q: "Ist der Impeller der Seewasserpumpe unbeschädigt?", how: "Pumpe öffnen, Flügel auf Risse und fehlende Stücke prüfen. Fehlende Stücke im Kühlkreis suchen.", see: false, yes: "Ja", no: "Beschädigt" },
  oelstand: { q: "Liegt der Ölstand zwischen den Marken?", how: "Motor aus, einige Minuten warten, Peilstab zweimal ziehen.", see: true, yes: "Ja", no: "Zu niedrig" },
  oelfarbe: { q: "Sieht das Motoröl normal aus?", how: "Milchiges Öl deutet auf Wasser, dünnes Öl mit Geruch auf Benzin. In beiden Fällen nicht starten.", see: true, yes: "Normal", no: "Milchig oder dünn" },
  oelmano: { q: "Bestätigt ein mechanisches Manometer den niedrigen Druck?", how: "Manometer anstelle des Sensors anschließen und bei Leerlauf und 2000 U/min ablesen.", see: false, yes: "Druck ist gut", no: "Druck wirklich niedrig" },
  ruhespannung: { q: "Hat die Starterbatterie in Ruhe mindestens 12,4 V?", how: "Motor aus, Verbraucher aus, direkt an den Polen messen.", see: true, yes: "Ja", no: "Weniger" },
  klemmen: { q: "Sind Batterieklemmen und Hauptschalter fest und sauber?", how: "Hauptschalterstellung prüfen, Klemmen von Hand auf Spiel und Korrosion prüfen.", see: true, yes: "Ja", no: "Lose oder korrodiert" },
  ladespannung: { q: "Steigt die Spannung bei laufendem Motor über 13,5 V?", how: "An der Batterie messen, abseits von Riemen und drehenden Teilen.", see: true, yes: "Ja", no: "Nein" },
  neutral: { q: "Steht der Schalthebel sicher in Neutral?", how: "Hebel einmal durchschalten und in Neutral erneut starten.", see: true, yes: "Ja, kein Unterschied", no: "Nein, jetzt startet er" },
  notaus: { q: "Ist die Quickstopp-Leine eingesteckt?", how: "Clip abziehen, neu einsetzen, Schalter prüfen.", see: true, yes: "Ja", no: "Nein" },
  tank: { q: "Ist genug Kraftstoff im Tank und das Tankventil offen?", how: "Anzeige mit gefahrenen Stunden vergleichen, Ventil und Tankentlüftung prüfen.", see: true, yes: "Ja", no: "Nein" },
  pumpe_hoerbar: { q: "Hört man bei Zündung ein kurz die Kraftstoffpumpe?", how: "Vorher Bilge auf Benzingeruch prüfen und Gebläse laufen lassen.", see: true, yes: "Ja", no: "Nein" },
  filter: { q: "Ist der wasserabscheidende Kraftstofffilter sauber?", how: "Filter ausbauen, Inhalt in ein klares Gefäß geben. Benzin auffangen, keine Zündquellen.", see: false, yes: "Sauber", no: "Wasser oder Schmutz" },
  kerzen: { q: "Sehen die Zündkerzen gleichmäßig aus?", how: "Kerzen zylinderweise ablegen. Elektrodenabstand mit dem Handbuch vergleichen.", see: false, yes: "Ja", no: "Auffällig" },
  propeller: { q: "Ist der Propeller unbeschädigt und frei?", how: "Motor aus, Schlüssel abziehen, Antrieb hochtrimmen. Auf Leinen, Kerben und verbogene Flügel achten.", see: true, yes: "Ja", no: "Beschädigt oder Leine" },
  nabe: { q: "Dreht die Propellernabe ohne Schlupf?", how: "Motor aus. Strich über Nabe und Propeller ziehen, nach kurzer Fahrt vergleichen.", see: true, yes: "Kein Schlupf", no: "Strich versetzt" },
  getriebeoel: { q: "Ist der Getriebeölstand im Antrieb normal und das Öl klar?", how: "Am Peilstab des Antriebs oder am Vorratsbehälter ablesen. Milchiges Öl bedeutet Wasser im Antrieb.", see: true, yes: "Ja", no: "Niedrig oder milchig" },
  trimmoel: { q: "Stimmt der Stand im Behälter der Trimmpumpe?", how: "Bei ganz abgesenktem Antrieb ablesen.", see: true, yes: "Ja", no: "Zu niedrig" },
  trimmpumpe: { q: "Läuft der Trimmmotor hörbar an?", how: "Taste kurz drücken und an der Pumpe hören. Sicherung danebenliegend prüfen.", see: true, yes: "Ja", no: "Nein" },
  servo: { q: "Stimmt der Stand der Servolenkflüssigkeit?", how: "Motor aus, Peilstab im Behälterdeckel ablesen.", see: true, yes: "Ja", no: "Zu niedrig" },
};

// sym: Gewicht je Beobachtung, ev: Gewicht je Messbefund, chk: [Gewicht bei gutem, bei schlechtem Prüfergebnis]
const c = (id, name, part, see, fix, sym, ev, chk) => ({ id, name, part, see, fix, sym, ev, chk });
export const CAUSES = [
  c("einlass", "Wassereinlass am Antrieb zugesetzt", "intake", true, "Einlass freiräumen, danach Temperatur im Leerlauf und unter Last beobachten.", { heiss: 3, begrenzt: 1 }, { temp_hi: 2, c_abgas: 4, temp_last: 2, wasserfluss: 3 }, { einlass: [-4, 6], auspuffwasser: [-3, 2] }),
  c("impeller", "Impeller der Seewasserpumpe verschlissen", "pump", false, "Impeller und Dichtungen ersetzen, abgerissene Flügelstücke vollständig entfernen.", { heiss: 3, begrenzt: 1 }, { temp_hi: 2, c_abgas: 4, temp_last: 2, wasserfluss: 2 }, { impeller: [-6, 6], auspuffwasser: [-3, 3], einlass: [1, -2] }),
  c("riemen", "Keilrippenriemen lose oder gerissen", "belt", true, "Riemen spannen oder ersetzen. Ursache für den Verschleiß suchen.", { heiss: 1, laedt_nicht: 2 }, { temp_hi: 1, volt_lo: 1 }, { keilriemen: [-6, 7] }),
  c("thermostat", "Thermostat öffnet nicht", "thermostat", false, "Thermostat mit Dichtung ersetzen, Öffnungstemperatur vorher im Wasserbad prüfen.", { heiss: 2 }, { temp_hi: 2 }, { auspuffwasser: [1, 0], einlass: [1, -2], impeller: [1, -2] }),
  c("thermostat_offen", "Thermostat schließt nicht", "thermostat", false, "Thermostat ersetzen. Dauerhaft zu kalter Betrieb erhöht Verschleiß und Verbrauch.", { unrund: 0.5 }, { temp_lo: 4 }, {}),
  c("kuehlmittel", "Kühlmittelverlust im geschlossenen Kreis", "thermostat", true, "Erst abkühlen lassen, dann passendes Kühlmittel nachfüllen und das Leck suchen.", { heiss: 2 }, { temp_hi: 1, kuehlstand: 5 }, { kuehlstand: [-6, 6] }),
  c("kruemmer", "Krümmer oder Abgasknie innen verkrustet", "manifold", false, "Teile abbauen und auf Durchgang prüfen. Verkrustete Teile ersetzen, da Wasser in Zylinder gelangen kann.", { heiss: 1.5, unrund: 0.5 }, { temp_last: 2, c_abgas: 3 }, { auspuffwasser: [-1, 2], impeller: [1, -1] }),
  c("oelmangel", "Zu wenig Motoröl", "oil", true, "Zugelassenes Öl nachfüllen und Verlust suchen. Erst starten, wenn der Stand stimmt.", { oel: 4, begrenzt: 1 }, { oil_lo: 3, oelstand: 5 }, { oelstand: [-6, 7] }),
  c("oelverduennt", "Motoröl mit Wasser oder Benzin vermischt", "oil", false, "Nicht starten. Ursache klären, danach Öl und Filter wechseln.", { oel: 2, unrund: 0.5 }, { oil_lo: 2 }, { oelfarbe: [-5, 8] }),
  c("oelsensor", "Öldrucksensor oder Verkabelung fehlerhaft", "sensor", false, "Stecker und Leitung prüfen, Sensor erst nach der Gegenmessung ersetzen.", { oel: 2 }, { oil_lo: 1, c_oel: 7 }, { oelmano: [6, -6], oelstand: [1, -1] }),
  c("oelpumpe", "Verschleiß an Ölpumpe oder Lagern", "oil", false, "Nicht weiterfahren. Motor in der Werkstatt öffnen lassen.", { oel: 1.5, geraeusch: 0.5 }, { oil_lo: 2 }, { oelmano: [-6, 6], oelstand: [1, -1] }),
  c("batterie", "Starterbatterie entladen oder defekt", "battery", true, "Laden oder überbrücken. Kapazität und Kaltstartstrom mit der Vorgabe im Handbuch vergleichen.", { stumm: 4, startet_nicht: 1, laedt_nicht: 1.5 }, { volt_ruhe: 4 }, { ruhespannung: [-5, 5] }),
  c("klemmen", "Klemme, Masse oder Hauptschalter mit schlechtem Kontakt", "battery", true, "Hauptschalter schalten, Klemmen reinigen und festziehen. Minuspol zuerst lösen.", { stumm: 3, laedt_nicht: 2, startet_nicht: 0.5 }, { volt_lo: 1, volt_ruhe: 1 }, { klemmen: [-5, 6] }),
  c("neutral", "Neutralschalter gibt den Start nicht frei", "shift", true, "Hebel sauber in Neutral stellen. Schaltzug und Schalter später einstellen lassen, nicht überbrücken.", { stumm: 2.5 }, {}, { neutral: [-2, 7], ruhespannung: [1, -1] }),
  c("anlasser", "Anlasser oder Magnetschalter defekt", "starter", false, "Spannung am Anlasser beim Startversuch messen, erst danach tauschen.", { stumm: 2 }, {}, { ruhespannung: [2, -2], klemmen: [1, -2], neutral: [1, -4] }),
  c("lima", "Lichtmaschine lädt nicht", "alternator", false, "Ausgang und Erregerleitung messen, danach Lichtmaschine instand setzen.", { laedt_nicht: 3 }, { volt_lo: 3, ladekontrolle: 2 }, { ladespannung: [-6, 4], keilriemen: [1, -3], klemmen: [1, -2] }),
  c("regler", "Laderegler regelt zu hoch", "alternator", false, "Nicht lange weiterfahren, Überspannung schadet Batterie und Elektronik. Regler ersetzen.", {}, { volt_hi: 6 }, {}),
  c("notaus", "Quickstopp unterbricht die Zündung", "shift", true, "Clip richtig einsetzen. Einen defekten Schalter ersetzen, nicht überbrücken.", { startet_nicht: 2.5 }, { notaus: 5 }, { notaus: [-5, 7] }),
  c("kraftstoffmangel", "Kraftstoffmangel oder geschlossenes Tankventil", "fuel", true, "Tanken, Ventil öffnen, Tankentlüftung prüfen.", { startet_nicht: 2.5, unrund: 1.5 }, { benzindruck: 2 }, { tank: [-6, 7] }),
  c("filter", "Kraftstofffilter mit Wasser oder Schmutz belegt", "fuel", false, "Filter ersetzen und Tank auf Wasser prüfen.", { unrund: 2.5, startet_nicht: 1.5 }, { rpm_lo: 1, benzindruck: 2, wasser_benzin: 5 }, { filter: [-6, 7], tank: [1, -1] }),
  c("kraftstoffpumpe", "Kraftstoffpumpe, Relais oder Sicherung ausgefallen", "fuel", false, "Sicherung und Relais prüfen, danach Kraftstoffdruck messen.", { startet_nicht: 2.5, unrund: 1 }, { benzindruck: 3, c_pumpe: 7 }, { pumpe_hoerbar: [-3, 5], tank: [1, -2] }),
  c("zuendung", "Zündkerzen, Spule oder Kabel fehlerhaft", "ignition", false, "Auffälligen Zylinder über Kerzenbild und Spulentausch eingrenzen.", { unrund: 3, startet_nicht: 1 }, { rpm_lo: 1 }, { kerzen: [-4, 5], filter: [1, -1] }),
  c("schutz", "Motorschutz begrenzt die Leistung", "ecu", true, "Bei Volvo Penta begrenzt der Schutz auf höchstens 2500 U/min. Auslöser beheben statt den Schutz zu umgehen. Gespeicherte Fehler auslesen lassen, nicht löschen.", { unrund: 1, begrenzt: 5 }, { schutz: 6, horn: 2, temp_hi: 1, oil_lo: 1, c_abgas: 1 }, {}),
  c("ectsensor", "Kühlmittelsensor oder Verkabelung fehlerhaft", "thermostat", false, "Temperatur mit einem Thermometer gegenprüfen, Stecker und Leitung vor dem Sensor prüfen.", { heiss: 0.5 }, { c_ect: 7 }, {}),
  c("kwsensor", "Kurbel- oder Nockenwellensensor ohne sauberes Signal", "ignition", false, "Stecker, Leitung und Sensorabstand prüfen, danach Signal messen.", { startet_nicht: 1.5 }, { c_kw: 7 }, { pumpe_hoerbar: [0.5, -1] }),
  c("einspritz", "Einspritzventil oder seine Leitung fehlerhaft", "fuel", false, "Widerstand der Ventile vergleichen und Leitung zum Steuergerät prüfen.", { unrund: 1 }, { c_inj: 7 }, {}),
  c("drossel", "Drosselklappe, Leerlaufsteller oder Gassensor fehlerhaft", "ecu", false, "Mechanik auf Leichtgang und Stecker auf Korrosion prüfen, danach Sensorwerte auslesen.", { unrund: 1 }, { c_gas: 7 }, {}),
  c("mapsensor", "Saugrohrdrucksensor oder Leitung fehlerhaft", "ecu", false, "Stecker und Leitung prüfen, danach Signal messen.", { unrund: 0.5 }, { c_map: 7 }, {}),
  c("relais", "Zündungsrelais oder Sicherung fehlerhaft", "ecu", true, "Sicherungen und Relaissitz prüfen, danach Ansteuerung messen.", { startet_nicht: 1.5 }, { c_relais: 7 }, { pumpe_hoerbar: [-1, 2] }),
  c("versorgung", "Kurzschluss in der 5-V-Versorgung der Sensoren", "ecu", false, "Sensoren einzeln abstecken, bis die Spannung zurückkehrt.", {}, { c_ref: 7 }, {}),
  c("steuergeraet", "Steuergerät meldet einen internen Fehler", "ecu", false, "Erst Versorgung und Masse messen. Austausch nur nach Bestätigung mit dem Diagnosewerkzeug.", {}, { c_ecu: 7 }, {}),
  c("summer", "Warnsummer oder Leitung defekt", "ecu", false, "Summer vor der nächsten Fahrt instand setzen, sonst bleibt ein Alarm stumm.", {}, { c_summer: 7 }, {}),
  c("propeller", "Propeller beschädigt oder umwickelt", "prop", true, "Leine entfernen, bei Schaden Ersatzpropeller montieren. Langsam zurückfahren.", { geraeusch: 3, kein_schub: 1.5, unrund: 0.5 }, { rpm_lo: 1.5 }, { propeller: [-5, 6] }),
  c("nabe", "Propellernabe rutscht durch", "prop", true, "Mit wenig Gas zurückfahren, Nabeneinsatz oder Propeller ersetzen.", { kein_schub: 4 }, { rpm_hi: 2 }, { nabe: [-5, 6], propeller: [0.5, 0] }),
  c("kupplung", "Schaltung oder Klauenkupplung greift nicht", "gear", false, "Schaltzug einstellen lassen, Antrieb nicht mehr belasten.", { kein_schub: 2, geraeusch: 1 }, {}, { nabe: [2, -2], getriebeoel: [-0.5, 1] }),
  c("getriebe", "Wasser oder Ölmangel im Z-Antrieb", "gear", false, "Antrieb nicht belasten. Druckprobe und Dichtungen in der Werkstatt.", { geraeusch: 2 }, {}, { getriebeoel: [-5, 7] }),
  c("kardan", "Kreuzgelenke oder Antriebslager verschlissen", "bellows", false, "Antrieb abbauen, Gelenke, Lager und Faltenbalg gemeinsam prüfen.", { geraeusch: 2.5 }, {}, { propeller: [1, -2], getriebeoel: [0.5, 0] }),
  c("trimmoel", "Zu wenig Öl oder Leck in der Trimmhydraulik", "trim", true, "Trimmöl nachfüllen und Leitungen am Spiegel auf Leck prüfen.", { trimm: 3 }, {}, { trimmoel: [-5, 6], trimmpumpe: [1, -3] }),
  c("trimmstrom", "Trimmpumpe ohne Strom", "trim", true, "Sicherung und Anschlüsse prüfen, danach Relais und Motor.", { trimm: 3 }, { volt_ruhe: 1 }, { trimmpumpe: [-5, 6], ruhespannung: [0.5, 1] }),
  c("servo", "Servolenkung mit zu wenig Flüssigkeit", "steer", true, "Zugelassene Flüssigkeit nachfüllen und Leck suchen.", { lenkung: 3 }, {}, { servo: [-5, 6] }),
  c("servoriemen", "Servopumpe wird nicht angetrieben", "belt", true, "Riemen spannen oder ersetzen.", { lenkung: 2 }, {}, { keilriemen: [-5, 6] }),
  c("lenkmechanik", "Lenkzug oder Lenklager schwergängig", "steer", false, "Lenkung gelöst vom Antrieb prüfen, schwergängiges Teil ersetzen.", { lenkung: 2 }, {}, { servo: [1, -1], keilriemen: [1, -1] }),
];

const STATUS1 = { 0: "check_engine", 1: "uebertemp", 2: "oeldruck", 3: "oelstand", 4: "benzindruck", 5: "spannung", 6: "kuehlstand", 7: "wasserfluss", 8: "wasser_benzin", 9: "ladekontrolle", 12: "drehzahl", 15: "notaus" };
const STATUS2 = { 2: "schutz" };
export const STATUS_TEXT = {
  check_engine: "Motorkontrollleuchte", uebertemp: "Übertemperatur", oeldruck: "Niedriger Öldruck", oelstand: "Niedriger Ölstand",
  benzindruck: "Niedriger Kraftstoffdruck", spannung: "Niedrige Bordspannung", kuehlstand: "Niedriger Kühlmittelstand", wasserfluss: "Wasserdurchfluss",
  wasser_benzin: "Wasser im Kraftstoff", ladekontrolle: "Ladekontrolle", drehzahl: "Drehzahlgrenze überschritten", notaus: "Not-Aus", schutz: "Leistung reduziert",
};

const de = (n, d = 0) => n.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmt = de;

// Mindestöldruck in bar: 1,24 ab 2000 U/min laut beiden Handbüchern. MerCruiser nennt zusätzlich 0,41 im Leerlauf,
// Volvo Penta keinen Leerlaufwert. Dort gilt unter 2000 U/min nur fehlender Druck als Befund.
export function oilMin(rpm, m = MOTORS["45-250"]) {
  if (rpm >= 2000) return 1.24;
  if (m.idleOil === null) return 0.1;
  if (rpm <= 650) return m.idleOil;
  return m.idleOil + (rpm - 650) / 1350 * (1.24 - m.idleOil);
}

// Bewertet einen Messpunkt. Ergebnis: [{flag, level: "stop"|"warn", key, text, src}]
export function judge(p, s) {
  const out = [], cool = coolOf(s), m = MOTORS[s.motor], has = v => typeof v === "number" && isFinite(v);
  const run = has(p.rpm) && p.rpm > 500;
  if (has(p.temp)) {
    if (p.temp >= cool.warn) out.push({ flag: "temp_hi", key: "temp", level: p.temp >= cool.stop ? "stop" : "warn", text: `Kühlmittel ${de(p.temp)} °C, ${cool.ref}`, src: p.temp >= cool.stop ? "Prototyp" : cool.src }); // Abschaltgrenze ist Entwurf, nur der Normalbereich steht im Handbuch
    else if (run && p.rpm > 1500 && p.temp < cool.lo - 15) out.push({ flag: "temp_lo", key: "temp", level: "warn", text: `Kühlmittel nur ${de(p.temp)} °C unter Last, ${cool.ref}`, src: "Prototyp" });
  }
  if (has(p.oil) && run) {
    const min = oilMin(p.rpm, m), none = m.idleOil === null && p.rpm < 2000;
    if (p.oil < min) out.push({ flag: "oil_lo", key: "oil", level: none || p.oil < min * 0.6 ? "stop" : "warn", text: none ? `Kaum Öldruck: ${de(p.oil, 2)} bar bei ${de(p.rpm)} U/min` : `Öldruck ${de(p.oil, 2)} bar bei ${de(p.rpm)} U/min, Richtwert mindestens ${de(min, 2)} bar`, src: none ? "Prototyp" : "Handbuch" });
  }
  if (has(p.volt)) {
    if (run && p.volt < 13.2) out.push({ flag: "volt_lo", key: "volt", level: "warn", text: `Bordspannung ${de(p.volt, 1)} V bei laufendem Motor, Laden erwartet ab 13,5 V`, src: "Prototyp" });
    if (p.volt > 15.2) out.push({ flag: "volt_hi", key: "volt", level: "warn", text: `Bordspannung ${de(p.volt, 1)} V ist zu hoch`, src: "Prototyp" });
    // Ohne Drehzahl ist unter 12,2 V trotzdem auffällig: zu wenig für Ruhe und für laufenden Motor.
    if (!has(p.rpm) && p.volt < 12.2) out.push({ flag: "volt_ruhe", key: "volt", level: "warn", text: `Bordspannung ${de(p.volt, 1)} V ist mit und ohne laufenden Motor zu niedrig`, src: "Prototyp" });
    if (has(p.rpm) && p.rpm === 0 && p.volt < 12.2) out.push({ flag: "volt_ruhe", key: "volt", level: "warn", text: `Ruhespannung ${de(p.volt, 1)} V, die Batterie ist weitgehend leer`, src: "Prototyp" });
  }
  if (has(p.rpm) && p.rpm > (m.limit ?? m.wot[1])) out.push({ flag: "rpm_hi", key: "rpm", level: "warn", text: m.limit ? `${de(p.rpm)} U/min liegen über dem Drehzahlbegrenzer von ${de(m.limit)}` : `${de(p.rpm)} U/min liegen über dem Vollgasbereich bis ${de(m.wot[1])}`, src: "Handbuch" });
  if (run && p.wot && p.rpm < m.wot[0]) out.push({ flag: "rpm_lo", key: "rpm", level: "warn", text: `Vollgas erreicht nur ${de(p.rpm)} U/min, vorgesehen sind ${de(m.wot[0])} bis ${de(m.wot[1])}`, src: "Handbuch" });
  return out;
}

/* ---------- Lücken: was sich nicht beurteilen lässt ---------- */
// Technisch mögliche Werte. Außerhalb liegt ein Tippfehler oder Sensorausfall vor, kein Motorzustand. Grenzen: Entwurf.
export const VALUES = {
  rpm: { name: "Drehzahl", unit: "U/min", min: 0, max: 9000 }, temp: { name: "Kühlmittel", unit: "°C", min: -30, max: 150 },
  oil: { name: "Öldruck", unit: "bar", min: -0.5, max: 15 }, volt: { name: "Bordspannung", unit: "V", min: 0, max: 20 },
};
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
  if (has("oil") && p.rpm > 500 && p.rpm < 2000 && m.idleOil === null && p.oil < 1.24 && !known.includes("oil")) add("oil_idle", `Öldruck ${de(p.oil, 2)} bar: Unter 2.000 U/min liegt für diesen Motor kein Handbuchwert vor.`);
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
    if (n * rec.step >= 3) { out.push({ key: "rec_oil_idle", text: `Aufzeichnung: ${g.text}` }); break; }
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

const median = a => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y), h = b.length >> 1; return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2; };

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

const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")} min`;
export { clock };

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
      if (st.n * rec.step < 3) continue;
      const v = last[f.key], old = found.get(f.flag);
      const worse = !old || (["temp_hi", "volt_hi", "rpm_hi"].includes(f.flag) ? v > old.v : f.level === "stop" && old.level !== "stop" || (f.level === old.level && v < old.v));
      if (worse) found.set(f.flag, { ...f, v, at: old ? old.at : st.t });
    }
    for (const k of [...streak.keys()]) if (!now.has(k)) streak.delete(k);
    for (const st of p.st || []) if (!found.has("st_" + st)) found.set("st_" + st, {
      flag: st, key: "st", at: p.t, src: "Statusmeldung", text: `Der Motor meldet: ${STATUS_TEXT[st]}`,
      level: ["uebertemp", "oeldruck"].includes(st) ? "stop" : "warn" });
  }
  const pts = rec.points.filter(p => p.rpm !== undefined && p.temp !== undefined && p.rpm > 500);
  if (found.has("temp_hi")) {
    const hi = pts.filter(p => p.rpm > 2500), lo = pts.filter(p => p.rpm < 1500);
    if (hi.length > 5 && lo.length > 5 && Math.max(...hi.map(p => p.temp)) - median(lo.map(p => p.temp)) > 10)
      found.set("temp_last", { flag: "temp_last", key: "temp", level: "warn", at: null, src: "Prototyp", text: "Die Temperatur ist unter Last über 10 °C höher als im Leerlauf" });
  }
  return [...found.values()].map(f => ({ ...f, rec: true }));
}

export const emptyState = () => ({ motor: "vp-50gxi", gen: "unknown", cooling: "std", place: "see", hours: "", symptoms: [], rpm: "", temp: "", oil: "", volt: "", wot: false, horn: "none", dangers: [], codes: "", note: "", checks: {}, done: [], rec: null });
export const num = v => { const t = String(v ?? "").trim().replace(",", "."); return /^-?\d+(\.\d+)?$/.test(t) ? +t : null; };

const ALIAS = { uebertemp: "temp_hi", oeldruck: "oil_lo", spannung: "volt_lo", drehzahl: "rpm_hi" };

export function diagnose(s) {
  const p = { wot: s.wot };
  for (const k of KEYS) if (!inputIssue(k, s[k])) { const v = num(s[k]); if (v !== null) p[k] = v; }
  const rec = cleanRecording(s.rec), findings = [...judge(p, s), ...judgeRecording(rec, s)];
  const gaps = [...KEYS.map(k => ({ key: k, text: inputIssue(k, s[k]) })).filter(g => g.text), ...pointGaps(p, s), ...codeGaps(s), ...recordingGaps(s.rec, rec, s)];
  const h = HORNS[s.horn]; if (h?.level) findings.push({ flag: h.flag || "horn", level: h.level, text: h.text, src: "Handbuch" });
  if (codesKnown(s)) for (const k of codesIn(s.codes)) if (CODES[k]) findings.push({ flag: CODES[k].flag, level: CODES[k].level, src: "Codeverzeichnis", text: `Code ${k}: ${CODES[k].t}${s.gen === "unknown" ? ", gültig für GXi-F" : ""}` });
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

  const stop = findings.some(f => f.level === "stop") || s.symptoms.some(k => k === "heiss" || k === "oel")
    || causes.some(x => x.proven && x.id === "oelverduennt");
  const sea = s.place === "see", gapText = gaps.map(g => g.text).join(" ");
  const missing = KEYS.filter(k => p[k] === undefined && !rec?.points.some(q => q[k] !== undefined)).map(k => VALUES[k].name);
  let v;
  if (s.dangers.length) v = { level: "stop", title: s.dangers.includes("wasser") && s.dangers.length === 1 ? "Erst das Wasser stoppen" : "Nicht starten", text: [
    s.dangers.includes("benzin") && "Zündung und Verbraucher aus, keine Funken, Motorraum lüften. Erst wenn das Leck gefunden und der Geruch weg ist, weitermachen.",
    s.dangers.includes("rauch") && "Motor und Kraftstoffzufuhr abstellen, Feuerlöscher bereithalten, Motorraum nicht weit öffnen.",
    s.dangers.includes("wasser") && "Eintrittsstelle suchen, Seeventile schließen, lenzen. Rettungswesten anlegen.",
    sea && "Besteht Gefahr für Personen, Notruf über UKW-Kanal 16 absetzen."].filter(Boolean).join(" ") };
  else if (stop) v = { level: "stop", title: "Motor abstellen", text: (sea ? "Boot erst aus der Gefahrenzone bringen und ankern. " : "") + "Mit abgestelltem Motor prüfen und erst wieder starten, wenn die Ursache gefunden ist." };
  else if (findings.length) v = { level: "warn", title: "Last verringern und prüfen", text: "Mindestens ein Wert ist auffällig. " + (sea && isVP(s) && flags.has("temp_hi") ? "Leerlauf, kurz rückwärts, dann vorwärts einkuppeln, das kann den Einlass freispülen. Fällt die Temperatur nicht in 2 bis 3 Minuten, abstellen." : sea ? "Mit wenig Gas den nächsten Hafen ansteuern und die Anzeigen beobachten." : "Vor der nächsten Fahrt die Ursache klären.") };
  else if (s.symptoms.length) v = { level: "warn", title: "Erst prüfen, dann tauschen", text: "Die Beobachtung passt zu mehreren Ursachen. Die Prüfungen unten grenzen sie ein." };
  else if (gaps.length) v = { level: "unknown", title: "Nicht beurteilbar", text: gapText + (sea ? " Bis das geklärt ist, Anzeigen beobachten und bei Alarm den Motor abstellen." : " Vor der nächsten Fahrt klären.") };
  else if (Object.keys(p).length > 1 || s.rec) v = { level: "ok", title: "Keine Auffälligkeit gefunden", text: "Die vorhandenen Werte liegen im erwarteten Bereich. " + (missing.length ? `Nicht eingetragen: ${missing.join(", ")}. ` : "") + "Das ersetzt keine Wartung und keine Prüfung vor Ort." };
  else v = { level: "none", title: "Was macht der Antrieb?", text: "Beobachtung wählen, Messwerte eintragen oder eine Aufzeichnung laden. Die Auswertung erscheint sofort." };
  if (v.level === "warn" && gaps.length) v = { ...v, text: `${v.text} Nicht beurteilt: ${gapText}` };
  return { findings, gaps, causes, cleared, checks, verdict: v, flags: [...flags] };
}

/* ---------- Aufzeichnungen einlesen ---------- */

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
    if (!can.pts.length) throw new Error(`${de(can.frames)} CAN-Telegramme gelesen, aber keine Motordaten nach NMEA 2000 (PGN 127488 oder 127489). Reines SmartCraft wird noch nicht entschlüsselt.`);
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
