#!/usr/bin/env bash
# D-80, paso 2: preparo un Ubuntu 24.04 recién creado para Stockpot.
#
# - un usuario administrador (gestor) con sudo, que solo entra con clave;
# - un usuario de despliegue (despliegue), sin clave hasta el paso 4;
# - SSH sin root ni contraseñas;
# - cortafuegos con 22, 80, 443/tcp y 443/udp;
# - parches de seguridad automáticos, swap y la hora por NTP.
#
# Es idempotente: lanzarlo dos veces deja el servidor igual. La primera vez
# se lanza como root (con la clave RSA de clouding.io); las siguientes, como
# gestor con sudo. Uso, desde el servidor:
#   sudo bash ~/infra/provisionar.sh
set -euo pipefail

USUARIO_ADMIN='gestor'
USUARIO_DESPLIEGUE='despliegue'
CARPETA="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CLAVES_ADMIN="$CARPETA/claves/admin.pub"
CLAVES_DESPLIEGUE="$CARPETA/claves/despliegue.pub"
TAMANO_SWAP='1G'

# Cada paso dice lo que hace, para seguirlo en la terminal.
paso() { printf '\n==> %s\n' "$1"; }
fallo() { printf '\nERROR: %s\n' "$1" >&2; exit 1; }

# ---------------------------------------------------------------------------
paso 'Compruebo dónde estoy'
[[ $EUID -eq 0 ]] || fallo 'Hay que lanzarlo como root o con sudo.'
grep -q 'VERSION_ID="24.04"' /etc/os-release || fallo 'Esperaba Ubuntu 24.04.'
# Sin al menos una clave de admin, al cerrar root me quedaría fuera.
grep -q '^ssh-' "$CLAVES_ADMIN" || fallo "No hay ninguna clave en $CLAVES_ADMIN."

# ---------------------------------------------------------------------------
paso 'Paquetes del sistema'
export DEBIAN_FRONTEND=noninteractive
# Si un paquete trae una versión nueva de un archivo de configuración que
# la imagen del proveedor ya había tocado, dpkg pregunta qué hacer aunque
# no haya nadie delante. Con estas dos opciones me quedo con la versión
# instalada sin preguntar (confdef: lo que diga el paquete por defecto;
# confold: si no dice nada, la que ya estaba).
OPCIONES_APT=(-y -q -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold)
apt-get update -q
apt-get upgrade "${OPCIONES_APT[@]}"
apt-get install "${OPCIONES_APT[@]}" ufw unattended-upgrades

# ---------------------------------------------------------------------------
paso "Usuario administrador: $USUARIO_ADMIN"
# --disabled-password: no tiene contraseña con la que entrar, solo la clave.
if ! id -u "$USUARIO_ADMIN" >/dev/null 2>&1; then
  adduser --disabled-password --gecos '' "$USUARIO_ADMIN"
fi
usermod -aG sudo "$USUARIO_ADMIN"
# Sin contraseña, sudo no podría pedirla: le dejo usar sudo sin ella. La
# seguridad está en la clave, que solo vive en Bitwarden. Pruebo el archivo
# con visudo ANTES de ponerlo: un sudoers roto deja a todos sin sudo.
REGLA="$(mktemp)"
printf '%s ALL=(ALL) NOPASSWD:ALL\n' "$USUARIO_ADMIN" >"$REGLA"
visudo -cqf "$REGLA" || fallo 'La regla de sudo no es válida.'
install -m 440 -o root -g root "$REGLA" "/etc/sudoers.d/90-$USUARIO_ADMIN"
rm -f "$REGLA"
# Sus claves: las del repositorio y ninguna más (así, quitar una del
# archivo y relanzar la quita también del servidor).
install -d -m 700 -o "$USUARIO_ADMIN" -g "$USUARIO_ADMIN" "/home/$USUARIO_ADMIN/.ssh"
install -m 600 -o "$USUARIO_ADMIN" -g "$USUARIO_ADMIN" "$CLAVES_ADMIN" "/home/$USUARIO_ADMIN/.ssh/authorized_keys"

# ---------------------------------------------------------------------------
paso "Usuario de despliegue: $USUARIO_DESPLIEGUE"
if ! id -u "$USUARIO_DESPLIEGUE" >/dev/null 2>&1; then
  adduser --disabled-password --gecos '' "$USUARIO_DESPLIEGUE"
