# Antriebsdiagnose

Prototyp zur Fehlersuche an Bootsantrieben, zuerst Volvo Penta 5.0 GXi. Liest nur, sendet nichts an das Boot.

**Klickdummy:** Abschaltgrenzen, Ursachen und Prüfschritte sind ungeprüfte Entwürfe. Nicht für Entscheidungen an Bord verwenden.

| Befehl | Zweck |
|---|---|
| `npm test` | Tests mit Abdeckung, braucht Node 24 |
| `npm start` | App unter http://127.0.0.1:8080 |

| Datei | Aufgabe |
|---|---|
| `app/engine.js` | Regelwerk, Grenzwerte, Dateiimport. Einziger Ort für Regeln |
| `app/app.js` | Eingaben, Darstellung, Speichern, KI-Anfrage |
| `app/localstore.js` | Fallspeicher im Browser, wenn die Seite außerhalb von Claude läuft |
| `app/index.html` | Aufbau, Gestaltung, Zeichnungen |

`.github/workflows/pages.yml` testet jeden Push auf `main` und veröffentlicht danach nur den Ordner `app/`.

Schriften: SIL Open Font License 1.1, siehe `app/fonts/OFL.txt`.
