# Antriebsdiagnose

Prototyp zur Fehlersuche an Bootsantrieben, zuerst Volvo Penta 5.0 GXi. Liest nur, sendet nichts an das Boot.

**Klickdummy:** Abschaltgrenzen, Ursachen und Prüfschritte sind ungeprüfte Entwürfe. Nicht für Entscheidungen an Bord verwenden.

| Befehl | Zweck |
|---|---|
| `npm test` | Tests mit Abdeckung, braucht Node 24 |
| `npm start` | Klickdummy ohne Server unter http://127.0.0.1:8080 |

| Datei | Aufgabe |
|---|---|
| `app/engine.js` | Auswertung: Messwerte, Lücken, Einstufung |
| `app/recording.js` | CSV und NMEA 2000 einlesen |
| `app/rules/limits.js` | Alle Grenzwerte und Motoren. Einziger Ort für Zahlen |
| `app/rules/causes.js`, `signals.js`, `places.js` | Ursachen, Prüfungen, Codes, Warntöne, Fundstellen |
| `app/rules/sources.js`, `reviews.js`, `registry.js` | Quellen, Freigaben, Verzeichnis aller Regeln |
| `app/regeln.html` | Prüfliste für die fachliche Freigabe |
| `app/app.js` | Eingaben, Darstellung, Speichern, KI-Anfrage |
| `app/localstore.js`, `remotestore.js` | Fallspeicher im Browser oder auf dem eigenen Server |
| `app/state.js`, `transfer.js` | Fall prüfen, Fälle als Datei mitnehmen |
| `server/` | Anmeldung, Fallspeicher, Datenbankschema |
| `ops/` | Einrichten, Sichern, Wiederherstellung prüfen |
| `ops/server/` | Abgesicherter Heimserver an der Fritzbox, siehe [Anleitung](ops/server/README.md) |
| `app/index.html` | Aufbau, Gestaltung, Zeichnungen |

`.github/workflows/pages.yml` testet jeden Push auf `main` und veröffentlicht danach nur den Ordner `app/`.

Schriften: SIL Open Font License 1.1, siehe `app/fonts/OFL.txt`.

## Regeln freigeben

1. Regel in `regeln.html` prüfen, Prüfzeichen notieren.
2. In `app/rules/reviews.js` eintragen: `"volt.rest": { by: "Kürzel", on: "2027-01-10", print: "Prüfzeichen" }`. Das Repository ist öffentlich, deshalb Kürzel oder Rolle statt Name.
3. `npm test` ausführen. Der Test schlägt fehl, wenn sich eine freigegebene Regel geändert hat.

## Eigener Server mit Datenbank

Braucht Podman oder Docker mit Compose. Mit Docker `podman` durch `docker` ersetzen.

```bash
ops/setup.sh                                        # einmalig: Datenbankpasswort erzeugen
podman compose up -d --build                        # App unter http://127.0.0.1:8080
podman compose exec app node admin.js add <name>    # Konto anlegen
ops/backup.sh                                       # Datenbank sichern
ops/restore-test.sh                                 # letzte Sicherung in einer Probedatenbank prüfen
```

Fälle aus dem Klickdummy: dort „Fälle als Datei sichern“, auf dem Server „Fälle aus Datei übernehmen“.

Servertests brauchen ein leeres Postgres: `cd server && npm ci && TEST_DATABASE_URL=postgres://…/diag_test npm test`. Der Inhalt dieser Datenbank wird gelöscht.
