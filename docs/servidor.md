# El servidor de Stockpot (runbook)

Qué hacer con el servidor en cada situación, paso a paso. El porqué de
cada pieza está en ARQUITECTURA §10, en el bloque de D-80; aquí solo va el
cómo. Escrito el 2026-12-11 (D-80, paso 8).

## Qué hay y dónde

| Pieza | Dónde |
|---|---|
| La app | `https://stockpot.es`. `www` y `vigia-despensa.onrender.com` redirigen con un 301 |
| Servidor | clouding.io, Ubuntu 24.04, `187.33.147.73` (sin IPv6), 1 vCPU y 2 GB de RAM, swap de 1 GB |
| DNS | DonDominio: `A` de `@` y `www` al servidor (TTL 10 min), `CAA` solo para `letsencrypt.org`, SPF `-all` y DMARC `reject` |
| Base de datos | Neon (Frankfurt), proyecto de producción (D-44). El servidor no guarda datos |
| Correo | Resend, `correo.alvaroalme.dev` (DNS en Cloudflare) |
| Avisos | cron-job.org cada 5 min a `POST https://stockpot.es/api/tareas/avisos`, con `Authorization: Bearer <CRON_SECRETO>` |
| Despliegue | GitHub Actions, `.github/workflows/desplegar.yml` |
| Render | Sin Auto-Deploy y con `REDIRIGIR_A`; solo redirige. Se borra el 2027-01-10 |

**En el servidor:**
- `/srv/stockpot/releases/<commit>`, con `current` apuntando a la versión
  que corre. Guarda 5 versiones.
- `/etc/stockpot/env`: los secretos, con permisos 640.
- El servicio `stockpot` (systemd), escuchando en `127.0.0.1:3000`.
- Caddy, con `/etc/caddy/Caddyfile` y los logs en
  `/var/log/caddy/stockpot.log`.

**Usuarios:**
- `gestor`: el administrador, con sudo. Entra solo con la ed25519 del agente
  SSH de Bitwarden.
- `despliegue`: solo puede lanzar `stockpot-desplegar`.
- `stockpot`: ejecuta la app y no puede entrar.
- root y las contraseñas están rechazados.

**Secretos:**
- La nota `vigia-produccion` de Bitwarden: la copia completa del `env`.
- `/etc/stockpot/env`.
- El secreto `CLAVE_DESPLIEGUE` de GitHub.
- La copia que guarda Render, hasta que se borre.

Nunca van en el repo, en la terminal ni en un commit.

## El día a día

- **Entrar:**
  ```
  ssh gestor@187.33.147.73
  ```
- **Desplegar:**
  ```
  git push origin v2/plan:main v2/plan
  ```
  Actions pasa las pruebas y publica. Funcionó si el job `publicar` dice
  "Publicada <commit>". Si la versión nueva no responde en `/api/salud`,
  vuelve sola a la anterior y el job falla.
- **Ver qué versión corre:** en `https://stockpot.es/sw.js`, la `VERSION`.
  En el servidor, `readlink /srv/stockpot/current`.
- **Comprobar todo desde fuera:** desde Git Bash en el PC, o en el
  servidor:
  ```
  bash infra/comprobar.sh stockpot.es
  ```
  Comprueba el certificado, HTTP/2 y 3, los 301, la compresión, las
  cabeceras y los 404. Tiene que acabar en "Todo bien.".
- **Logs de la app:**
  ```
  sudo journalctl -u stockpot -n 100 --no-pager
  ```
  Con `-f` en vez de `-n 100 --no-pager`, se ven en directo.
- **Logs de Caddy:**
  ```
  sudo tail -f /var/log/caddy/stockpot.log
  ```
- **Reiniciar la app:**
  ```
  sudo systemctl restart stockpot
  ```
- **Parches:** se instalan solos. Si hace falta, el servidor se reinicia a
  las 04:30 UTC. Node y Caddy también se actualizan solos.

## Cambiar la configuración

1. Edita el `env`:
   ```
   sudoedit /etc/stockpot/env
   ```
   Nunca pongas un valor en la línea de comandos: se quedaría en el
   historial.
2. Reinicia la app:
   ```
   sudo systemctl restart stockpot
   ```
3. Mira que ha arrancado:
   ```
   sudo journalctl -u stockpot -n 30 --no-pager
   ```
   Si falta una variable o tiene mal formato, `config.js` no arranca y
   dice cuál es.
4. Cambia lo mismo en la nota `vigia-produccion` de Bitwarden.

**Variable nueva en el código:** añádela en el `env` del servidor ANTES
del push. Si no, la versión nueva no arranca y Actions vuelve a la
anterior.

**Caddy:**
1. Cambia `infra/Caddyfile` en el repo.
2. Cópialo al servidor:
   ```
   scp -r infra gestor@187.33.147.73:~/
   ```
3. Aplícalo:
   ```
   sudo bash ~/infra/instalar-app.sh stockpot.es
   ```
   Lo valida antes de cargarlo; si no es válido, deja el que había.

## Volver a una versión anterior

- **En GitHub:** Actions › Desplegar › Run workflow, con `orden` =
  `volver`. Vuelve a la versión anterior a la que corre ahora. Si lo lanzas
  otra vez, vuelve a la de después.
- **Desde el PC, a un commit concreto:** con la clave de despliegue en el
  agente SSH de Bitwarden:
  ```
  ssh despliegue@187.33.147.73 volver <commit>
  ```
  `<commit>` es el commit de 12 o de 40 caracteres. Con `estado` en vez de
  `volver <commit>`, dice qué versión corre y cuáles hay.

