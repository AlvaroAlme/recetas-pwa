# Stockpot (antes Vigía y Recetas Nevera PWA)

PWA instalable (iPhone) para controlar lo que hay en la nevera, la despensa,
el congelador y los tuppers, y no tirar comida, con recetas generadas por IA.
Nombre comercial "Stockpot" desde el 2026-11-25 (D-59, `docs/marca.md`;
antes "Vigía", D-45); la carpeta y el repo siguen como `recetas-nevera-pwa`
y los identificadores internos con "vigia" no cambian. Recreación de la app
Expo "Recetas Nevera".
Proyecto de portfolio de un estudiante de DAW.

## Cómo trabajar conmigo (modo mentor)
- NO escribas código en mis archivos. Tú me explicas, yo escribo, tú revisas
  leyendo el archivo y lo probamos.
- Mi JavaScript está oxidado: enséñame el código con explicación línea a línea.
- Pregúntame antes de cada decisión, de instalar cualquier paquete o de crear
  cuentas externas (Neon, Render, cron-job.org...).
- Al cerrar cada fase: ✅ lo que funciona, 🧪 cómo probarlo, ⚠️ lo pendiente.
  Espera mi "ok" antes de pasar a la siguiente.
- Al terminar cada sesión: resumen de conceptos y definición de los términos
  técnicos que hayan salido.

## Documentación (la fuente de verdad)
- `docs/ARQUITECTURA.md`: stack, modelo de datos, API, seguridad, plan por
  fases (§10) y registro de decisiones D-xx (§11). Léelo antes de proponer nada.
- `docs/DISENO_UI.md`: tokens CSS, componentes y pantallas P-xx.
- Si algo contradice una decisión D-xx, avísame en vez de cambiarla.

## Stack
- Node >= 22.11, ES modules ("type": "module"), Express 5
- PostgreSQL en Neon con `pg` y SQL directo (consultas siempre parametrizadas)
- Frontend: HTML + CSS + JavaScript vanilla, sin frameworks
- Pruebas con `node:test`. Variables con `node --env-file` (sin dotenv)
- Despliegue: Render (API + frontend en el mismo origen) + cron-job.org

## Comandos
- En PowerShell uso `npm.cmd` en vez de `npm` (la política de ejecución de
  scripts bloquea `npm.ps1`): `npm.cmd run dev`, `npm.cmd install`…
- `npm run dev`: servidor con recarga en http://localhost:3000
- `npm start`: servidor sin recarga
- `npm run migrar`: aplica las migraciones (`npm run dev` también migra al arrancar)
- `npm test`: las pruebas de `node:test` (377 el 2026-12-18)
- `npm run fotos`: pasa `fotos-originales/*.jpg` a WebP en `web/img/temporada/` (sharp)
- Primera vez en un equipo: `npm install` y copiar `.env.ejemplo` a `.env`

## Reglas del código
- Nombres de código, carpetas y mensajes en español (excepción: la carpeta
  `server/`, D-33).
- Comillas simples en JavaScript; template literals solo con variables (D-35).
- Comentarios JSDoc en primera persona, con mi forma de expresarme.
- Capas del servidor: rutas → servicios → bd. Las rutas no escriben SQL.
- `compartido/` no importa nada de fuera de `compartido/`.
- Nunca subir `.env` ni secretos al repo.

## Estado actual
**En producción:** `app-v93` (`38eaad7` en `main`, migraciones hasta la
018; 377 pruebas). Todo lo de abajo, aprobado por el autor en el iPhone.
- **Versión 1 (fases 0 a 13): cerrada** el 2026-11-25 (`app-v57`; revisión
  de seguridad en ARQUITECTURA §9.11).
- **Versión 2 (fases 14 a 21, D-60 y D-62): cerrada** el 2026-12-03
  (`docs/pruebas-version-2.md`): 14 Usar pronto y modo cocina (D-61), 15
  Inicio "Hoy" y seis pestañas (D-62), 16 Recetario con datos y filtros
  (D-63), 17 Ayudante con contexto (D-64), 18 Categorías y dibujos (D-65),
  19 Temporada con fotos (D-66), 20 Calendario de Google (D-67) y 21 Cierre
  (`npm audit` 0, axe 0 y revisión de seguridad en §9.12).
