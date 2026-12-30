#!/usr/bin/env bash
# Lokales Qwen-Modell ein- und ausschalten. Die App läuft unabhängig davon weiter.
set -euo pipefail
cd "$(dirname "$0")/../.."
stop() { echo "Abbruch: $*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || stop "Bitte mit sudo ausführen."
[ -e .env ] || stop "Zuerst ops/server/install.sh ausführen."
BASE=compose.yaml:ops/server/compose.server.yaml IMAGE=docker.io/ollama/ollama:latest
files() { sed -i "s|^COMPOSE_FILE=.*|COMPOSE_FILE=$1|" .env; }
model() { sed -n 's/^KI_MODELL=//p' .env; }

# Größtes Qwen 3.5, das mit 8K Kontext ganz in den Grafikspeicher passt.
choose() {
  local mib=$1
  if [ "$mib" -ge 11500 ]; then echo qwen3.5:9b; elif [ "$mib" -ge 7500 ]; then echo qwen3.5:4b; elif [ "$mib" -ge 3800 ]; then echo qwen3.5:2b
  else stop "Nur $mib MiB Grafikspeicher. Das reicht nicht für ein brauchbares Modell."; fi
}
toolkit() {
  command -v nvidia-ctk >/dev/null && return
  curl -fsSL https://nvidia.github.io/libnvidia-container/gpgkey | gpg --dearmor --yes -o /usr/share/keyrings/nvidia-container-toolkit-keyring.gpg
  curl -fsSL https://nvidia.github.io/libnvidia-container/stable/deb/nvidia-container-toolkit.list \
    | sed 's#deb https://#deb [signed-by=/usr/share/keyrings/nvidia-container-toolkit-keyring.gpg] https://#g' > /etc/apt/sources.list.d/nvidia-container-toolkit.list
  apt-get update -q; apt-get -y -q install nvidia-container-toolkit
  nvidia-ctk runtime configure --runtime=docker
  systemctl restart docker
}
# Zum Laden braucht das Modell Internet, im Betrieb nicht. Deshalb lädt ein eigener, kurzlebiger Container.
load() { docker run --rm -v antriebsdiagnose_modelle:/root/.ollama --entrypoint sh "$IMAGE" -c 'ollama serve >/dev/null 2>&1 & until ollama list >/dev/null 2>&1; do sleep 1; done; exec ollama pull "$0"' "$1"; }

case "${1:-}" in
  an)
    nvidia-smi >/dev/null 2>&1 || stop "Der NVIDIA-Treiber fehlt oder läuft nicht. Befehl siehe ops/server/README.md, danach neu starten."
    mib=$(nvidia-smi --query-gpu=memory.total --format=csv,noheader,nounits | sort -n | tail -1)
    m=${2:-$(choose "$mib")}
    echo "Grafikspeicher: $mib MiB, Modell: $m"
    toolkit; docker pull -q "$IMAGE"; load "$m"
    sed -i '/^KI_MODELL=/d' .env; echo "KI_MODELL=$m" >> .env
    files "$BASE:ops/server/compose.ki.yaml"
    docker compose up -d --wait --wait-timeout 180 ki || { files "$BASE"; stop "Das Modell startet nicht und bleibt aus. Die App läuft weiter."; }
    echo "Eingeschaltet. Test: sudo ops/server/ki.sh frage \"Was prüft man bei niedrigem Öldruck zuerst?\"";;
  aus)
    if grep -q compose.ki.yaml .env; then docker compose rm -sf ki; files "$BASE"; fi
    echo "Ausgeschaltet. Das geladene Modell bleibt auf der Platte.";;
  frage)
    [ -n "${2:-}" ] || stop "Aufruf: ki.sh frage \"Text\""
    grep -q compose.ki.yaml .env || stop "Das Modell ist aus. Einschalten: ki.sh an"
    docker compose exec -T ki ollama run "$(model)" "$2" </dev/null;;
  *) echo "Aufruf: ki.sh an [modell] | aus | frage \"Text\"" >&2; exit 2;;
esac