fi
install -d -m 700 -o "$USUARIO_DESPLIEGUE" -g "$USUARIO_DESPLIEGUE" "/home/$USUARIO_DESPLIEGUE/.ssh"
# Su clave y su orden forzada llegan en el paso 4. Hasta entonces, sin
# authorized_keys: no puede entrar nadie con este usuario.
if [[ -f $CLAVES_DESPLIEGUE ]]; then
  echo 'La clave de despliegue se instala en el paso 4 (con su orden forzada).'
else
  rm -f "/home/$USUARIO_DESPLIEGUE/.ssh/authorized_keys"
fi

# ---------------------------------------------------------------------------
paso 'SSH: sin root y sin contraseñas'
# En sshd gana el PRIMER valor que lee, y lee sshd_config.d/ por orden
# alfabético: con "00-" el mío va antes que el 50-cloud-init.conf de la
# imagen, que puede traer PasswordAuthentication yes.
CONFIG_SSH='/etc/ssh/sshd_config.d/00-stockpot.conf'
NUEVA="$(mktemp)"
cat >"$NUEVA" <<FIN
# Lo pone infra/provisionar.sh (D-80). No lo cambies a mano: cambia el script.
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AuthenticationMethods publickey
AllowUsers $USUARIO_ADMIN $USUARIO_DESPLIEGUE
MaxAuthTries 4
X11Forwarding no
FIN
if ! cmp -s "$NUEVA" "$CONFIG_SSH"; then
  # Guardo la de antes por si la nueva no vale: sshd -t prueba TODA la
  # configuración, y si falla, vuelvo atrás antes de recargar nada.
  [[ -f $CONFIG_SSH ]] && cp "$CONFIG_SSH" "$CONFIG_SSH.anterior"
  install -m 644 -o root -g root "$NUEVA" "$CONFIG_SSH"
  # En 24.04, sshd arranca por socket y /run/sshd puede no existir aún:
  # sin esa carpeta, sshd -t falla aunque la configuración esté bien.
  install -d -m 755 /run/sshd
  if ! sshd -t; then
    if [[ -f $CONFIG_SSH.anterior ]]; then mv "$CONFIG_SSH.anterior" "$CONFIG_SSH"; else rm -f "$CONFIG_SSH"; fi
    fallo 'La configuración de SSH no es válida: he dejado la anterior.'
  fi
  rm -f "$CONFIG_SSH.anterior"
  # La sesión abierta sigue viva: solo cambian las conexiones nuevas.
  systemctl reload ssh || systemctl restart ssh
  echo 'SSH recargado.'
else
  echo 'SSH ya estaba así.'
fi
rm -f "$NUEVA"

# ---------------------------------------------------------------------------
paso 'Cortafuegos (ufw)'
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp comment 'SSH'
ufw allow 80/tcp comment 'HTTP (Caddy redirige a HTTPS)'
ufw allow 443/tcp comment 'HTTPS'
ufw allow 443/udp comment 'HTTP/3'
# Al activarlo, las conexiones ya abiertas (esta) siguen.
ufw --force enable
ufw status verbose

# ---------------------------------------------------------------------------
paso 'Parches de seguridad automáticos'
cat >/etc/apt/apt.conf.d/20auto-upgrades <<'FIN'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
FIN
# Si un parche pide reiniciar (el kernel), reinicio de madrugada: la app
# vuelve sola porque es un servicio de systemd (paso 3).
cat >/etc/apt/apt.conf.d/52stockpot-reinicio <<'FIN'
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:30";
FIN
systemctl enable --now unattended-upgrades

# ---------------------------------------------------------------------------
paso "Swap ($TAMANO_SWAP)"
# Por si un npm ci o un pico se come la RAM: mejor ir lento que morir.
if [[ -z $(swapon --show --noheadings) ]]; then
  fallocate -l "$TAMANO_SWAP" /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
fi
grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >>/etc/fstab
# Que solo la use si de verdad hace falta.
echo 'vm.swappiness=10' >/etc/sysctl.d/90-stockpot-swap.conf
sysctl -q --system
swapon --show

# ---------------------------------------------------------------------------
paso 'Hora por NTP'
# El servidor en UTC (los logs se comparan mejor); la app usa la zona de
# cada casa, no la del servidor.
timedatectl set-timezone UTC
timedatectl set-ntp true
timedatectl show --property=NTPSynchronized --value

paso 'Listo. Antes de cerrar esta sesión, prueba a entrar como gestor en otra terminal.'