- **Versión 3 (D-68): cerrada** el 2026-12-03: 22 Añadir varios productos
  (D-69; `antesDeSalir()` en la Vista avisa antes de salir) y 23 "Hoy
  comes" deslizante (D-70; `GET /api/plan/dias?desde=`, 7 tarjetas con
  `scroll-snap` y `inert` en los días que no se ven).
- **Fase 24, la landing (D-71, D-73 y D-74): cerrada** el 2026-12-06. Sale
  en `/` sin sesión y sin instalar (`pantallaPortada()` en `app.js`): una
  cocina ilustrada donde el gorro (el Ayudante) anda por 5 paradas; luego
  "¡Instálala en tu smartphone!", la guía (instalar antes de crear la
  cuenta: Safari y la app instalada no comparten la sesión) y
  "¿Empezamos?". Snap `mandatory` e IntersectionObserver, sin `view()`.
  - Código: `pantallas/landing.js` (`PARADAS`, `PASOS`, `medir()`),
    `css/landing.css`, `componentes/ilustraciones.js` e `ILUSTRACIONES` en
    `sw.js` (con `guardarFoto()`).
  - Imágenes: de Gemini (las genera el autor), ×4 con Upscayl y a WebP con
    `ilustraciones-originales/preparar.py` (no se sube); créditos en
    `docs/creditos-fotos.md`. Las capturas, de la cuenta de Lucía con
    `herramientas/capturasLanding.js` (reloj fijo, sin tocar datos ni IA).
- **Versión 4 (D-75), fase 25, rediseño v4: cerrada** el 2026-12-06
  (`app-v82`). El estilo retro de la landing en toda la app, en su versión
  "Intermedio": borde de 3 px, sombra dura de 5 px (4 en botones), radios
  de 16 px, mostaza en la pestaña activa y bajo los títulos, y la trama de
  puntos de fondo; al pulsar, se hunden en su sombra (excepción pequeña a
  D-56). Tokens en `tokens.css` (las sombras en el bloque de colores) y
  reglas en `componentes.css`; la landing conserva sus 2,5 y 4 px. Los
  personajes (`web/img/personajes/`, con
  `ilustraciones-originales/personajes.py`): el gorro en los vacíos y en
  cada respuesta del Ayudante, la olla en Bienvenida.
- **Avatares al estilo nuevo (D-76), aprobado** el 2026-12-06 (`app-v83`):
  blobatar sin su círculo; `.avatar` pinta la línea, la sombra dura y un
  fondo mostaza clara o cielo según el tono del blob
  (`compartido/fondoAvatar.js`).
- **Arreglos del iPhone (D-77), aprobados** el 2026-12-06 (`app-v85`,
  migración 015): el Ayudante abre en el último mensaje (`abrirAbajo` y un
  `ResizeObserver`; entra con un fundido y sin View Transition, que Safari
  descoloca) y un tupper de casa en el cuadrante (`tupper_id` con clave
  ajena doble y el nombre copiado en `texto_libre`).

