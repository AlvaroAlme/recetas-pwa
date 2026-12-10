#!/usr/bin/env bash
# D-80, paso 3: pongo Stockpot a funcionar en el servidor ya provisionado.
#
# - Node 22 y Caddy, de sus repositorios oficiales (comprobando la huella de
#   su clave de firma), con sus parches también automáticos;
# - el usuario stockpot, que ejecuta la app y no puede entrar ni tocar nada;
# - /srv/stockpot (releases/<commit> y current) y /etc/stockpot/env;
# - el servicio stockpot y Caddy con el dominio;
# - la primera versión, clonada de main (las siguientes, con el paso 4);
# - stockpot-desplegar, la regla de sudo y la clave de despliegue (paso 4).
#
# Es idempotente. Se lanza como gestor con sudo, con el dominio:
#   sudo bash ~/infra/instalar-app.sh 187-33-147-73.sslip.io
# La primera vez para antes de arrancar la app: falta pegar el .env de
# producción con sudoedit. Luego se vuelve a lanzar igual.
set -euo pipefail

DOMINIO="${1:-}"
REPO='https://github.com/AlvaroAlme/recetas-pwa.git'
USUARIO_APP='stockpot'
USUARIO_DESPLIEGUE='despliegue'
RAIZ='/srv/stockpot'
ENTORNO='/etc/stockpot/env'
CARPETA="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Huellas de las claves con las que firman sus repositorios. Si la que
# descargo no es esta, paro: no instalo nada firmado por otra clave.
HUELLA_NODESOURCE='6F71F525282841EEDAF851B42F59B5F99B1BE0B4'
HUELLA_CADDY='65760C51EDEA2017CEA2CA15155B6D79CA56EA34'
# Lo mismo que en provisionar.sh: apt sin preguntas.
OPCIONES_APT=(-y -q -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold)

paso() { printf '\n==> %s\n' "$1"; }
fallo() { printf '\nERROR: %s\n' "$1" >&2; exit 1; }
aviso() { printf '\nAVISO: %s\n' "$1" >&2; }

# Descargo una clave de firma, compruebo su huella y la dejo donde apt la
# busca. La huella sale en la columna 10 de las líneas "fpr"; la primera es
# la de la clave principal. Sin "exit" en awk: con pipefail, cortar la
# tubería a medias haría fallar a gpg y pararía el script.
instalar_clave() {
  local url="$1" huella="$2" destino="$3" temporal real
  temporal="$(mktemp)"
  curl -fsSL "$url" -o "$temporal"
  real="$(gpg --batch --show-keys --with-colons "$temporal" | awk -F: '$1 == "fpr" && !hecho { print $10; hecho = 1 }')"
  if [[ "$real" != "$huella" ]]; then
    rm -f "$temporal"
    fallo "La clave de $url tiene la huella $real y esperaba $huella."
  fi
  gpg --batch --yes --dearmor -o "$destino" "$temporal"
  chmod 644 "$destino"
  rm -f "$temporal"
}

# ---------------------------------------------------------------------------
paso 'Compruebo dónde estoy'
[[ $EUID -eq 0 ]] || fallo 'Hay que lanzarlo con sudo.'
[[ "$DOMINIO" =~ ^[a-z0-9.-]+\.[a-z]+$ ]] || fallo 'Falta el dominio. Ejemplo: sudo bash ~/infra/instalar-app.sh 187-33-147-73.sslip.io'
id -u "$USUARIO_DESPLIEGUE" >/dev/null 2>&1 || fallo 'No existe el usuario de despliegue: lanza antes provisionar.sh.'
# Los "sudo -u" de abajo no pueden leer /root ni /home/gestor: me voy a /.
cd /
export DEBIAN_FRONTEND=noninteractive

# ---------------------------------------------------------------------------
paso 'Repositorios de Node 22 y de Caddy'
install -d -m 755 /etc/apt/keyrings
instalar_clave 'https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key' "$HUELLA_NODESOURCE" /etc/apt/keyrings/nodesource.gpg
instalar_clave 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' "$HUELLA_CADDY" /etc/apt/keyrings/caddy.gpg
# signed-by: cada repositorio solo vale con SU clave, no con cualquiera.
cat >/etc/apt/sources.list.d/nodesource.list <<'FIN'
deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main
FIN
cat >/etc/apt/sources.list.d/caddy.list <<'FIN'
deb [signed-by=/etc/apt/keyrings/caddy.gpg] https://dl.cloudsmith.io/public/caddy/stable/deb/debian any-version main
FIN
# Sus parches, también solos. Node nuevo se usa al siguiente reinicio de la
# app (cada despliegue reinicia); Caddy se reinicia solo al actualizarse.
cat >/etc/apt/apt.conf.d/53stockpot-repos <<'FIN'
Unattended-Upgrade::Origins-Pattern {
        "site=deb.nodesource.com";
        "site=dl.cloudsmith.io";
};
FIN