**Migraciones:** `volver` no va a una versión a la que le falte una
migración que ya está aplicada. Para y lo dice, porque esa versión no
conocería las tablas nuevas. Una migración no se deshace. En ese caso:
1. Arregla el fallo en el código (o haz `git revert` del commit, sin tocar
   la migración).
2. Si hay que cambiar la base de datos, escribe una migración NUEVA.
3. Haz push; Actions publica una versión nueva con todas las migraciones.

Si se estropean datos, Neon puede restaurar la base de datos a un momento
anterior. La ventana depende del plan; mírala en su panel.

## Rehacer el servidor desde cero (menos de 30 minutos)

Para cuando el servidor se rompe, o para cambiar de IP o de proveedor.
Neon no cambia: no se pierde nada.

1. **clouding.io:**
   - Crea un servidor con Ubuntu 24.04, 1 vCPU, 2 GB de RAM y el disco
     más pequeño, con IPv6 si la ofrece.
   - Clouding solo acepta claves `ssh-rsa` para root: usa una RSA de un
     solo uso y guarda su frase de paso en Bitwarden.
   - Apunta la IP nueva.
2. **Repo**, si la IP ha cambiado:
   - Pon la IP en `infra/preparar-ssh.sh` (`HostName`) y en estos comandos.
   - Saca la huella del servidor nuevo:
     ```
     ssh-keyscan -t ed25519 <ip>
     ```
     Copia la línea en `infra/claves/servidor.known_hosts`. Compárala antes
     con la que da la consola de clouding.io.
3. **Provisionar**, desde la carpeta del repo:
   ```
   scp -r infra root@<ip>:~/
   ssh root@<ip> "bash ~/infra/provisionar.sh"
   ```
   Desde aquí ya se entra como `gestor`. Borra la RSA de un solo uso en
   clouding.io.
4. **Instalar la app:**
   ```
   sudo bash ~/infra/instalar-app.sh stockpot.es
   ```
   La primera vez para y pide el `env`. Pégalo de Bitwarden con
   `sudoedit /etc/stockpot/env` y lanza el instalador otra vez.
5. **DNS**, si la IP ha cambiado: en DonDominio, cambia los `A` de `@` y de
   `www`. Con TTL de 10 minutos, en 10 o 20 minutos todos ven la IP nueva.
   El certificado lo pide Caddy solo, cuando el DNS ya apunta al servidor.
6. **Despliegue:** haz commit y push de los cambios del paso 2. Actions
   publica en el servidor nuevo.
7. **Comprobar:**
   ```
   bash infra/comprobar.sh stockpot.es
   ```
   Lanza también un "Test run" en cron-job.org: tiene que dar 200.
8. Borra el servidor viejo en clouding.io, cuando el nuevo funcione.

Las sesiones, las suscripciones de los avisos y la app instalada siguen
valiendo, porque el origen (`stockpot.es`) no cambia.

## Rotar claves

- **Clave de despliegue:**
  1. Crea una ed25519 nueva en Bitwarden.
  2. Pon la pública en `infra/claves/despliegue.pub`.
  3. Cópiala al servidor (`scp -r infra …`) y lanza
     `sudo bash ~/infra/instalar-app.sh stockpot.es`, que la instala en
     `authorized_keys` con su orden forzada.
  4. Guarda la privada en GitHub desde PowerShell, con la clave copiada en
     el portapapeles:
     ```
     gh secret set CLAVE_DESPLIEGUE --body (Get-Clipboard -Raw)
     ```
     No uses la web, que pierde los saltos de línea, ni una tubería, que
     mete una BOM.
  5. Haz commit y push; el despliegue prueba la clave nueva.
- **Clave de administrador:** cámbiala en `infra/claves/admin.pub` y lanza
  `provisionar.sh` otra vez. Antes de cerrar la sesión en la que estás,
  entra desde otra terminal con la clave nueva.
- **Secretos del `env`:** como en "Cambiar la configuración". Además:
  - `CRON_SECRETO`: cambia también la cabecera en cron-job.org.
  - `VAPID_*`: las suscripciones de ahora dejan de valer y cada persona
    tiene que activar los avisos otra vez. Solo si se ha filtrado.
  - `CLAVE_CALENDARIO`: las direcciones de calendario guardadas ya no se
    pueden descifrar y cada casa tiene que volver a ponerla. Solo si se ha
    filtrado.
  - Keys de Anthropic y de Resend: crea una nueva en su panel, cámbiala y
    borra la vieja.

## Si bloquean la IP del servidor

El motivo de D-80 es que LaLiga hace bloquear IPs de Cloudflare. La
nuestra no es de Cloudflare, pero podría acabar en otra lista.

1. **Comprobarlo:** sin Wi-Fi, con los datos del móvil, abre
   `https://stockpot.es`. Si no carga con esa operadora y desde otra red sí,
   está bloqueada.
2. **Mientras dura un partido:** espera. Los bloqueos de LaLiga se quitan
   al acabar.
3. **Si dura:** pide a clouding.io una IP nueva o rehaz el servidor (arriba).
   Luego cambia los `A` en DonDominio, `infra/preparar-ssh.sh` y
   `servidor.known_hosts`.

## Costes

| Qué | Cuánto |
|---|---|
| Servidor en clouding.io | __ €/mes (mirar en Facturación y apuntarlo aquí) |
| Dominio `stockpot.es` en DonDominio | __ €/año (apuntarlo al renovar) |
| `hola@` (Alojamiento Mini de DonDominio) | 0 € en la beta; unos 1 €/año al lanzar |
| Neon, Resend, cron-job.org y GitHub Actions | 0 € (planes gratis) |
| Anthropic | Lo que se use, con un límite de gasto en el workspace `vigia` |
| Render | 0 € (plan gratis), hasta borrarlo el 2027-01-10 |