**Fase 26, lanzamiento (D-78): paso 1 hecho** (2026-12-06): dominio
`stockpot.app` (Cloudflare), beta solo con el enlace, email confirmado
antes de entrar, `TOPE_IA_DIARIO` = 200, `hola@stockpot.app` y textos
legales en borrador de Claude. **Siguiente:** el paso 2 (el autor
compra el dominio y crea `hola@`, con guía); su migración será la `017`.
**Servidor propio (D-80, 2026-12-09, apuntado):** Render sale por
Cloudflare y LaLiga bloquea sus IPs en los partidos, así que el paso 2
lleva además un VPS en clouding.io con Caddy y despliegue por GitHub
Actions (`infra/`, ARQUITECTURA §10). Preguntas contestadas:
`stockpot.app` es de otra persona (hay que elegir dominio), se empieza con
`<ip>.sslip.io`, cron-job.org sigue, 5 releases, Render 30 días y lo
escribe Claude. Pasos 1 y 2 hechos (2026-12-09): servidor Ubuntu 24.04
en clouding.io (`187.33.147.73`), provisionado con `infra/provisionar.sh`;
se entra como `gestor` con la ed25519 de Bitwarden (root y contraseñas,
rechazados). Paso 3 hecho (2026-12-10): la app en
`https://187-33-147-73.sslip.io` con los datos de producción
(`infra/instalar-app.sh`, servicio `stockpot`, Caddy, `HOST=127.0.0.1`);
el autor ya tiene su cuenta real. Render sigue siendo producción y recibe
el cron. Paso 4 hecho (2026-12-10): cada push a `main` pasa las pruebas
en GitHub Actions y publica en el servidor (`infra/desplegar.sh`, orden
forzada del usuario `despliegue`, clave en el secreto `CLAVE_DESPLIEGUE`);
"volver" a mano en Actions › Desplegar › Run workflow. El secreto se
guarda con `gh secret set CLAVE_DESPLIEGUE --body (Get-Clipboard -Raw)`
(la web pierde los saltos y la tubería de PowerShell 5.1 mete una BOM).
**D-81 (2026-12-11):** sin Cloudflare: `stockpot.es` en un registrador
español con su DNS (registros a mano, sin `dns.sh`) y `hola@` con su
redirección de correo. Paso 5 hecho (2026-12-11): `stockpot.es` en
DonDominio, `A` de `@` y `www` al VPS (TTL 10 min) y CAA solo para
Let's Encrypt; sin `hola@` en la beta (el Alojamiento Mini, al lanzar).
Paso 6 hecho (2026-12-11): **la app está en `https://stockpot.es`**,
servida por el VPS (`www` y Render redirigen con 301; Render con
`REDIRIGIR_A`), el cron va al VPS y sslip.io ya no responde.
`bash infra/comprobar.sh stockpot.es` lo comprueba desde fuera.
Paso 7 hecho (2026-12-11): Render sin Auto-Deploy, encendido solo para
redirigir hasta el 2027-01-10. Paso 8 hecho (2026-12-11): el runbook
`docs/servidor.md` (todo lo del servidor: desplegar, volver, rehacerlo,
rotar claves). **Queda de D-80:** probar la app con datos móviles durante
un partido y medir que `req.ip` es la IP real.

**Textos legales (D-84, fase 26 paso 4): aprobados** el 2026-12-18 en el
iPhone (`app-v90`, `a0efbe6`, migración 017): casilla obligatoria en el registro
("Acepto las condiciones y la privacidad, y tengo 14 años o más", con
`condiciones_aceptadas_en`), `/privacidad` completa (RGPD) y `/condiciones`
(P-39, con el aviso legal), con `hola@stockpot.es`, que ya funciona
(2026-12-18: Alojamiento Mini de DonDominio con una redirección al correo
del autor; `MX` a `mx01.dondominio.com`; se contesta desde su correo, nunca
como `hola@`, por el SPF `-all`). **Siguiente:** el paso 5 de la fase 26
(confirmar el email antes de entrar y el tope global de IA; migración `018`):
**aprobado** el 2026-12-18 en el iPhone (D-85, `app-v91`, `e7e9248`). Crear
la cuenta ya no entra ("Mira tu correo"); el enlace confirma y pide entrar;
las cuentas sin confirmar se borran a los 7 días; `TOPE_IA_DIARIO` (200 si
falta) con `uso_ia_global`. **Paso 6 (D-86): hecho** el 2026-12-19: repaso
de seguridad (ARQUITECTURA §9.13: límite por email en Crear cuenta,
`helmet` 8.3.1 y Actions por commit; desplegado en `7c3eb2f`), alertas de
cron-job.org puestas y la ventana de Neon, 6 horas (`/privacidad` lo dice,
`app-v92`). Paso 7 comprobado el 2026-12-19 (axe 0 en producción y las
redirecciones; el email de un fallo de cron-job.org llega, al correo
actual del autor).
**Paso 8, la beta (D-87):** fallos por email a `hola@`, "Contar un fallo"
en Perfil (`app-v93`, **aprobado** en el iPhone el 2026-12-19), la
invitación del autor en ARQUITECTURA §10 y fin tras 2 semanas sin fallos
graves. **Fase 26 cerrada** el 2026-12-19 con el "ok" del autor.
**Siguiente:** el autor manda la invitación (empieza la beta) y se arreglan
los fallos que lleguen a `hola@`.

