#!/usr/bin/env bash
# D-80, paso 4: en GitHub Actions, dejo listo "ssh servidor". La clave privada
# llega en $CLAVE (el secreto CLAVE_DESPLIEGUE) y solo se escribe en el disco
# de la máquina de Actions, que se tira al acabar.
set -euo pipefail

CARPETA="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
[[ -n ${CLAVE:-} ]] || { echo 'ERROR: falta el secreto CLAVE_DESPLIEGUE.' >&2; exit 1; }
# Miro la forma sin enseñar el valor (un pegado a medias es lo típico).
[[ $CLAVE == '-----BEGIN OPENSSH PRIVATE KEY-----'* ]] \
  || { echo 'ERROR: CLAVE_DESPLIEGUE no empieza por -----BEGIN OPENSSH PRIVATE KEY-----.' >&2; exit 1; }

install -d -m 700 ~/.ssh
# Quito los \r: pegada en el navegador desde Windows, llega con CRLF y ssh no
# la lee ("error in libcrypto").
(umask 077 && printf '%s\n' "${CLAVE//$'\r'/}" >~/.ssh/despliegue)
# Compruebo que es la pareja de claves/despliegue.pub (cuento líneas, nunca
# enseño la clave).
PUBLICA="$(ssh-keygen -y -f ~/.ssh/despliegue 2>/dev/null | cut -d' ' -f1,2)" \
  || { echo "ERROR: CLAVE_DESPLIEGUE no es una clave válida ($(wc -l <~/.ssh/despliegue) líneas)." >&2; exit 1; }
[[ $PUBLICA == "$(cut -d' ' -f1,2 "$CARPETA/claves/despliegue.pub")" ]] \
  || { echo 'ERROR: CLAVE_DESPLIEGUE no es la pareja de infra/claves/despliegue.pub.' >&2; exit 1; }
# La huella del servidor va en el repo: si alguien se hiciera pasar por él,
# ssh no se conectaría.
cp "$CARPETA/claves/servidor.known_hosts" ~/.ssh/known_hosts
cat >~/.ssh/config <<'FIN'
Host servidor
  HostName 187.33.147.73
  User despliegue
  IdentityFile ~/.ssh/despliegue
  IdentitiesOnly yes
  StrictHostKeyChecking yes
  BatchMode yes
FIN
chmod 600 ~/.ssh/config
