// Beobachtungen, Gefahren, Prüfungen und Ursachen. Alles Entwurf, Freigabe in reviews.js.
import { auto } from "../format.js";
import { lim } from "./limits.js";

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
export const DANGERS = {
  benzin: "Benzingeruch",
  rauch: "Rauch oder Brandgeruch",
  wasser: "Wasser im Boot",
};

// Diese Beobachtungen verlangen das Abstellen, auch ohne Messwert.
export const STOP_SYMPTOMS = ["heiss", "oel"];
export const DANGER_TEXT = {
  benzin: "Zündung und Verbraucher aus, keine Funken, Motorraum lüften. Erst wenn das Leck gefunden und der Geruch weg ist, weitermachen.",
  rauch: "Motor und Kraftstoffzufuhr abstellen, Feuerlöscher bereithalten, Motorraum nicht weit öffnen.",
  wasser: "Eintrittsstelle suchen, Seeventile schließen, lenzen. Rettungswesten anlegen.",
};
export const FLUSH = "Leerlauf, kurz rückwärts, dann vorwärts einkuppeln, das kann den Einlass freispülen. Fällt die Temperatur nicht in 2 bis 3 Minuten, abstellen.";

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
  ruhespannung: { q: `Hat die Starterbatterie in Ruhe mindestens ${auto(lim("volt.rest"))} V?`, how: "Motor aus, Verbraucher aus, direkt an den Polen messen.", see: true, yes: "Ja", no: "Weniger" },
  klemmen: { q: "Sind Batterieklemmen und Hauptschalter fest und sauber?", how: "Hauptschalterstellung prüfen, Klemmen von Hand auf Spiel und Korrosion prüfen.", see: true, yes: "Ja", no: "Lose oder korrodiert" },
  ladespannung: { q: `Erreicht die Spannung bei laufendem Motor mindestens ${auto(lim("volt.charge"))} V?`, how: "An der Batterie messen, abseits von Riemen und drehenden Teilen.", see: true, yes: "Ja", no: "Nein" },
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