**LCP de la landing (D-83): escrito el 2026-12-12, sin aprobar**
(`app-v88`): las capas de la cocina después de la portada (`data-src`),
las pantallas con `import()` al abrirlas (`perezosa()` en `app.js`) y la
portada del móvil de 1536 px (`srcset`, `sizes="105vw"`). De 8,4 s a 2,4 s
medidos con un proxy HTTP/2. Desplegado el 2026-12-12 (`fdb9dce`):
Lighthouse móvil en `stockpot.es` da 2,6 s (antes 7,9 s; rendimiento 97)
y el autor acepta los 0,08 s de más. **Siguiente:** probarlo en el iPhone.

**Analítica con GA4 (D-82): aprobada** el 2026-12-12 en el iPhone (`app-v89`).
GA4 `G-YYJY0SYER6` con Consent Mode v2 básico: no se carga nada de Google
hasta "Aceptar" en la ventana P-38 (`avisoAnalitica.js`; la de la IA espera
a que se cierre) y solo en `stockpot.es`. La decisión, 24 meses en
`localStorage` (`compartido/analitica.js`), y su interruptor en `/privacidad`.
`page_view` a mano en `pintar()` (el patrón de la ruta, sin parámetros ni
`?`) y cinco eventos con `contarEvento()` (`web/js/analitica.js`). La CSP,
abierta solo a `www.googletagmanager.com` y `*.google-analytics.com`
(`*.google.com` se quitó: en `stockpot.es` no se pide). Se mira en GA4 ›
Informes › Tiempo real.

**Correcciones antes del lanzamiento (D-79), aprobadas** el 2026-12-07
(`app-v87`, migración 016):
- Caducidad en el ticket con atajos (`lineaTicket.js`) y buscador con
  lupa y `?buscar=` en Inventario.
- Entrar y Registro en una tarjeta retro con el gorro asomando
  (`tarjetaAcceso.js`, `gorro-asoma.webp` de Gemini).
- Preferencias alimentarias por persona (P-37, `perfilAlimentacion.js`,
  `PATCH /api/yo/alimentacion`): vegetariana, vegana, sin gluten y sin
  lactosa, y aparte "Lo que no encaje" (marcarlo al final u ocultarlo).
  La tabla en `compartido/dietas.js` ("ante la duda, no encaja"),
  `componentes/alimentacion.js` en la temporada y las dietas en
  `bloqueFecha()` para el Ayudante.
**Pendiente fuera del código:** borrar el servicio de Render el 2027-01-10
(con permiso; D-80, paso 7); subir DMARC a `p=quarantine` en Cloudflare
a partir del 2026-12-09 (D-53) y borrar la regla amplia del firewall del PC
(SEC-01).

