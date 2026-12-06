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
**Fase 24 (Landing, D-71, D-73 y D-74): cerrada** el 2026-12-06, con el
"ok" del autor en el iPhone (`app-v77`, `f85c8d1`; 346 pruebas). La
landing sale en `/` sin sesión y sin instalar (`pantallaPortada()` en
`app.js`; instalada y sin sesión, "Entrar"). Pasó por tres portadas: la
composición A con un iPhone por paso (D-71), una nevera con scroll (D-73)
y la que queda, **una cocina ilustrada (D-74)**: el gorro de cocinero (el
Ayudante) anda por 5 paradas con su bocadillo, su tarjeta y su captura, la
olla sale en los fogones y el círculo se cierra sobre ella; luego
"¡Instálala en tu smartphone!", la guía (instalar antes de crear la
cuenta: Safari y la app instalada no comparten la sesión), "¿Empezamos?"
y el pie, en tarjetas retro sobre los rayos. Cada paso con "⌃ Anterior" y
"Siguiente ⌄"; el pie con "⌃ Volver arriba". Snap `mandatory` (también en
"Instálala" y el pie) y solo IntersectionObserver, sin `view()`: los dos,
aprobados al cerrar.
- Código: `pantallas/landing.js` (`PARADAS`, `PASOS`, `medir()` y
  `medirFinal()`, un `requestAnimationFrame` para cámara y gorro),
  `css/landing.css`, `componentes/ilustraciones.js` y, en `sw.js`,
  `ILUSTRACIONES` con `guardarFoto()` (la caché de la versión).
- Imágenes: generadas con Gemini por el autor, escaladas ×4 con Upscayl y
  pasadas a WebP al doble (`ESCALA = 2`) con
  `ilustraciones-originales/preparar.py` (no se sube; los originales en
  `x4/`); créditos en `docs/creditos-fotos.md`. Las capturas, de la cuenta
  de Lucía con `herramientas/capturasLanding.js`.
En producción: `app-v77` (`f85c8d1` en `main`, migraciones hasta la 014).
**Versión 4 (D-75): empieza** el 2026-12-06 con la **fase 25, rediseño
v4** (el estilo retro de la landing en toda la app). **Paso 1 hecho**
(2026-12-06), con una maqueta de la app de verdad (artefacto privado
"Stockpot · Rediseño v4 de la app"): los componentes comunes (tokens y
`componentes.css`), "Como la landing" (borde de 2,5 px y sombra dura de
4 px, 3 px en botones), oscuro de verdad (línea y sombra en cielo), botón
principal con sombra cielo (en oscuro, arena), al pulsar se hunde en su
sombra (excepción pequeña a D-56) y el gorro en los vacíos y como cara de
cada respuesta del Ayudante, y la olla en Bienvenida.
**Fase 25, paso 2: hecho** (2026-12-06): `web/img/personajes/`
(`gorro-saluda`, `gorro-cara` y `olla`, unos 67 KB) con
`ilustraciones-originales/personajes.py` (no se sube), que parte de las
WebP de la landing; en oscuro el gorro necesitará un contorno claro.
**Fase 25, paso 3: escrito y probado en local** (2026-12-06, falta el
"ok" del autor; `app-v78`): tokens de la línea y la sombra dura en
`tokens.css` (las sombras en el bloque de colores: el `var()` se resuelve
en `:root`) y aplicados en `componentes.css` a los componentes comunes; al
pulsar, se hunden en su sombra. axe 0 en 10 pantallas, claro y oscuro.
Ajustado el mismo día a la maqueta **"Intermedio"** (`app-v79`, cambio de
D-75): borde de 3 px y sombra de 5 px (4 en botones), radios de 16 px, la
mostaza en la pestaña activa y bajo los títulos de sección, los dibujos en
círculos mostaza clara y cielo, y Fraunces se queda. La landing, con sus
2,5 y 4 px (`.landing` los vuelve a poner). axe 0 en 11 pantallas.
Luego (`app-v80`): el saludo de Inicio en dos líneas ("Hola," pequeño y
el nombre a 36 px) y la trama de puntos de la landing en el fondo
(`--fondo-trama`).
**Fase 25, paso 4: escrito y probado en local** (2026-12-06, falta el
"ok" del autor; `app-v81`): el gorro en su sol de rayos en todos los
`crearVacio()`, su cara en cada respuesta del Ayudante y la olla en
Bienvenida; los tres personajes en `ARCHIVOS` del `sw.js`.
**Fase 25, paso 5: escrito y probado en local** (2026-12-06, falta el
"ok" del autor; `app-v82`): las reglas de pantallas sueltas a la línea y
la sombra dura, el aire del título de la cabecera, las capturas de la
landing rehechas (reloj del navegador en el 2026-12-03 con
`page.clock.setFixedTime`, sin tocar datos ni gastar IA) y axe 0 en las
40 pantallas, claro y oscuro.
**Fase 25, paso 6: desplegado** el 2026-12-06 (`app-v82`, `24d2d9f` en
`main`, sin migraciones) y **fase 25 aprobada** con el "ok" del autor en
el iPhone.
En producción: `app-v82` (`24d2d9f` en `main`, migraciones hasta la 014).
**Avatares al estilo nuevo (D-76): aprobado** el 2026-12-06 en el iPhone
(`app-v83`, `7676da1` en `main`). Se miró
cambiarlos por dibujos de Gemini, pero blobatar se queda, sin su círculo:
`.avatar` pinta la línea, la sombra dura y el fondo mostaza clara o cielo
según el tono del blob (`compartido/fondoAvatar.js`); en oscuro, el azul
y arena para los muy oscuros; a 24 y 32 px, línea fina y sin sombra.
353 pruebas.
En producción: `app-v83` (`7676da1` en `main`, migraciones hasta la 014).
**Arreglos del iPhone (D-77): aprobados** el 2026-12-06 en el iPhone
(`app-v85`, `278f0cb` en `main`, **migración 015**; 356 pruebas):
- el Ayudante abre en el último mensaje: `abrirAbajo` en la Vista (el
  router baja en vez de subir a 0) y un `ResizeObserver` que lo mantiene
  abajo hasta que la persona toca o se va; entra sin View Transition, con
  un fundido de 150 ms (`fundirDentro()`), porque Safari descoloca sus
  fotos si el scroll cambia dentro de ella;
- un tupper de casa en el cuadrante: cuarta opción en Planificar hueco,
  `tupper_id` con clave ajena doble `(tupper_id, hogar_id)` y el nombre
  copiado en `texto_libre` (aviso, chat y equilibrio no cambian); avisa si
  caduca antes del día; "Tupper" en Semana, Plan del día e Inicio.
En producción: `app-v85` (`278f0cb` en `main`, migraciones hasta la 015).
**Siguiente:** por decidir con el autor.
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