# ---------------------------------------------------------------------------
paso 'Node 22, Caddy y git'
apt-get update -q
apt-get install "${OPCIONES_APT[@]}" nodejs caddy git
VERSION_NODE="$(node --version)"
IFS=. read -r MAYOR MENOR _ <<<"${VERSION_NODE#v}"
(( MAYOR == 22 && MENOR >= 11 )) || fallo "Node $VERSION_NODE: la app pide 22.11 o más (y del 22)."
echo "Node $VERSION_NODE, $(caddy version | cut -d' ' -f1)"

# ---------------------------------------------------------------------------
paso "Usuario de la app: $USUARIO_APP"
# De sistema, sin carpeta personal y sin shell: solo sirve para ejecutar la app.
if ! id -u "$USUARIO_APP" >/dev/null 2>&1; then
  useradd --system --user-group --no-create-home --home-dir /nonexistent \
    --shell /usr/sbin/nologin "$USUARIO_APP"
fi

# ---------------------------------------------------------------------------
paso 'Carpetas y secretos'
# El código lo escribe despliegue; stockpot solo lo lee (y no lo puede cambiar).
install -d -m 755 -o "$USUARIO_DESPLIEGUE" -g "$USUARIO_DESPLIEGUE" "$RAIZ" "$RAIZ/releases"
# El .env: de root, legible por el grupo stockpot, invisible para el resto.
install -d -m 750 -o root -g "$USUARIO_APP" /etc/stockpot
[[ -f "$ENTORNO" ]] || install -m 640 -o root -g "$USUARIO_APP" /dev/null "$ENTORNO"
chown root:"$USUARIO_APP" "$ENTORNO"
chmod 640 "$ENTORNO"

# ---------------------------------------------------------------------------
paso 'Servicio stockpot'
install -m 644 "$CARPETA/stockpot.service" /etc/systemd/system/stockpot.service
systemctl daemon-reload
# enable: que arranque solo cuando se encienda el servidor.
systemctl enable --quiet stockpot

# ---------------------------------------------------------------------------
paso 'Despliegue desde GitHub Actions (paso 4)'
install -m 755 "$CARPETA/desplegar.sh" /usr/local/bin/stockpot-desplegar
# despliegue solo puede usar sudo para reiniciar la app: esta orden exacta.
REGLA="$(mktemp)"
echo "$USUARIO_DESPLIEGUE ALL=(root) NOPASSWD: /usr/bin/systemctl restart stockpot" >"$REGLA"
visudo -cqf "$REGLA" || fallo 'La regla de sudo para despliegue no es válida.'
install -m 440 "$REGLA" /etc/sudoers.d/91-despliegue
rm -f "$REGLA"
# Su clave, con la orden forzada: entre como entre, solo puede lanzar
# stockpot-desplegar (restrict quita además túneles, reenvíos y terminal).
CLAVE_DESPLIEGUE="$CARPETA/claves/despliegue.pub"
if grep -q '^ssh-' "$CLAVE_DESPLIEGUE" 2>/dev/null; then
  grep '^ssh-' "$CLAVE_DESPLIEGUE" \
    | sed 's|^|restrict,command="/usr/local/bin/stockpot-desplegar" |' \
    >"/home/$USUARIO_DESPLIEGUE/.ssh/authorized_keys"
  chown "$USUARIO_DESPLIEGUE:$USUARIO_DESPLIEGUE" "/home/$USUARIO_DESPLIEGUE/.ssh/authorized_keys"
  chmod 600 "/home/$USUARIO_DESPLIEGUE/.ssh/authorized_keys"
  echo 'Clave de despliegue instalada, con su orden forzada.'
else
  aviso "No hay clave en $CLAVE_DESPLIEGUE: despliegue sigue sin poder entrar."
fi