El detalle de cada fase y cada paso está en ARQUITECTURA §10 (con su "Hecho
cuando"), las decisiones en §11 y los cambios en `git log`. Esta sección se
resumió al cerrar la fase 21 y otra vez el 2026-12-06.

### Cómo se trabaja una fase (desde la Versión 2)
- Paso 1: contestar con el autor las "Preguntas para el paso 1" de §10 y
  apuntarlas como su propia D-xx (en §10 y §11) y en DISENO_UI. Si hay que
  ver opciones, maquetas antes de escribir nada.
- Cada paso: el autor elige "Escríbelo tú y explícamelo" o lo escribe él;
  se prueba (pruebas, servidor, navegador a 375 px, claro y oscuro, axe) y
  se apunta en §10 y en este archivo. Commit solo con su permiso.
- Ramas: se trabaja en `v2/plan`; para desplegar, `main` avanza a
  `v2/plan` (`git push origin v2/plan:main v2/plan`) y GitHub Actions
  pasa las pruebas y publica en el VPS (D-80).
- Al cerrar: ✅/🧪/⚠️ y esperar su "ok" tras probar en el iPhone.
- Commits: si se lo pido, los hace Claude (con mi permiso en cada paso).
- Mis reglas de diseño (skill reglas-diseno-web) en cada formulario; la
  etiqueta flotante (regla 1) la elegí a sabiendas.
- Para arrancar servidores desde Claude: `.claude/launch.json` (no se sube):
  "vigia" (el de desarrollo), "galeria-fotos" y "calendario-prueba".

### Decisiones que más pesan al programar
- **Chat (D-51, D-64):** el historial se guarda y se reenvía TAL CUAL y las
  instrucciones no cambian nunca: la fecha y lo de temporada van en cada
  mensaje (`bloqueFecha()`). `llamarClaude()` usa la beta
  `thinking-binding-controls-2026-08-01` con `drop_block` para que las
  conversaciones viejas sigan si cambian las herramientas. `claude-sonnet-5-5`,
  `@anthropic-ai/sdk` 1.4.0 fija. Los ids de receta le llegan como
  `recetaId` con `NOTA_RECETA_ID` en el resultado, para que no los escriba
  (D-72): lo que se le avisa va en los resultados, no en las instrucciones.
- **Animaciones (D-56):** solo `transform`/`opacity`, 150 a 300 ms, nada con
  "Reducir movimiento"; View Transitions solo en lo que navega la app.
- **Lista (D-54):** `claveNombre()` decide si dos nombres son lo mismo; el
  servidor no repite líneas sin tachar.
- **Categorías (D-65):** `categoriaPorNombre()` en `compartido/categorias.js`;
  migraciones también en JS (`NNN_nombre.js` con `migrar(cliente)`).
- **Temporada (D-66):** listas fijas en `compartido/temporada.js` y
  `recetasTipicas.js`; fotos en `web/img/temporada/` con sus créditos en
  `docs/creditos-fotos.md` (si cambia una foto, su fila también).
- **Calendario (D-67):** la dirección iCal va cifrada (AES-256-GCM,
  `CLAVE_CALENDARIO`) y nunca vuelve al navegador ni a los logs; solo se
  pide a `calendar.google.com` (SSRF); lo importado no pisa nada y lo que
  toca la persona deja de ser importado.

### Lo que conviene recordar
**Al programar**
- Si cambio algo de `web/` o de `compartido/`, subir `VERSION` en `sw.js`; si
  añado un archivo, meterlo en `ARCHIVOS`.
- `replaceChildren()` es del navegador: un `undefined` o un `null` sale como
  texto (usar `...(x ? [nodo] : [])`); `el()` sí los ignora.
- Un `const` con flecha no se puede usar antes de su línea (zona muerta
  temporal); una `function` sí.
- Una escritura que hace la app sola (no la persona) va con
  `api.postSinAviso()`: si no, el avatar reacciona (`vigia:escritura`).
- Campos de fecha y hora en el iPhone: `appearance: none` y `min-width: 0`.
- Trazar un SVG: Safari no siempre respeta `pathLength`; medir con
  `getTotalLength()` (como `marcarVisto()` en `ilustraciones.js`).
- Variables de entorno nuevas: `config.js` no arranca sin ellas, así que se
  añaden en `/etc/stockpot/env` del VPS (con `sudoedit`) ANTES del push (y
  su copia en Bitwarden).
- Una migración ya aplicada en producción no se edita: se hace otra.
  `schema_migrations` guarda la `version`; para rehacer una en desarrollo,
  borrar por `version`.
- VS Code: la extensión SQL Server marca en rojo los `.sql` de PostgreSQL;
  no son errores.

**Al probar**
- Abrir la app en http://localhost:3000 (no 127.0.0.1: el Origin no
  coincidiría con `APP_ORIGEN`). Con el Service Worker: F12 › Application ›
  "Bypass for network" o Ctrl+Shift+R.
