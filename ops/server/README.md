# Heimserver an der Fritzbox

Die App läuft auf einem eigenen Rechner mit Ubuntu Server 26.04 im Heimnetz. Aus dem Internet ist sie nur über das WireGuard-VPN der Fritzbox erreichbar. Es gibt keine Portfreigabe.

```
unterwegs ── WireGuard ──> Fritzbox ──> Omen: Firewall ──> Caddy (HTTPS, 443) ──> App ──> Postgres
zu Hause  ── WLAN/LAN ───────────────^                                        (nur intern erreichbar)
```

## Schutzmaßnahmen

| Ebene | Maßnahme |
|---|---|
| Fritzbox | Keine Portfreigaben, Zugang von außen nur mit VPN-Schlüssel |
| Firewall | Alles gesperrt außer SSH und HTTPS aus dem Heimnetz. Gilt auch dann, wenn an der Fritzbox versehentlich ein Port offen ist |
| SSH | Nur mit Schlüssel, nur ein Benutzer, kein root |
| Verbindung | HTTPS mit eigener Zertifizierungsstelle, Sitzungscookie nur über HTTPS |
| App | Konten mit Passwort ab 12 Zeichen, Sperre nach 10 Anmeldeversuchen in 15 Minuten |
| Container | Schreibgeschützt (App, Caddy), minimale Rechte, Speichergrenzen. App und Datenbank können keine Verbindungen nach außen aufbauen |
| Updates | Ubuntu täglich, Container wöchentlich. Startet die neue App nicht, läuft die vorige weiter |
| Sicherung | Täglich, 14 Tage aufbewahrt, wöchentlich probeweise wiederhergestellt, auf Wunsch verschlüsselte Zweitkopie |
| Platte | Verschlüsselung bei der Installation wählen |

## 1. Windows sichern

**Die Installation löscht die gewählte Platte vollständig.** Vorher:

1. Eigene Dateien auf eine externe Platte kopieren und dort stichprobenartig öffnen. Auch Browser-Lesezeichen, Passwörter, Spielstände und Dateien außerhalb von „Dokumente“.
2. Windows-Lizenz mit dem Microsoft-Konto verknüpfen, falls Windows später zurück soll.
3. BitLocker-Wiederherstellungsschlüssel notieren, falls die Platte verschlüsselt ist.
4. Externe Platte abziehen, bevor die Installation startet.

Der Omen X P1000 hat laut Windows nur eine SSD mit 512 GB. Die Sicherung braucht deshalb ein externes Ziel.

## 2. Ubuntu Server installieren

1. ISO von <https://ubuntu.com/download/server> laden, Prüfsumme vergleichen, auf einen USB-Stick schreiben (z. B. mit Rufus).
2. Omen per **Netzwerkkabel** an die Fritzbox anschließen, vom Stick starten (HP: F9 für das Bootmenü, F10 für das BIOS).
3. Im Installer: ganze Platte verwenden, **LUKS-Verschlüsselung einschalten**, Kennwort im Passwortmanager ablegen, OpenSSH-Server installieren, keine Zusatzpakete.
4. Falls Akkupacks am Omen stecken, für den Dauerbetrieb abnehmen und das Netzteil verwenden.
5. Im BIOS, falls vorhanden: nach Stromausfall automatisch einschalten. Secure Boot eingeschaltet lassen.

Folge der Verschlüsselung: Nach jedem Neustart muss jemand am Rechner das Kennwort eingeben. Deshalb startet der Server nach Updates nicht von selbst neu. `check.sh` meldet, wenn ein Neustart nötig ist.

## 3. Fritzbox einstellen

Die Bezeichnungen können je nach FRITZ!OS leicht abweichen. WireGuard braucht FRITZ!OS 7.50 oder neuer.

| Wo | Einstellung |
|---|---|
| System > Update | FRITZ!OS aktuell, automatische Updates an |
| Heimnetz > Netzwerk > Omen bearbeiten | IPv4-Adresse dauerhaft zuweisen |
| Internet > Freigaben > Portfreigaben | Für den Omen keine Freigabe, „Selbstständige Portfreigaben“ aus, kein Exposed Host |
| Internet > MyFRITZ!-Konto | Konto anlegen, damit das VPN die Fritzbox auch bei wechselnder Adresse findet |
| Internet > Freigaben > FRITZ!Box-Dienste | Internetzugriff auf die Fritzbox über HTTPS aus, wenn nicht gebraucht |
| Internet > Freigaben > VPN (WireGuard) | Verbindung hinzufügen > Einzelgerät. Für jedes Gerät eine eigene Verbindung, QR-Code mit der WireGuard-App scannen |

- Geht ein Gerät verloren, dessen WireGuard-Verbindung in der Fritzbox löschen.
- Bei DS-Lite oder CGNAT hat der Anschluss keine eigene öffentliche IPv4-Adresse. Das VPN klappt dann höchstens über IPv6. Test: WLAN am Handy aus, VPN an, App öffnen.
- Geräte im Gastnetz erreichen den Server nicht. Fremde und unsichere Geräte gehören dorthin.

## 4. Server einrichten

Vom eigenen Rechner aus den SSH-Schlüssel übertragen. Danach ist die Anmeldung mit Passwort abgeschaltet.

```bash
ssh-keygen -t ed25519            # nur falls noch kein Schlüssel vorhanden ist
ssh-copy-id <benutzer>@<ip-des-omen>
ssh <benutzer>@<ip-des-omen>
```

