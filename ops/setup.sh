#!/usr/bin/env bash
# Legt .env mit einem zufälligen Datenbankpasswort an. Eine vorhandene Datei bleibt unverändert.
. "$(dirname "$0")/lib.sh"
if [ -e .env ]; then echo ".env ist schon vorhanden."; exit 0; fi
echo "DB_PASSWORD=$(openssl rand -hex 24)" > .env
echo ".env angelegt."