# ---------------------------------------------------------------------------
paso 'Primera versión'
if [[ -L "$RAIZ/current" ]]; then
  echo "Ya hay una: $(readlink "$RAIZ/current"). Las nuevas llegarán con el paso 4."
else
  CLONANDO="$RAIZ/releases/.clonando"
  rm -rf "$CLONANDO"
  sudo -u "$USUARIO_DESPLIEGUE" git clone -q --depth 1 "$REPO" "$CLONANDO"
  COMMIT="$(sudo -u "$USUARIO_DESPLIEGUE" git -C "$CLONANDO" rev-parse --short=12 HEAD)"
  rm -rf "${RAIZ:?}/releases/$COMMIT"
  mv "$CLONANDO" "$RAIZ/releases/$COMMIT"
  # Solo las dependencias de producción, exactas (package-lock.json) y sin
  # ejecutar los scripts de instalación de los paquetes.
  sudo -u "$USUARIO_DESPLIEGUE" -H bash -c \
    "cd '$RAIZ/releases/$COMMIT' && npm ci --omit=dev --ignore-scripts --no-audit --no-fund"
  rm -rf "$RAIZ/releases/$COMMIT/.git"
  # -n: si current ya fuera un enlace, lo cambio en vez de meterme dentro.
  sudo -u "$USUARIO_DESPLIEGUE" ln -sfn "releases/$COMMIT" "$RAIZ/current"
  echo "current -> releases/$COMMIT"
fi

# ---------------------------------------------------------------------------
paso "Caddy con $DOMINIO"
NUEVO="$(mktemp)"
sed "s/__DOMINIO__/$DOMINIO/" "$CARPETA/Caddyfile" >"$NUEVO"
chmod 644 "$NUEVO"
if cmp -s "$NUEVO" /etc/caddy/Caddyfile; then
  echo 'Caddy ya estaba así.'
  rm -f "$NUEVO"
else
  # Lo valido como el usuario caddy: si lo hiciera root, el archivo de log
  # podría quedar de root y luego Caddy no podría escribir en él.
  if ! sudo -u caddy caddy validate --adapter caddyfile --config "$NUEVO" >/dev/null; then
    rm -f "$NUEVO"
    fallo 'El Caddyfile nuevo no es válido; dejo el que había.'
  fi
  [[ -f /etc/caddy/Caddyfile ]] && cp -p /etc/caddy/Caddyfile /etc/caddy/Caddyfile.anterior
  install -m 644 "$NUEVO" /etc/caddy/Caddyfile
  rm -f "$NUEVO"
  systemctl reload caddy
  echo 'Caddy recargado.'
fi

# ---------------------------------------------------------------------------
paso 'Arranco la app'
if [[ ! -s "$ENTORNO" ]]; then
  echo "Falta el .env de producción. Pégalo con:"
  echo "  sudoedit $ENTORNO"
  echo "con APP_ORIGEN=https://$DOMINIO, y vuelve a lanzar este script."
  exit 0
fi
# Compruebo el origen sin enseñar nada del archivo (hay secretos).
grep -Eq "^APP_ORIGEN=[\"']?https://${DOMINIO//./\\.}/?[\"']?\$" "$ENTORNO" \
  || fallo "En $ENTORNO, APP_ORIGEN tiene que ser https://$DOMINIO."
systemctl restart stockpot
# Al arrancar migra y despierta a Neon: le doy hasta un minuto.
for _ in $(seq 30); do
  if curl -fs -o /dev/null http://127.0.0.1:3000/api/salud; then
    echo 'La app responde en 127.0.0.1:3000.'
    break
  fi
  sleep 2
done
if ! curl -fsS -o /dev/null http://127.0.0.1:3000/api/salud; then
  journalctl -u stockpot -n 30 --no-pager
  fallo 'La app no responde. Arriba, lo último que ha escrito.'
fi

# ---------------------------------------------------------------------------
paso "Pruebo https://$DOMINIO"
# El primer certificado tarda un poco: reintento durante un par de minutos.
for _ in $(seq 24); do
  if curl -fs -o /dev/null "https://$DOMINIO/api/salud"; then
    paso "Listo: https://$DOMINIO responde con su certificado."
    exit 0
  fi
  sleep 5
done
aviso "https://$DOMINIO aún no responde desde aquí. Míralo desde tu PC y, si tampoco, con: journalctl -u caddy -n 50 --no-pager"
