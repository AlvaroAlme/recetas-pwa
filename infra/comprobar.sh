#!/usr/bin/env bash
# Comprueba Stockpot desde fuera (D-80, paso 6): lo que ve un navegador
# cualquiera. Solo lee, no cambia nada y no necesita ningún secreto, así que
# se puede lanzar cuando se quiera desde cualquier equipo con curl y openssl
# (el servidor, Git Bash en Windows...):
#   bash infra/comprobar.sh stockpot.es
#   bash infra/comprobar.sh stockpot.es https://vigia-despensa.onrender.com
# El segundo, opcional, es una dirección vieja que debe redirigir al dominio.
# Sale con error si falla alguna prueba.

set -uo pipefail

DOMINIO="${1:-}"
VIEJA="${2:-}"
[[ "$DOMINIO" =~ ^[a-z0-9.-]+\.[a-z]+$ ]] || { echo 'Falta el dominio. Ejemplo: bash infra/comprobar.sh stockpot.es' >&2; exit 2; }
WEB="https://$DOMINIO"
FALLOS=0

# prueba <qué compruebo> <resultado> <patrón que tiene que cumplir>
prueba() {
  if [[ "$2" =~ $3 ]]; then
    echo "ok     $1"
  else
    echo "FALLA  $1 (sale: ${2:-nada})"
    FALLOS=$((FALLOS + 1))
  fi
}

# Las cabeceras de una petición, en minúsculas (HTTP/2 y HTTP/1 las escriben
# distinto) y sin los \r del final de línea.
cabeceras() { curl -sS -o /dev/null -D - --max-time 15 "$@" | tr -d '\r' | tr 'A-Z' 'a-z'; }
# Una cabecera en concreto: cabecera <nombre> <cabeceras>.
cabecera() { sed -n "s/^$1: //p" <<<"$2" | head -n 1; }
# El código de estado y, si redirige, a dónde.
estado() { curl -sS -o /dev/null --max-time 15 -w '%{http_code} %{redirect_url}' "$@"; }

prueba 'la app responde (/api/salud)' "$(estado "$WEB/api/salud")" '^200 $'

# El certificado y el protocolo los miro con openssl: el curl de Git Bash
# no sabe HTTP/2. -alpn ofrece h2 como un navegador; si el servidor lo
# acepta, habla HTTP/2.
TLS="$(openssl s_client -connect "$DOMINIO:443" -servername "$DOMINIO" -alpn h2,http/1.1 </dev/null 2>/dev/null | tr -d '\0')"
prueba 'certificado de Let'"'"'s Encrypt' "$(openssl x509 -noout -issuer <<<"$TLS" 2>/dev/null)" "Let's Encrypt"
prueba 'HTTP/2' "$(grep -m 1 '^ALPN protocol' <<<"$TLS")" 'h2$'

prueba 'http va a https' "$(estado "http://$DOMINIO/inventario")" "^30[18] $WEB/inventario\$"
prueba 'www va al dominio' "$(estado "https://www.$DOMINIO/inventario?x=1")" "^301 $WEB/inventario\\?x=1\$"

PORTADA="$(cabeceras --compressed -H 'Accept-Encoding: zstd, gzip' "$WEB/")"
prueba 'anuncia HTTP/3 (alt-svc)' "$(cabecera alt-svc "$PORTADA")" 'h3='
prueba 'comprime (zstd o gzip)' "$(cabecera content-encoding "$PORTADA")" '^(zstd|gzip)$'
prueba 'HSTS' "$(cabecera strict-transport-security "$PORTADA")" 'max-age=[1-9]'
prueba 'CSP' "$(cabecera content-security-policy "$PORTADA")" "default-src 'self'"

prueba 'el service worker' "$(estado "$WEB/sw.js")" '^200 $'
prueba '404 en una ruta de /api que no existe' "$(estado "$WEB/api/no-existe")" '^404 $'
prueba '404 en un archivo que no existe' "$(estado "$WEB/no-existe.png")" '^404 $'

if [[ -n "$VIEJA" ]]; then
  prueba "$VIEJA va al dominio" "$(estado "$VIEJA/inventario")" "^301 $WEB/inventario\$"
fi

if ((FALLOS)); then
  echo "Fallan $FALLOS."
  exit 1
fi
echo 'Todo bien.'