- `npm.cmd run dev` se reinicia varias veces al arrancar (`--watch` ve
  `node_modules`): si da ECONNRESET, esperar unos segundos.
- Login con 429 en desarrollo (5 intentos cada 15 min por email): reiniciar
  el servidor (los contadores están en memoria).
- PowerShell: las escrituras necesitan `-Headers @{ Origin =
  'http://localhost:3000' }`; en comillas dobles, `$` se escribe `` `$ ``.
- Playwright (`browser_run_code_unsafe`, con permiso del autor): usar
  `127.0.0.1` (resuelve `localhost` a `::1`), `bypassCSP` para cargar axe
  4.10.2 de cdnjs, y para las escrituras `ctx.route('**/api/**')` con
  `route.fetch()` y `origin: 'http://localhost:3000'` (si no, 403). Tras un
  clic, el ratón se queda encima: `mouse.move(0, 0)` antes de mirar colores.
- Lo que solo falla en Safari (las View Transitions, por ejemplo): WebKit
  de Playwright, ya instalado en `%LOCALAPPDATA%\ms-playwright` (con
  `node cli.js install webkit` del playwright-core de la caché de npx),
  y grabar con `recordVideo` para verlo fotograma a fotograma (el ffmpeg
  de Playwright saca PNG). Chromium no lo enseña.
- Navegador de Claude: el SW viejo sirve código viejo (borrar registros y
  cachés); con el panel oculto no avanzan las animaciones ni se cierra el
  `<dialog>`; un `.html` local no carga imágenes de internet (servirlo con
  un servidor de `.claude/launch.json`).
- La IA gasta cuota y céntimos: preguntar antes; al acabar,
  `aviso_ia_aceptado_en` y `aviso_chat_aceptado_en` a NULL y borrar `uso_ia`
  del día. Un 400 de Claude se lee gratis con `anthropic.messages.countTokens`.
- Calendario sin Google: `CALENDARIO_PRUEBAS_ORIGEN=http://127.0.0.1:8765`
  en `.env` (solo en desarrollo; quitarla al acabar) y "calendario-prueba"
  en `.claude/launch.json`, que sirve un `.ics` del scratchpad.
- Comprobar un despliegue: el job `publicar` de Actions ("Publicada …"),
  `VERSION` de `https://stockpot.es/sw.js` y `bash infra/comprobar.sh
  stockpot.es`; los logs, con `journalctl -u stockpot` en el servidor.
- Al acabar de probar, dejar a Ana como estaba (borrar lo creado).

**Secretos y cuentas**
- Copias en Bitwarden: `recetas-pwa · .env desarrollo` (comprobar
  `sslmode=verify-full`) y `vigia-produccion`. Las de producción (VAPID,
  `CRON_SECRETO`, keys de Anthropic y Resend, `CLAVE_CALENDARIO`) son
  distintas de las de desarrollo.
- Resend: dominio `correo.alvaroalme.dev`; las direcciones `.test` nunca se
  envían; sin key, los correos salen en la terminal.
- Workspace de Anthropic `vigia` con límite de gasto.

**Cuentas de prueba** (base de datos de DESARROLLO; nunca en producción,
porque este archivo es público):
- ana@prueba.test, "una clave larga": propietaria de "Casa de Ana" (11
  productos y nada más: sin recetas, lista, tuppers, huecos, invitaciones
  ni conversación desde el 2026-12-06).
- carla@prueba.test, "tercera clave larga": miembro de "Casa de Ana".
- dani@prueba.test, "cuarta clave larga": propietario de "Casa de Bea" (vacía).
- demo@prueba.test, "quinta clave larga": Lucía, la cuenta de las capturas de
  la landing (D-71): 16 productos, 7 recetas, la semana del 30-11 al 6-12, 4
  cosas en la lista y una conversación con el Ayudante. No borrarla: sirve
  para rehacer las capturas.

## Trabajo en dos equipos
Trabajo desde el sobremesa (Windows) y el portátil. Al empezar la sesión
recuérdame hacer `git pull`; al terminar, actualiza conmigo "Estado actual" y
recuérdame hacer commit y push.

