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
- `npm test`: las pruebas de `node:test` (341 al cerrar la fase 21)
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
**Versión 1 (fases 0 a 13): cerrada** el 2026-11-25 (`app-v57`; revisión de
seguridad en ARQUITECTURA §9.11).
**Versión 2 (fases 14 a 21, D-60 y D-62): cerrada** el 2026-12-03, con el
"ok" del autor a todo `docs/pruebas-version-2.md` en el iPhone. Fases: 14
(Usar pronto y modo cocina, D-61), 15 (Inicio "Hoy" y seis pestañas, D-62),
16 (Recetario con datos y filtros, D-63), 17 (Ayudante con contexto, D-64),
18 (Categorías y dibujos, D-65), 19 (Temporada con fotos, D-66), 20
(Calendario de Google, D-67) y 21 (Cierre).
En producción: `app-v68` (`a71d6fd` en `main`, migraciones hasta la 014).
**Fase 21 (Cierre de la Versión 2): aprobada** (2026-12-03; lo hizo Claude
a petición del autor). Hecho: `npm audit` (0), axe en todas las pantallas
(0, claro y oscuro, 375 px), revisión de seguridad de toda la Versión 2
(ARQUITECTURA §9.12: dos hallazgos medios del calendario arreglados, las
zonas horarias compartidas de ical.js y un tope de CPU), README al día,
`docs/pruebas-version-2.md` y este archivo resumido.
Los arreglos de la revisión, subidos el 2026-12-02 (`2c64de1`).
**Versión 3 (D-68): cerrada** el 2026-12-03, con el "ok" del autor a las
dos fases en el iPhone (`app-v68`, `a71d6fd`; 344 pruebas):
- **Fase 22 (Añadir varios productos, D-69):** "+ Añadir otro" apila, ✎
  vuelve al formulario, se queda la ubicación y `antesDeSalir()` en la
  Vista del router avisa antes de salir (flecha, enlace, gesto y Atrás).
- **Fase 23 ("Hoy comes" deslizante, D-70):** `GET /api/plan/dias?desde=`
  con las recetas completas en dos consultas; 7 tarjetas con
  `scroll-snap`, Hoy salvo al volver de un día (en `history.state`) y los
  días que no se ven con `inert`.
