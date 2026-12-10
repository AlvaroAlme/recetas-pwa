#!/usr/bin/env bash
# Pruebo desplegar.sh en una carpeta temporal, sin tocar la app, systemd ni
# /srv. Se lanza en el servidor, sin sudo:
#   bash ~/infra/probar-desplegar.sh
# Cada release de prueba lleva unas migraciones vacías y, si "está sana", un
# archivo sano: la salud es leer ese archivo de la release publicada.
set -euo pipefail

CARPETA="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PRUEBA="$(mktemp -d)"
trap 'rm -rf "$PRUEBA"' EXIT
mkdir -p "$PRUEBA/raiz/releases"
export STOCKPOT_RAIZ="$PRUEBA/raiz"
export STOCKPOT_REINICIAR=true
export STOCKPOT_ESPERAS=1
export STOCKPOT_SALUD="file://$PRUEBA/raiz/current/sano"

desplegar() { SSH_ORIGINAL_COMMAND="$*" bash "$CARPETA/desplegar.sh"; }
# Lo mismo, con el tar guardado en un archivo (para debe_fallar).
desplegar_de() { local tar="$1"; shift; desplegar "$@" <"$tar"; }
# Un commit de mentira: la misma letra 40 veces (a -> aaaa…).
commit() { printf "%0.s$1" {1..40}; }
corto() { commit "$1" | cut -c1-12; }

# El tar que mandaría GitHub Actions: $1 migraciones, y sana o no ($2).
paquete() {
  local d
  d="$(mktemp -d -p "$PRUEBA")"
  mkdir -p "$d/server/migraciones"
  for i in $(seq "$1"); do touch "$d/server/migraciones/00$i.sql"; done
  [[ $2 == sana ]] && touch "$d/sano"
  echo '{"name":"prueba","version":"1.0.0"}' >"$d/package.json"
  echo '{"name":"prueba","version":"1.0.0","lockfileVersion":3,"requires":true,"packages":{"":{"name":"prueba","version":"1.0.0"}}}' >"$d/package-lock.json"
  tar -czf - -C "$d" .
}

publicada() {
  [[ $(readlink "$STOCKPOT_RAIZ/current") == "releases/$(corto "$1")" ]] \
    || { echo "FALLO: $2 (publicada: $(readlink "$STOCKPOT_RAIZ/current"))"; exit 1; }
  echo "ok: $2"
}
debe_fallar() {
  if "$@" >/dev/null 2>&1; then echo "FALLO: tenía que fallar: $*"; exit 1; fi
}

paquete 1 sana | desplegar publicar "$(commit a)"
publicada a 'publica la primera'

paquete 2 sana | desplegar publicar "$(commit b)"
publicada b 'publica la segunda, con una migración más'

paquete 2 sana | desplegar publicar "$(commit b)"
publicada b 'publicar otra vez la misma no hace nada'

debe_fallar desplegar volver
publicada b 'no vuelve a una release a la que le falta una migración'

paquete 2 sana | desplegar publicar "$(commit c)"
desplegar volver
publicada b 'volver va a la anterior'
desplegar volver
publicada c 'y volver otra vez regresa'

paquete 2 rota >"$PRUEBA/rota.tgz"
debe_fallar desplegar_de "$PRUEBA/rota.tgz" publicar "$(commit d)"
publicada c 'si la nueva no responde, se queda la anterior'
[[ ! -e $STOCKPOT_RAIZ/releases/$(corto d) ]] || { echo 'FALLO: la release rota se ha quedado'; exit 1; }
echo 'ok: y la rota se borra'

for letra in e f 1 2 3 4; do paquete 2 sana | desplegar publicar "$(commit "$letra")" >/dev/null; done
[[ $(ls "$STOCKPOT_RAIZ/releases" | wc -l) -eq 5 ]] || { echo 'FALLO: no guarda 5 releases'; exit 1; }
echo 'ok: guarda las 5 más nuevas'

debe_fallar desplegar 'rm -rf /'
debe_fallar desplegar publicar 1234
debe_fallar desplegar publicar "$(commit a)" otra
debe_fallar desplegar volver 'zzzz'
echo 'ok: rechaza las órdenes raras'

echo 'Todo bien.'