Unter Windows fehlt `ssh-copy-id`. Dort in PowerShell: `type $env:USERPROFILE\.ssh\id_ed25519.pub | ssh <benutzer>@<ip> "mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys"`

Auf dem Server:

```bash
sudo git clone https://github.com/aoberting/seatron_health /opt/seatron_health
cd /opt/seatron_health
sudo ops/server/install.sh                # legt /etc/seatron/server.conf an
sudo nano /etc/seatron/server.conf        # Benutzer, Name und Heimnetz prüfen
sudo ops/server/install.sh                # richtet alles ein und prüft es
sudo docker compose exec app node admin.js add <name>
```

Die laufende SSH-Sitzung offen lassen und die Anmeldung in einem zweiten Fenster testen, bevor sie geschlossen wird.

Docker gehört nicht zum Kernbestand von Ubuntu. Für längere Sicherheitsupdates der Docker-Pakete lohnt sich [Ubuntu Pro](https://ubuntu.com/pro), für den Privatgebrauch kostenlos: `sudo pro attach`.

## 5. Zertifikat auf den Geräten

Ohne diesen Schritt warnt der Browser. Die Datei `seatron-ca.crt` liegt im Home-Verzeichnis auf dem Server:

```bash
scp <benutzer>@omen.fritz.box:seatron-ca.crt .
```

| Gerät | Installation |
|---|---|
| Windows | Doppelklick > Zertifikat installieren > Vertrauenswürdige Stammzertifizierungsstellen |
| macOS | Schlüsselbundverwaltung > importieren > „Immer vertrauen“ |
| iPhone, iPad | Datei öffnen, Profil laden, dann Einstellungen > Allgemein > Info > Zertifikatsvertrauenseinstellungen einschalten |
| Android | Einstellungen > Sicherheit > Zertifikat installieren > CA-Zertifikat |

Den Fingerabdruck mit der Ausgabe von `install.sh` vergleichen. Nur auf eigenen Geräten installieren: Wer den Server übernimmt, könnte damit Zertifikate ausstellen, denen diese Geräte vertrauen.

Danach läuft die App unter **https://omen.fritz.box**. Der Aufruf über die IP-Adresse funktioniert nicht.

## Betrieb

| Befehl in `/opt/seatron_health` | Zweck |
|---|---|
| `sudo ops/server/check.sh` | Schutzmaßnahmen, Dienste und Sicherung prüfen |
| `sudo git pull --ff-only && sudo ops/server/update.sh` | Neue App-Version übernehmen |
| `sudo ops/server/backup.sh` | Sofort sichern |
| `sudo docker compose logs -f app` | Protokoll der App |
| `sudo docker compose exec app node admin.js password <name>` | Passwort ändern, beendet alle Sitzungen |

`check.sh` meldet Fehler nur beim Aufruf, es verschickt nichts. Einmal im Monat ausführen.

**Zweitkopie:** Die tägliche Sicherung liegt auf derselben Platte wie die Datenbank. Für eine Kopie auf USB-Platte: auf dem eigenen Rechner mit `age-keygen` ein Schlüsselpaar erzeugen, den öffentlichen Schlüssel und den Ordner in `/etc/seatron/server.conf` eintragen. Der private Schlüssel bleibt vom Server weg, sonst schützt die Verschlüsselung nicht.

**Wiederherstellen:**

```bash
sudo docker compose stop app
sudo docker compose exec -T db pg_restore -U diag -d diag --clean --if-exists --exit-on-error < /var/backups/seatron/diag-<datum>.dump
sudo docker compose start app
```

Dafür in eine root-Shell wechseln (`sudo -i`), weil nur root die Sicherungen lesen darf.

## Optional: lokales Qwen-Modell

Abgeschaltet, solange niemand es einschaltet. Die App braucht es nicht und nutzt es bisher auch nicht: Der Knopf „Fall einschätzen lassen“ ist noch nicht daran angebunden.

```bash
# Einmalig, danach neu starten. Die GTX 1080 braucht den Treiberzweig 580: Ab 590 unterstützt NVIDIA die 10er-Reihe unter Linux nicht mehr.
sudo apt install linux-modules-nvidia-580-server-generic nvidia-headless-no-dkms-580-server nvidia-utils-580-server

nvidia-smi                                     # zeigt Karte und Grafikspeicher
sudo ops/server/ki.sh an                       # wählt das Modell nach Grafikspeicher
sudo ops/server/ki.sh frage "Was prüft man bei niedrigem Öldruck zuerst?"
sudo ops/server/ki.sh aus
```

Auf der GTX 1080 mit 8 GB läuft `qwen3.5:4b` (Download rund 3,4 GB). Auf anderen Karten nimmt das Skript ab 12 GB `qwen3.5:9b` und unter 8 GB `qwen3.5:2b`.

`qwen3.5:9b` passt mit 8 GB Grafikspeicher nicht ganz auf die Karte und wäre deutlich langsamer. Ausprobieren geht mit `ki.sh an qwen3.5:9b`. Vom Arbeitsspeicher bekommt das Modell höchstens 8 GB, damit App und Datenbank weiterlaufen.

Das Modell hat im Betrieb weder einen offenen Port noch Internetzugang. Seine Antworten sind keine Freigabe für Arbeiten an Bord.
