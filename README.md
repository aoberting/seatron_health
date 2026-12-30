# Antriebsdiagnose

Prototyp zur Fehlersuche an Bootsantrieben, zuerst Volvo Penta 5.0 GXi. Liest nur, sendet nichts an das Boot.

**Klickdummy:** Abschaltgrenzen, Ursachen und Prüfschritte sind ungeprüfte Entwürfe. Nicht für Entscheidungen an Bord verwenden.

| Befehl | Zweck |
|---|---|
| `npm test` | Tests mit Abdeckung, braucht Node 24 |
| `npm start` | App unter http://127.0.0.1:8080 |

| Datei | Aufgabe |
|---|---|
| `app/engine.js` | Auswertung: Messwerte, Lücken, Einstufung |
| `app/recording.js` | CSV und NMEA 2000 einlesen |
| `app/rules/limits.js` | Alle Grenzwerte und Motoren. Einziger Ort für Zahlen |
| `app/rules/causes.js`, `signals.js`, `places.js` | Ursachen, Prüfungen, Codes, Warntöne, Fundstellen |
| `app/rules/sources.js`, `reviews.js`, `registry.js` | Quellen, Freigaben, Verzeichnis aller Regeln |
| `app/regeln.html` | Prüfliste für die fachliche Freigabe |
| `app/app.js` | Eingaben, Darstellung, Speichern, KI-Anfrage |
| `app/localstore.js` | Fallspeicher im Browser, wenn die Seite außerhalb von Claude läuft |
| `app/index.html` | Aufbau, Gestaltung, Zeichnungen |

`.github/workflows/pages.yml` testet jeden Push auf `main` und veröffentlicht danach nur den Ordner `app/`.

Schriften: SIL Open Font License 1.1, siehe `app/fonts/OFL.txt`.

## Regeln freigeben

1. Regel in `regeln.html` prüfen, Prüfzeichen notieren.
2. In `app/rules/reviews.js` eintragen: `"volt.rest": { by: "Kürzel", on: "2027-01-10", print: "Prüfzeichen" }`. Das Repository ist öffentlich, deshalb Kürzel oder Rolle statt Name.
3. `npm test` ausführen. Der Test schlägt fehl, wenn sich eine freigegebene Regel geändert hat.