**Fase 24 (Landing, D-71): paso 1 hecho** (2026-12-03): en `/` sin sesión
y sin instalar; para quien la usaría; composición A (un iPhone con su
captura real por paso), 4 pasos e "Instálala en tu smartphone" (iPhone o
Android); "Tu cocina, bajo control" y textos con ejemplos de casa; estilo
doodle + narrativa con scroll (los dibujos se trazan solos, el iPhone fijo
en el centro con los pasos a un lado y otro; en el móvil, zoom a la
notificación en el paso 2; ayudante con gorro en el 3; "Planifica la
semana" en el 4; excepción a D-56 solo en la landing). Dibujos aprobados
en dos demos animadas.
**Fase 24, paso 2: hecho** (2026-12-03): los 10 SVG en `web/img/landing/`
(raíz `class="ilustracion"`: `.dibujo` ya es de D-65) y las 5 capturas
(Inicio, Nuevo producto, Usar pronto, Ayudante y Semana) en claro y oscuro,
en WebP de 375 y 750 px, de la cuenta de Lucía. En la del Ayudante se quitó
"(receta 39)" solo en la imagen (el fallo, arreglado en D-72).
**Fase 24, paso 3: escrito y probado en local** (2026-12-03, falta el "ok"
del autor): `pantallaPortada()` en `app.js` (sin sesión ni instalar, la
landing; `api.get(ruta, { irAEntrar: false })`), `pantallas/landing.js`
(Vista con `portada: true`), `componentes/ilustraciones.js` (SVG dentro de
la página con DOMParser), `css/landing.css`, `sw.js` en `app-v69` y
`herramientas/capturasLanding.js` (`cuenta` y `webp`). Solo
IntersectionObserver, sin `view()` (cada animación, una vez): pendiente de
que el autor lo apruebe, porque D-71 decía `view()`.
En producción `app-v71` (`953ab2c`): el paso 3 con dos arreglos tras verlo
en el iPhone (el trazo, medido con `getTotalLength()`, y la isla del
iPhone dibujado, que tapaba la cabecera de las capturas).
**D-73 (2026-12-04): la portada pasa a ser una nevera con scroll**
(sustituye a la composición A de D-71 y a "Cómo funciona"): la puerta se
abre girando sobre la bisagra y la cámara va a 5 productos (huevos y
ticket, espinacas, calabaza, el menú por dentro de la puerta y, con la
nevera cerrada, la lista pegada fuera), cada uno con su texto y su
captura en un iPhone pequeño. Dos maquetas animadas vistas por el autor.
**D-73, paso 2: hecho** (2026-12-04): `nevera-cuerpo`, `nevera-puerta` y
`nevera-puerta-dentro` (SVG de 200 × 400 que encajan) y la captura de
Lista; la olla se queda en el final.
**D-73, paso 3: escrito y probado en local** (2026-12-04, falta el "ok"
del autor): `landing.js` (`ESCENAS`; `ponerCamara()` calcula translate y
zoom y los pasa en `--camara-*`; el menú de dentro de la puerta se
proyecta a mano con el giro y la perspectiva; la puerta y la cámara se
esperan con `setTimeout`), `landing.css` (medidas en `cqh` de la escena,
`isolation` en el iPhone) y `sw.js` en `app-v72`; fuera los `paso-*.svg`.
En producción `app-v72` (`03169ae`): la nevera.
**D-74 (2026-12-04): la portada pasa a ser una cocina ilustrada**
(sustituye a la nevera de D-73): cocina isométrica sin paredes en estilo
retro plano (paleta v4), con imágenes del autor hechas con IA (Recraft y
otras, a 2000 px, fondo blanco quitado) en capas (cocina vacía, portada con
el gorro sentado, mesa recortada, 4 posturas del gorro y la olla). El
Ayudante es un gorro de cocinero que anda contigo por 5 paradas (encimera,
nevera, fogones, mesa y vitrina) con un bocadillo; la olla sale de un
salto en los fogones y al final el círculo se cierra sobre ella. **Paso 1
hecho** con la maqueta (artefacto privado "Stockpot · Cocina con
ilustraciones"; los archivos, en el scratchpad de la sesión).
**D-74, paso 2: preguntas contestadas** (2026-12-05): las imágenes se
rehacen con Gemini (las de Recraft gratis son de Recraft: solo uso
personal), con una segunda postura de andar y la portada igual a la cocina
salvo el gorro; movimiento "Encaja" (snap solo en el recorrido); cada paso
con su captura; las imágenes en la caché la primera vez que se ven.
**D-74, paso 2: hecho** (2026-12-05): cocina, portada, 4 posturas del gorro
y olla generadas en Gemini (fondo magenta); `ilustraciones-originales/`
(no se sube) con los JPG y `preparar.py`; 8 WebP en `web/img/landing/`
(`cocina*`, `gorro-*`, `olla-personaje`; unos 490 KB) y sus créditos en
`docs/creditos-fotos.md`. Maqueta aprobada: paradas medidas otra vez, el
gorro baja de la mesa de un salto, zoom máximo ×2,6.
**D-74, paso 3: escrito y probado en local** (2026-12-05, falta el "ok"
del autor): `landing.js` (`PARADAS` y `PASOS`; `medir()` encuadra cada
parada en lo que deja libre su tarjeta; un `requestAnimationFrame` lleva
cámara y gorro; IntersectionObserver en una franja del centro; la clase
`landing-encaja` en `<html>` pone el snap), `landing.css` (escena sticky,
tarjetas de la app en claro y oscuro) y `sw.js` en `app-v73`
(`ILUSTRACIONES` con `guardarFoto()`; fuera los `nevera-*.svg`). Pendiente
del "ok": "Instálala" y el pie también tienen snap (con `mandatory`, si no,
no se llega a ellos).
**D-74, paso 4: desplegado** (2026-12-05, `app-v73`, `c976146`) y probado
en el iPhone. Cambio que pidió el autor: "Instálala" antes de
"¿Empezamos?" (en el iPhone, Safari y la app instalada no comparten la
sesión); la última parada, sin tarjeta, y "¿Empezamos?" en su sección tras
"Instálala" (`app-v74`, `9bc4584`). Después, una flecha ⌄ en cada tarjeta
que dice que hay que seguir bajando y, al tocarla, baja una parada (icono
`abajo` en `iconos.js`; `sw.js` en `app-v75`, `b49514e`). En producción
`app-v75` (`b49514e`).
Tras verlo en el iPhone (2026-12-06), escrito y probado en local, sin
subir (`app-v76`): la flecha es una píldora "Siguiente ⌄" en el color
primario; al cerrarse el círculo aparece "¡Instálala en tu smartphone!",
que baja a la guía; y la guía avisa de instalar antes de crear la cuenta
(la app instalada sin sesión abre "Entrar": el autor lo deja así).
Después (2026-12-06, `app-v77`, sin subir): el cierre sin bocadillo, con
el círculo más cerrado y el botón centrado debajo (`medirFinal()`); la
primera tarjeta con "Cómo funciona ⌄" (principal) y "Crear cuenta" (en
blanco), sin "Entrar"; "Instálala" y "¿Empezamos?" sobre los rayos y en
tarjetas retro (`.landing__retro`); y `preparar.py` con `ESCALA = 2`, que
toma las imágenes escaladas ×4 con Upscayl de `ilustraciones-originales/x4/`
(hecho: las 8 WebP al doble, unos 1,1 MB). Y "⌃ Anterior" en cada paso y
"⌃ Volver arriba" en el pie (`crearNavegacion()`, icono `arriba`).
**Siguiente:** subir `app-v77`, verlo en el iPhone y el "ok" del autor para
cerrar D-74 (con el snap en "Instálala" y el pie, y solo
IntersectionObserver en vez de `view()`).
**Pendiente fuera del código:** subir DMARC a `p=quarantine` en Cloudflare
a partir del 2026-12-09 (D-53) y borrar la regla amplia del firewall del PC
(SEC-01).

El detalle de cada fase y cada paso está en ARQUITECTURA §10 (con su "Hecho
cuando"), las decisiones en §11 y los cambios en `git log`. La historia
larga que había aquí se resumió al cerrar la fase 21.

### Cómo se trabaja una fase (Versión 2)
- Paso 1: contestar con el autor las "Preguntas para el paso 1" de §10 y
  apuntarlas como su propia D-xx (en §10 y §11) y en DISENO_UI. Si hay que
  ver opciones, maquetas antes de escribir nada.
- Cada paso: el autor elige "Escríbelo tú y explícamelo" o lo escribe él;
  se prueba (pruebas, servidor, navegador a 375 px, claro y oscuro, axe) y
  se apunta en §10 y en este archivo. Commit solo con su permiso.
- Ramas: se trabaja en `v2/plan`; para desplegar, `main` avanza a
  `v2/plan` (`git push origin v2/plan:main v2/plan`) y Render despliega.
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
  añaden en Render ANTES del push (y su copia en Bitwarden).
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
- Comprobar un despliegue: `VERSION` de `https://vigia-despensa.onrender.com/sw.js`
  y `/api/salud`; en los Logs de Render, "Migraciones aplicadas: …".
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
- ana@prueba.test, "una clave larga": propietaria de "Casa de Ana" (10
  productos; sin recetas, tuppers ni huecos desde el 2026-12-02).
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

