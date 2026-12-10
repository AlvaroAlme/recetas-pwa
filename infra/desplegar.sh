#!/usr/bin/env bash
# D-80, paso 4: lo único que puede hacer el usuario despliegue por SSH. Es su
# orden forzada (authorized_keys): da igual lo que pida, se ejecuta esto, y
# lo que pidió llega en SSH_ORIGINAL_COMMAND. GitHub Actions lo usa así:
#   git archive HEAD | ssh despliegue@servidor publicar <commit de 40>
#   ssh despliegue@servidor volver [<commit>]
#   ssh despliegue@servidor estado
# Lo pedido nunca se ejecuta tal cual: lo parto en palabras y solo acepto
# estas tres órdenes y commits en hexadecimal.
#
# instalar-app.sh lo deja en /usr/local/bin/stockpot-desplegar. Las variables
# STOCKPOT_* solo las cambia probar-desplegar.sh, para probarlo en una
# carpeta temporal (por SSH no se pueden cambiar: sshd no acepta variables).
set -euo pipefail
export LC_ALL=C

RAIZ="${STOCKPOT_RAIZ:-/srv/stockpot}"
REINICIAR="${STOCKPOT_REINICIAR:-sudo -n /usr/bin/systemctl restart stockpot}"
SALUD="${STOCKPOT_SALUD:-http://127.0.0.1:3000/api/salud}"
ESPERAS="${STOCKPOT_ESPERAS:-30}"
GUARDAR=5

fallo() { printf 'ERROR: %s\n' "$1" >&2; exit 1; }

# La release a la que apunta current (releases/<commit> -> <commit>).
actual() { basename "$(readlink "$RAIZ/current")"; }

# Releases de la más nueva a la más vieja (las carpetas ocultas, a medio
# hacer, no salen).
releases() { ls -1t "$RAIZ/releases"; }

# La app migra al arrancar y una migración no se deshace: solo vuelvo a una
# release que tenga todas las migraciones que ya tiene la actual.
mismas_migraciones() {
  local faltan
  faltan="$(comm -23 <(ls "$RAIZ/current/server/migraciones") <(ls "$RAIZ/releases/$1/server/migraciones"))"
  [[ -z $faltan ]] && return 0
  printf 'La base de datos ya tiene migraciones que %s no conoce:\n%s\n' "$1" "$faltan" >&2
  return 1
}

# Apunto current a otra release y reinicio. El enlace nuevo se crea aparte y
# se cambia con mv: así current nunca deja de existir, ni un instante.
cambiar_a() {
  ln -sfn "releases/$1" "$RAIZ/current.nuevo"
  mv -Tf "$RAIZ/current.nuevo" "$RAIZ/current"
  # Si no se reinicia, la que contestaría a la salud sería la vieja.
  $REINICIAR || return 1
  for _ in $(seq "$ESPERAS"); do
    curl -fs -o /dev/null "$SALUD" && return 0
    sleep 2
  done
  return 1
}

# Me quedo con las GUARDAR más nuevas, y siempre con la actual.
limpiar() {
  local sigue vieja
  sigue="$(actual)"
  releases | tail -n +$((GUARDAR + 1)) | while read -r vieja; do
    [[ $vieja == "$sigue" ]] || rm -rf "${RAIZ:?}/releases/$vieja"
  done
}

publicar() {
  local corto="${1:0:12}" anterior temporal
  anterior="$(actual)"
  if [[ $corto == "$anterior" ]]; then
    echo "$corto ya es la versión publicada."
    cat >/dev/null # el tar que llega por la entrada, a la basura
    return 0
  fi
  temporal="$RAIZ/releases/.$corto.$$"
  rm -rf "$temporal"
  mkdir -p "$temporal"
  tar -xzf - -C "$temporal"
  # Las dependencias exactas del package-lock.json, sin las de desarrollo y
  # sin ejecutar los scripts de instalación de los paquetes.
  (cd "$temporal" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund --loglevel=error)
  rm -rf "${RAIZ:?}/releases/$corto"
  mv "$temporal" "$RAIZ/releases/$corto"
  touch "$RAIZ/releases/$corto"
  if cambiar_a "$corto"; then
    echo "Publicada $corto (antes: $anterior)."
    limpiar
    return 0
  fi
  # Ojo: si la nueva ya aplicó una migración, la anterior arranca con ella.
  echo "La versión nueva no responde: vuelvo a $anterior." >&2
  cambiar_a "$anterior" || fallo "Tampoco responde $anterior. Mira: journalctl -u stockpot -n 50"
  rm -rf "${RAIZ:?}/releases/$corto"
  fallo "No se ha publicado $corto."
}

# Sin commit: a la más nueva que no sea la actual. Así, dos "volver"
# seguidos van a la anterior y regresan.
volver() {
  local destino="$1" anterior
  anterior="$(actual)"
  if [[ -z $destino ]]; then
    destino="$(releases | awk -v a="$anterior" '$0 != a && !hecho { print; hecho = 1 }')"
    [[ -n $destino ]] || fallo 'No hay ninguna otra versión a la que volver.'
  fi
  [[ $destino != "$anterior" ]] || fallo "$destino ya es la versión publicada."
  [[ -d $RAIZ/releases/$destino ]] || fallo "No tengo la versión $destino. Están: $(releases | tr '\n' ' ')"
  mismas_migraciones "$destino" || fallo "No vuelvo a $destino."
  if ! cambiar_a "$destino"; then
    cambiar_a "$anterior" || fallo "Tampoco responde $anterior. Mira: journalctl -u stockpot -n 50"
    fallo "$destino no responde: sigo en $anterior."
  fi
  echo "Ahora: $destino (antes: $anterior)."
}

estado() {
  echo "Publicada: $(actual)"
  echo 'Releases, de la más nueva a la más vieja:'
  releases
}

# Uno detrás de otro: si llega un despliegue mientras va otro, no espera, falla.
exec 9>"$RAIZ/.cerrojo"
flock -n 9 || fallo 'Ya hay un despliegue en marcha.'

read -r -a PALABRAS <<<"${SSH_ORIGINAL_COMMAND:-}"
ORDEN="${PALABRAS[0]:-}"
COMMIT="${PALABRAS[1]:-}"
case "$ORDEN" in
  publicar)
    [[ ${#PALABRAS[@]} -eq 2 && $COMMIT =~ ^[0-9a-f]{40}$ ]] || fallo 'Uso: publicar <commit de 40 caracteres>'
    publicar "$COMMIT"
    ;;
  volver)
    [[ ${#PALABRAS[@]} -le 2 && $COMMIT =~ ^([0-9a-f]{12}([0-9a-f]{28})?)?$ ]] || fallo 'Uso: volver [<commit>]'
    volver "${COMMIT:0:12}"
    ;;
  estado)
    [[ ${#PALABRAS[@]} -eq 1 ]] || fallo 'Uso: estado'
    estado
    ;;
  *)
    fallo 'Órdenes: publicar <commit>, volver [<commit>] o estado.'
    ;;
esac
