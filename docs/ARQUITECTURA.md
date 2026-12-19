# Arquitectura — Vigía (antes Recetas Nevera PWA)

| | |
|---|---|
| **Estado** | Fase A **aprobada** el 19 de octubre de 2026 |
| **Fecha** | 19 de octubre de 2026 |
| **Especificación funcional** | App Expo "Recetas Nevera" (Fases 0–5 aprobadas), de solo lectura |
| **Qué cambia** | De app nativa con SQLite local a **PWA instalable** con **API REST en Node** y **PostgreSQL en un servidor** |

Convenciones del documento:
- **[sin verificar]**: no lo he podido confirmar en una fuente oficial. Se comprueba en la fase indicada antes de escribir código que dependa de ello.
- **D-xx**: una decisión tomada (sección 11). **P-xx**: una propuesta que espera tu "ok" (sección 11.2).

---

## 1. Objetivo y alcance

**Objetivo:** recrear Recetas Nevera como PWA instalable en el iPhone, con:
- el inventario y el resto de datos en una base de datos real en un servidor;
- cuentas de usuario y hogares compartidos;
- avisos por Web Push.

Se mantienen las mismas reglas, constantes y prompts que en la app Expo.

### 1.1 Funcionalidades y su equivalencia

| Funcionalidad | App Expo | PWA |
|---|---|---|
| **Inventario** (Nevera, Despensa, Congelador) | SQLite local; añadir, editar, mover y borrar | Igual, a través de la API (`/api/productos`), en PostgreSQL y compartido por el hogar |
| **"¿Dónde lo guardas?"** | `ubicacionesPosibles()`: con varias ubicaciones no se propone ninguna | El mismo módulo, portado a `compartido/ubicaciones.js` |
| **Tuppers con aviso** | Notificación local el día anterior al límite a las 10:00, con botón "Marcar como consumido" | **Web Push** enviado por el servidor a las 10:00 (hora del hogar). **Sin botón en el aviso** (iOS no lo admite, R-03): al tocarlo se abre la ficha del tupper con el botón visible, que era el plan B de Expo |
| **Escaneo de tickets** | Foto, galería o PDF → Claude → revisión línea a línea → transacción | Igual. La foto y el PDF van **al servidor**, que llama a Claude. La key nunca llega al navegador |
| **Recetas con IA** | `NUMERO_RECETAS = 3`, `PERSONAS = 2`, priorizando lo que caduca antes | Mismo prompt **tal cual** (`docs/PROMPTS.md` §1.3); el servidor lee el inventario él mismo |
| **"Qué me falta"** | Calculado en el momento con `estadoIngrediente()` | Igual, en el navegador, con `compartido/cocina.js` y el inventario recién pedido. No se guarda |
| **"La he cocinado"** | Transacción SQLite: descuenta productos y consume tuppers | **Una transacción PostgreSQL** con bloqueo de filas (`FOR UPDATE`), porque ahora varias personas pueden tocar el mismo inventario a la vez |
| **Planificador semanal** | Comida y cena de lunes a domingo; aviso la noche anterior a una hora configurable (21:00 por defecto) | Igual, compartido por el hogar; el aviso lo envía el servidor por Web Push |
| **Ajustes → Perfil** | API key de Claude y hora del aviso | **Ya no hay API key** (está en el servidor, D-05). **Perfil** (fase 9, D-52), que se abre con tu avatar desde la cabecera: datos personales, seguridad (contraseña y sesiones), hogar e invitaciones, avisos y cuota de IA |
| **Lista de la compra** | No existía | Compartida por el hogar; se añade sola cuando un producto se está acabando (10 %, o 1 unidad) y se tacha sola al volver al inventario (fase 12, D-54) |
| **Cuentas y hogar** | No existían | Registro, inicio de sesión, hogar compartido con invitación (D-01, D-03, D-04) |
| **Sin conexión** | Siempre funcionaba (todo era local) | Solo lectura con la última copia guardada (D-09) |

### 1.2 Fuera de alcance de la primera versión
- Escribir sin conexión y sincronizar después (descartado en D-09).
- Varios hogares por usuario (P-01).
- Recuperar la contraseña por email hasta la fase 10 (P-10; movida por D-52 y D-53).
- Analíticas, temas personalizados y cualquier cosa que no esté en la app Expo.
  Excepciones que decidió el autor el 2026-11-18: el perfil con avatar (D-52),
  las animaciones (D-56) y la lista de la compra (D-54).
- La versión 2: su plan de fases (14 a 20) está en §10, "Versión 2" (D-60).

### 1.3 Diferencias de comportamiento respecto a la app Expo

| # | Diferencia | Motivo |
|---|---|---|
| DIF-01 | El aviso del tupper no trae el botón "Marcar como consumido": se pulsa en la ficha | R-03: iOS no admite acciones en las notificaciones web |
| DIF-02 | Los avisos llegan **hasta 5 minutos tarde** (10:00–10:05) | D-07: el programador se dispara cada 5 min |
| DIF-03 | Los avisos solo llegan si la PWA está **instalada en la pantalla de inicio** y se han activado en ese dispositivo | R-01 y R-02 |
| DIF-04 | Sin red solo se puede consultar | D-09 |
| DIF-05 | Hay que tener cuenta e iniciar sesión | D-01 y D-04 |
| DIF-06 | Si otra persona del hogar gasta un producto mientras revisas "La he cocinado", el servidor rechaza el descuento (409) y te pide revisar | P-07: el inventario es compartido |
| DIF-07 | Llamadas a la IA limitadas a 10 por persona y día | D-05 y D-15 |
| DIF-08 | Antes del primer escaneo se muestra un aviso de privacidad que hay que aceptar | SEC-04, ahora obligatorio porque la app es abierta |

---

## 2. Restricciones de la plataforma (verificadas)

| ID | Restricción | Fuente | Cómo afecta al diseño |
|---|---|---|---|
| R-01 | En iOS/iPadOS, Web Push solo funciona en **web apps añadidas a la pantalla de inicio** (desde iOS 16.4), y el manifest debe declarar `display` como `standalone` o `fullscreen`. Una web sin ese manifest se guarda como marcador y se abre en el navegador | [WebKit: Web Push for Web Apps on iOS and iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) | `manifest.webmanifest` con `"display": "standalone"`. En Safari sin instalar, Ajustes muestra cómo instalarla en lugar del botón de activar avisos |
| R-02 | El permiso de notificaciones se pide **en respuesta a una acción del usuario**, como pulsar un botón de "suscribirse" | Misma fuente | Botón "Activar avisos en este dispositivo" en Ajustes y en el primer uso. Nunca se pide al cargar la página |
| R-03 | Safari, también el de iOS, **no admite `actions`** (botones) en `showNotification()` | [caniuse: options.actions](https://caniuse.com/mdn-api_serviceworkerregistration_shownotification_options_actions_parameter) · [MDN: showNotification](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/showNotification) | DIF-01. El aviso abre `/tupper/:id`, cuya acción principal es "Marcar como consumido". Lo mismo resuelve SEC-07 |
| R-04 | **Declarative Web Push** (iOS/iPadOS 18.4+): JSON con `"web_push": 8030`, un objeto `notification` con `title` obligatorio y la URL `navigate`. Se puede suscribir con `window.pushManager` sin Service Worker. Si hay Service Worker se dispara `push` igualmente, y si no muestra su propio aviso a tiempo **se usa el declarativo como respaldo** | [WebKit: Meet Declarative Web Push](https://webkit.org/blog/16535/meet-declarative-web-push/) | D-13: un único formato de mensaje. Entre iOS 16.4 y 18.3 lo muestra el Service Worker. Comprobado el 2026-11-08 en el blog (el *explainer* es un borrador anterior): `navigate` y `app_badge` van **dentro** de `notification`; `title` y `navigate` son obligatorios. `tag` no se cita, pero es de `NotificationOptions`. Con SW, iOS lanza `push` y usa el declarativo solo si el SW no muestra su aviso |
| R-05 | La API de Badging (`setAppBadge`) existe en las web apps de iOS | [WebKit 13878](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) | No se usa en la v1 (la app Expo tampoco ponía globo: `shouldSetBadge: false`) |
| R-06 | Una web app de la pantalla de inicio tiene las mismas cuotas de almacenamiento que el navegador. Si no se usa en un tiempo, sus datos **pueden borrarse**; `navigator.storage.persist()` se concede según heurísticas, como estar instalada | [WebKit: Updates to Storage Policy](https://webkit.org/blog/14403/updates-to-storage-policy/) | La caché local es **solo una copia**: la fuente de verdad es el servidor. Si iOS la borra no se pierde nada. Se llama a `persist()` como mejora |
| R-07 | Unión Europea: Apple anunció que quitaría las web apps de la pantalla de inicio en iOS 17.4, pero **se echó atrás** y las mantiene | Prensa de marzo de 2024: [9to5Mac](https://9to5mac.com/2024/02/08/ios-17-4-web-app-eu/), [iMore](https://imore.com/ios/apple-backtracks-ios-174-web-app-changes-in-eu-just-weeks-after-citing-security-and-privacy-concerns). **[sin verificar en fuente oficial actual]**: la [página de Apple sobre la DMA](https://developer.apple.com/support/dma-and-apps-in-the-eu/) ya no lo menciona | Comprobado: la app está instalada en la pantalla de inicio de mi iPhone, en España, desde la fase 3 |
| R-08 | Cámara: `<input type="file" accept="image/*" capture="environment">` abre la cámara trasera en móviles | Verificado en MDN (2026-11-09): `capture` no funciona en todos los navegadores y, si funciona, abre solo la cámara. **No se usa**; en iOS se comprueba el menú del input en el paso 6 | El ticket se elige con un `<input type="file">` de toda la vida: cámara, galería o archivo, sin librerías |
| R-09 | **Render gratis:** el servicio se duerme tras 15 min sin tráfico y tarda **unos 50 segundos en despertar**; 750 h/mes por workspace | [Render: Free instances](https://render.com/docs/free) | D-07: el ping cada 5 min lo mantiene despierto. Un mes de 31 días son 744 h (< 750), pero **solo cabe un servicio gratuito** en el workspace. Si aun así está dormido, el frontend muestra "Despertando el servidor…" |
| R-10 | **Render gratis:** el Postgres caduca a los 30 días | [Render: Free instances](https://render.com/docs/free) | Descartado como base de datos (D-06) |
| R-11 | **Neon gratis:** 1 GB por proyecto y 100 CU-h al mes; se suspende tras 5 min sin uso (no se puede desactivar); despierta "en unos cientos de milisegundos"; al agotar las CU-h la base de datos se para hasta el mes siguiente sin borrar datos | [Neon: Plans](https://neon.com/docs/introduction/plans) · [Neon: Scale to zero](https://neon.com/docs/introduction/scale-to-zero) | D-14: **el ping no toca la base de datos** salvo cuando hay que avisar. Si no, 744 h × 0,25 CU ≈ 186 CU-h > 100 |
| R-12 | **cron-job.org:** gratis; como mucho una vez por minuto; tiempo máximo de respuesta de 30 s; admite cabeceras propias | [cron-job.org: FAQ](https://cron-job.org/en/faq/) | `POST /api/tareas/avisos` responde siempre en < 30 s. Las horas las calcula el servidor (la zona horaria de cron-job.org da igual) |
| R-13 | **Vercel Hobby:** cron una vez al día con ±59 min. **GitHub Actions:** cada 5 min como mínimo, en UTC, con retrasos en hora punta | [Vercel Cron](https://vercel.com/docs/cron-jobs/usage-and-pricing) · [GitHub Actions schedule](https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows#schedule) | Descartados como programador (D-07) |
| R-14 | **Supabase gratis:** el proyecto se pausa tras 1 semana sin actividad | [Supabase: Pricing](https://supabase.com/pricing) | Descartado (D-06) |
| R-15 | **PostgreSQL:** los `CHECK` no admiten subconsultas ni miran otras filas. `ON DELETE SET NULL (columna)` pone a NULL solo las columnas indicadas de una clave foránea compuesta | [PostgreSQL: CREATE TABLE](https://www.postgresql.org/docs/current/sql-createtable.html) (**desde PostgreSQL 15**, verificado el 2026-10-27 en las [notas de la versión 15](https://www.postgresql.org/docs/release/15.0/); Neon admite las versiones 14 a 18 según su [política de versiones](https://neon.com/docs/postgresql/postgres-version-policy)) | Las reglas entre tablas (que la receta sea del mismo hogar) se resuelven con una **FK compuesta** (§4.1). Ninguna regla de negocio va en un CHECK que no pueda funcionar |
| R-16 | Web Push exige un **contexto seguro**: HTTPS, o `http://localhost` en desarrollo | Comprobado en la fase 4: los avisos llegan al iPhone con la app de Render (HTTPS) | En el PC se desarrolla en `http://localhost`. El iPhone se prueba **contra el despliegue HTTPS de Render**, así que no hace falta abrir el firewall (SEC-01) |
| R-17 | **API de Claude:** la misma petición que en Expo (`output_config.format` con `json_schema`, beta `server-side-fallback-2026-07-01`, `stop_reason`) | Código de `lib/claude.ts`. Verificado (2026-11-09) contra la documentación actual: `fallbacks: 'default'` con `server-side-fallback-2026-07-01` es la forma válida en `claude-sonnet-5-5`; Sonnet 5.5 añade bloques `thinking` (vacíos), que el filtro `type === 'text'` ya descarta | Se porta tal cual a `server/servicios/claude.js` |

---

## 3. Diagrama de la arquitectura

```mermaid
flowchart LR
  subgraph Dispositivo["iPhone / navegador del PC"]
    UI["PWA<br/>HTML + CSS + JS (módulos ES)"]
    SW["Service Worker<br/>caché + push + toque"]
    CACHE[("Cache Storage<br/>app + última copia de datos")]
  end

  subgraph Render["Render: un servicio Node + Express"]
    EST["Archivos estáticos<br/>web/ y compartido/"]
    API["API REST /api/*<br/>sesión, validación, límites"]
    AG["Agenda de avisos<br/>(próximo aviso en memoria)"]
  end

  BD[("PostgreSQL<br/>Neon")]
  CRON["cron-job.org<br/>cada 5 min"]
  PUSH["Servicio de push<br/>Apple / Google / Mozilla"]
  CLAUDE["API de Claude"]

  EST -- "HTML, CSS, JS" --> UI
  UI -- "fetch + cookie de sesión<br/>(mismo origen)" --> API
  UI <--> SW
  SW <--> CACHE
  API -- "SQL parametrizado<br/>+ transacciones" --> BD
  API -- "x-api-key<br/>(solo en el servidor)" --> CLAUDE
  API -- "cambios en tuppers / plan / hora" --> AG
  CRON -- "POST /api/tareas/avisos<br/>Authorization: Bearer secreto" --> AG
  AG -- "solo cuando toca" --> BD
  AG -- "web-push (VAPID)" --> PUSH
  PUSH -- "mensaje cifrado" --> SW
```

**Cómo leerlo:**
- El navegador **solo** habla con Render, y siempre en el mismo origen: sin CORS. La base de datos y Claude solo son accesibles desde el servidor.
- El Service Worker hace tres cosas: guarda la app y la última copia de los datos para usarlos sin red, recibe los push y abre la pantalla correcta al tocar el aviso.
- cron-job.org solo despierta a la agenda. La agenda consulta la base de datos **únicamente** cuando ha llegado la hora del próximo aviso (D-14).

---

## 4. Modelo de datos

### 4.1 Esquema SQL (estado final, tras todas las migraciones)

Criterios comunes y por qué:
- **`BIGINT GENERATED ALWAYS AS IDENTITY`** en lugar de `SERIAL`: es la forma estándar SQL y no permite insertar ids a mano por error.
- **Los nombres de columnas de las 6 tablas originales se mantienen** (`fecha_alta`, `agotado`, `created_at`…), para portar `lib/*.ts` casi línea a línea.
- **`BOOLEAN`** en lugar de `INTEGER CHECK (x IN (0,1))`: PostgreSQL tiene booleanos de verdad.
- **`DATE`** para fechas sin hora (caducidad, fecha límite) y **`TIMESTAMPTZ`** para instantes (altas, envíos). Así "el día" no depende de UTC.
- **`NUMERIC(9,3)`** en lugar de `REAL` para cantidades. Es decimal exacto (0,1 + 0,2 = 0,3), coherente con `redondear()` a 3 decimales, y cabe el máximo de 100 000. Ojo: `pg` devuelve `NUMERIC` **como texto**; la capa de servicios lo convierte con `Number()`.
- **Los límites de SEC-05 se repiten como `CHECK`.** Si un día falla la validación de la API, la base de datos sigue sin aceptar datos absurdos (defensa en profundidad).
- **PostgreSQL no crea índices en las claves foráneas por sí solo**, así que se crean a mano donde se filtra o se hace JOIN.
- **Cada tabla de datos lleva `hogar_id`** (D-03). Todas las consultas filtran por el hogar **de la sesión**, nunca por uno que envíe el cliente.

```sql
-- ===================== Cuentas y hogares =====================

-- Personas registradas. El email se guarda siempre en minúsculas (lo
-- normaliza la API; el CHECK lo garantiza) para que UNIQUE funcione.
CREATE TABLE usuarios (
  id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email                 TEXT NOT NULL UNIQUE
                        CHECK (char_length(email) BETWEEN 3 AND 254 AND email = lower(email)),
  nombre                TEXT NOT NULL CHECK (char_length(btrim(nombre)) BETWEEN 1 AND 80),
  hash_contrasena       TEXT NOT NULL,          -- "scrypt$N$r$p$sal$hash" (D-04)
  aviso_ia_aceptado_en  TIMESTAMPTZ,            -- SEC-04: NULL = aún no ha aceptado
  aviso_chat_aceptado_en TIMESTAMPTZ,           -- D-51: el aviso propio del chat
  -- D-52: de esta semilla sale SIEMPRE el mismo avatar (lo dibuja blobatar).
  -- 32 cifras hexadecimales al azar; "Otro avatar" la cambia.
  avatar_semilla        TEXT NOT NULL DEFAULT replace(gen_random_uuid()::text, '-', '')
                        CHECK (avatar_semilla ~ '^[0-9a-f]{32}$'),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Una casa: comparte inventario, tuppers, recetas y plan.
-- Sustituye a la tabla clave/valor `ajustes` (ver nota abajo).
CREATE TABLE hogares (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre           TEXT NOT NULL CHECK (char_length(btrim(nombre)) BETWEEN 1 AND 80),
  zona_horaria     TEXT NOT NULL DEFAULT 'Europe/Madrid'    -- la valida la API (lista IANA)
                   CHECK (char_length(zona_horaria) BETWEEN 1 AND 64),
  hora_aviso_plan  TIME NOT NULL DEFAULT '21:00'
                   CHECK (date_part('second', hora_aviso_plan) = 0),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Quién vive en cada hogar. PRIMARY KEY (usuario_id): una persona está en
-- UN solo hogar (P-01). Al borrar el hogar o la persona, se borra la fila.
CREATE TABLE miembros (
  usuario_id  BIGINT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  hogar_id    BIGINT NOT NULL REFERENCES hogares(id) ON DELETE CASCADE,
  rol         TEXT NOT NULL CHECK (rol IN ('propietario', 'miembro')),
  unido_en    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX miembros_hogar_idx ON miembros (hogar_id);

-- Códigos para unirse a un hogar. Se guarda el HASH (SHA-256), no el código:
-- si alguien lee la base de datos, no puede usarlos. Un solo uso; caducan.
CREATE TABLE invitaciones (
  codigo_hash  TEXT PRIMARY KEY,
  hogar_id     BIGINT NOT NULL REFERENCES hogares(id) ON DELETE CASCADE,
  creada_por   BIGINT REFERENCES usuarios(id) ON DELETE SET NULL,
  caduca_en    TIMESTAMPTZ NOT NULL,
  usada_en     TIMESTAMPTZ
);
CREATE INDEX invitaciones_hogar_idx ON invitaciones (hogar_id);

-- Sesiones abiertas. La cookie lleva un token aleatorio; aquí solo su hash.
CREATE TABLE sesiones (
  token_hash  TEXT PRIMARY KEY,
  usuario_id  BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  caduca_en   TIMESTAMPTZ NOT NULL
);
CREATE INDEX sesiones_usuario_idx ON sesiones (usuario_id);

-- Enlaces que se envían por correo (D-53): "¿Has olvidado la contraseña?"
-- (tipo 'recuperar', 30 min) y confirmar un email nuevo (tipo 'email', 24 h).
-- Como las sesiones: el token va en el enlace y aquí solo su SHA-256.
-- Un enlace sirve UNA vez (usada_en).
CREATE TABLE enlaces_correo (
  token_hash   TEXT PRIMARY KEY,
  usuario_id   BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo         TEXT NOT NULL CHECK (tipo IN ('recuperar', 'email')),
  -- Solo en los de tipo 'email': la dirección que hay que confirmar.
  email_nuevo  TEXT CHECK (char_length(email_nuevo) BETWEEN 3 AND 254 AND email_nuevo = lower(email_nuevo)),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  caduca_en    TIMESTAMPTZ NOT NULL,
  usada_en     TIMESTAMPTZ,
  CHECK ((tipo = 'email') = (email_nuevo IS NOT NULL))
);
CREATE INDEX enlaces_correo_usuario_idx ON enlaces_correo (usuario_id, tipo);

-- ===================== Las 6 tablas de la app Expo =====================

-- Productos del inventario. Igual que en Expo: el mismo alimento en dos
-- sitios son dos filas. El CHECK final hace imposible "agotado con cantidad"
-- o "disponible con 0".
CREATE TABLE productos (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  hogar_id         BIGINT NOT NULL REFERENCES hogares(id) ON DELETE CASCADE,
  nombre           TEXT NOT NULL CHECK (char_length(btrim(nombre)) BETWEEN 1 AND 80),
  cantidad         NUMERIC(9,3) NOT NULL CHECK (cantidad BETWEEN 0 AND 100000),
  unidad           TEXT NOT NULL CHECK (unidad IN ('g', 'kg', 'ml', 'l', 'unidades')),
  ubicacion        TEXT NOT NULL CHECK (ubicacion IN ('nevera', 'despensa', 'congelador')),
  fecha_alta       TIMESTAMPTZ NOT NULL DEFAULT now(),
  fecha_caducidad  DATE,
  agotado          BOOLEAN NOT NULL DEFAULT false,
  -- 013 (D-65): siempre una de CATEGORIAS_PRODUCTO; 'otros' si no se sabe.
  -- (lista_compra lleva la misma columna.)
  categoria        TEXT NOT NULL DEFAULT 'otros' CHECK (categoria IN ('verduras', 'fruta', 'carne', 'pescado', 'lacteos', 'huevos', 'legumbres', 'pasta_arroz', 'despensa', 'otros')),
  CHECK ((agotado AND cantidad = 0) OR (NOT agotado AND cantidad > 0))
);
-- Índice PARCIAL: solo los no agotados, que son los que se listan
-- (WHERE hogar_id = $1 AND ubicacion = $2 AND NOT agotado ORDER BY fecha_caducidad).
CREATE INDEX productos_listado_idx ON productos (hogar_id, ubicacion, fecha_caducidad)
  WHERE NOT agotado;

-- Tuppers. `notification_id` (id del aviso local en Expo) desaparece:
-- ahora el servidor marca `aviso_enviado_en` cuando lo envía, y así nunca
-- avisa dos veces del mismo tupper.
CREATE TABLE tuppers (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  hogar_id          BIGINT NOT NULL REFERENCES hogares(id) ON DELETE CASCADE,
  nombre            TEXT NOT NULL CHECK (char_length(btrim(nombre)) BETWEEN 1 AND 80),
  ubicacion         TEXT NOT NULL CHECK (ubicacion IN ('nevera', 'despensa', 'congelador')),
  fecha_alta        TIMESTAMPTZ NOT NULL DEFAULT now(),
  dias_maximos      INTEGER NOT NULL CHECK (dias_maximos BETWEEN 1 AND 365),
  fecha_limite      DATE NOT NULL,       -- hoy (en la zona del hogar) + dias_maximos
  consumido         BOOLEAN NOT NULL DEFAULT false,
  aviso_enviado_en  TIMESTAMPTZ
);
CREATE INDEX tuppers_listado_idx ON tuppers (hogar_id, ubicacion, fecha_limite)
  WHERE NOT consumido;
-- Lo que busca el programador: tuppers vivos cuyo aviso no se ha enviado.
CREATE INDEX tuppers_avisos_idx ON tuppers (fecha_limite)
  WHERE NOT consumido AND aviso_enviado_en IS NULL;

-- Recetas guardadas. UNIQUE (id, hogar_id) parece redundante (id ya es
-- único), pero es lo que permite la FK compuesta del cuadrante.
-- 15 029 = 30 pasos × 500 caracteres + 29 saltos de línea (SEC-05).
CREATE TABLE recetas (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  hogar_id       BIGINT NOT NULL REFERENCES hogares(id) ON DELETE CASCADE,
  nombre         TEXT NOT NULL CHECK (char_length(btrim(nombre)) BETWEEN 1 AND 80),
  raciones       SMALLINT CHECK (raciones BETWEEN 1 AND 20),   -- opcional (D-49)
  instrucciones  TEXT NOT NULL CHECK (char_length(instrucciones) BETWEEN 1 AND 15029),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- 012 (D-63): tiempo y dificultad opcionales, de dónde viene y la estrella de la casa.
  minutos        SMALLINT CHECK (minutos BETWEEN 1 AND 600),
  dificultad     TEXT CHECK (dificultad IN ('facil', 'media', 'dificil')),
  origen         TEXT NOT NULL DEFAULT 'manual' CHECK (origen IN ('manual', 'ayudante')),
  favorita       BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (id, hogar_id)
);
CREATE INDEX recetas_hogar_idx ON recetas (hogar_id, created_at DESC);

-- Ingredientes. No necesitan hogar_id: pertenecen a una receta que ya lo tiene.
CREATE TABLE receta_ingredientes (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  receta_id  BIGINT NOT NULL REFERENCES recetas(id) ON DELETE CASCADE,
  nombre     TEXT NOT NULL CHECK (char_length(btrim(nombre)) BETWEEN 1 AND 80),
  cantidad   NUMERIC(9,3) NOT NULL CHECK (cantidad > 0 AND cantidad <= 100000),
  unidad     TEXT NOT NULL CHECK (unidad IN ('g', 'kg', 'ml', 'l', 'unidades'))
);
CREATE INDEX receta_ingredientes_receta_idx ON receta_ingredientes (receta_id);

-- Cuadrante por fechas (D-48, D-50): una fila por hogar + fecha + comida/cena.
-- Las semanas empiezan vacías: solo hay fila si alguien ha planificado algo.
-- Cada hueco lleva UNA de tres cosas: una receta, un plato escrito a mano
-- ("Lentejas con chorizo") o "fuera de casa", que puede llevar una NOTA en
-- texto_libre ("Comida aniversario"); y, si no es "fuera de casa", un grupo
-- de alimentos OPCIONAL (lista cerrada GRUPOS_ALIMENTOS de compartido/).
-- FK COMPUESTA (receta_id, hogar_id): la receta tiene que ser DEL MISMO HOGAR
-- (un CHECK no podría mirar la tabla recetas, R-15). Al borrar la receta,
-- SET NULL (receta_id) vacía solo receta_id y deja hogar_id intacto.
-- Si receta_id es NULL, la FK no se comprueba (MATCH SIMPLE, por defecto).
-- NO se exige "receta, texto o fuera de casa": haría FALLAR el borrado de
-- una receta asignada. Una fila sin ninguna de las tres es un hueco VACÍO
-- (aunque le quede el grupo): no se lista, no cuenta para el equilibrio
-- ni para el aviso. El margen de fechas (un año atrás y uno adelante) lo
-- valida la API: un CHECK con current_date no vale (no es inmutable). La
-- tarea de avisos borra las filas de hace más de un año.
CREATE TABLE cuadrante (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  hogar_id       BIGINT NOT NULL REFERENCES hogares(id) ON DELETE CASCADE,
  fecha          DATE NOT NULL,
  tipo_comida    TEXT NOT NULL CHECK (tipo_comida IN ('comida', 'cena')),
  receta_id      BIGINT,
  texto_libre    TEXT CHECK (texto_libre IS NULL OR char_length(btrim(texto_libre)) BETWEEN 1 AND 80),
  fuera_de_casa  BOOLEAN NOT NULL DEFAULT false,
  grupo          TEXT CHECK (grupo IS NULL OR grupo IN ('legumbres', 'pescado', 'huevos',
                   'carne_blanca', 'carne_roja', 'verduras', 'pasta_arroz', 'otro')),
  UNIQUE (hogar_id, fecha, tipo_comida),                 -- también sirve para leer una semana
  CHECK (receta_id IS NULL OR texto_libre IS NULL),      -- nunca las dos cosas a la vez
  CHECK (NOT fuera_de_casa OR (receta_id IS NULL AND grupo IS NULL)),   -- su texto es la nota
  FOREIGN KEY (receta_id, hogar_id) REFERENCES recetas (id, hogar_id)
    ON DELETE SET NULL (receta_id)
);

-- ===================== Avisos, IA y operaciones =====================

-- Una suscripción push por dispositivo y navegador. `endpoint` es la URL
-- del servicio de push (Apple, Google…), único en el mundo.
CREATE TABLE suscripciones_push (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id  BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  endpoint    TEXT NOT NULL UNIQUE
              CHECK (char_length(endpoint) <= 1000 AND endpoint LIKE 'https://%'),
  p256dh      TEXT NOT NULL CHECK (char_length(p256dh) <= 200),
  auth        TEXT NOT NULL CHECK (char_length(auth) <= 100),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX suscripciones_usuario_idx ON suscripciones_push (usuario_id);

-- Qué avisos del plan se han enviado ya. Insertar aquí con ON CONFLICT
-- DO NOTHING es la forma de "reclamar" el envío una sola vez. La tarea de
-- avisos borra las de más de 7 días.
CREATE TABLE avisos_plan_enviados (
  hogar_id    BIGINT NOT NULL REFERENCES hogares(id) ON DELETE CASCADE,
  fecha       DATE NOT NULL,          -- el día del plan ("mañana" en la zona del hogar)
  enviado_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (hogar_id, fecha)
);

-- Cuota diaria de IA por persona (D-05, D-15): `llamadas` es la del ticket y
-- `mensajes_chat` la del chat (D-51), cada una con su límite. La limpieza
-- diaria borra las filas de más de 30 días.
CREATE TABLE uso_ia (
  usuario_id     BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  fecha          DATE NOT NULL,          -- en la zona horaria del hogar
  llamadas       INTEGER NOT NULL CHECK (llamadas >= 0),
  mensajes_chat  INTEGER NOT NULL DEFAULT 0 CHECK (mensajes_chat >= 0),
  PRIMARY KEY (usuario_id, fecha)
);

-- Idempotencia (P-06): si el móvil repite "Guardar ticket" o "La he cocinado"
-- porque se cortó la red tras guardar, el servidor devuelve la respuesta
-- guardada en vez de aplicarlo dos veces.
CREATE TABLE operaciones (
  clave       UUID PRIMARY KEY,       -- crypto.randomUUID() en el navegador
  usuario_id  BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  respuesta   JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===================== Chat ayudante (D-48, D-51) =====================
-- (La tabla `sugerencias` de D-31 nunca llegó a crearse: las propuestas de
-- la IA son tarjetas del chat.)

-- UNA conversación activa por persona (UNIQUE usuario_id). Es privada: otra
-- persona del hogar no la ve. Guarda el hogar en que se empezó: si la persona
-- cambia de casa, la conversación vieja se borra al abrir el chat (habla de
-- otro inventario). `preguntas` cuenta los mensajes de la persona y el CHECK
-- pone el techo (MAX_PREGUNTAS_CONVERSACION = 40). La limpieza diaria borra
-- las conversaciones cuyo último mensaje tiene más de 30 días; "Nueva
-- conversación" la borra a mano.
CREATE TABLE conversaciones (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id      BIGINT NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE,
  hogar_id        BIGINT NOT NULL REFERENCES hogares(id) ON DELETE CASCADE,
  preguntas       SMALLINT NOT NULL DEFAULT 0 CHECK (preguntas BETWEEN 0 AND 40),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizada_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Los mensajes TAL CUAL los manda y los devuelve la API de Claude: los
-- bloques de contenido (texto, razonamiento, tool_use, tool_result) en JSONB.
-- Solo se AÑADEN, nunca se editan: el razonamiento de Sonnet 5.5 solo vale
-- si el historial se reenvía idéntico (D-51). Un turno (tu pregunta, las
-- vueltas de herramientas y la respuesta) se guarda entero en una TX al
-- terminar; si falla a medias, no se guarda nada de él.
CREATE TABLE mensajes_chat (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversacion_id  BIGINT NOT NULL REFERENCES conversaciones(id) ON DELETE CASCADE,
  rol              TEXT NOT NULL CHECK (rol IN ('user', 'assistant')),
  contenido        JSONB NOT NULL CHECK (jsonb_typeof(contenido) = 'array'),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX mensajes_chat_conversacion_idx ON mensajes_chat (conversacion_id, id);

-- Qué se ha hecho con cada tarjeta (un bloque tool_use de proponer_receta o
-- proponer_huecos). Sin fila = pendiente. Insertarla con ON CONFLICT DO
-- NOTHING es la forma de "reclamar" la tarjeta: no se guarda dos veces.
CREATE TABLE tarjetas_chat (
  conversacion_id  BIGINT NOT NULL REFERENCES conversaciones(id) ON DELETE CASCADE,
  tool_use_id      TEXT NOT NULL CHECK (char_length(tool_use_id) BETWEEN 1 AND 100),
  estado           TEXT NOT NULL CHECK (estado IN ('guardada', 'descartada')),
  resultado        JSONB,             -- { recetaId } o { guardados, saltados }
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (conversacion_id, tool_use_id)
);

-- Control de migraciones (§4.3).
CREATE TABLE schema_migrations (
  version     INTEGER PRIMARY KEY,
  nombre      TEXT NOT NULL,
  aplicada_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

**Nota sobre `ajustes`.** En Expo era una tabla clave/valor (`hora_aviso_plan = '21:00'` como texto) y la hora se validaba con `validarHora()`. Ahora la hora es una **columna tipada** de `hogares` (`TIME`, con valor por defecto y CHECK) porque:
- el aviso es del plan, que es del hogar;
- la base de datos no admite una hora mal escrita;
- el programador puede hacer cálculos con ella en SQL.

`validarHora()` y `formatearHora()` se siguen usando en la API y en el formulario.

**Consultas clave que justifican los índices:**

| Consulta | Índice |
|---|---|
| Listar una ubicación: `WHERE hogar_id = $1 AND ubicacion = $2 AND NOT agotado ORDER BY fecha_caducidad NULLS LAST, nombre` | `productos_listado_idx` |
| Tuppers de una ubicación, por fecha límite | `tuppers_listado_idx` |
| Programador: tuppers con el aviso pendiente | `tuppers_avisos_idx` |
| Recetas del hogar, más recientes primero | `recetas_hogar_idx` |
| Ingredientes de una receta (JOIN) | `receta_ingredientes_receta_idx` |
| A quién avisar: miembros del hogar → sus suscripciones | `miembros_hogar_idx`, `suscripciones_usuario_idx` |

### 4.2 Qué vive en el servidor y qué en el dispositivo

| Dato | Dónde | Por qué |
|---|---|---|
| Todas las tablas de §4.1 | **PostgreSQL (servidor)** | D-02: fuente de verdad única, transacciones y avisos |
| Archivos de la app (HTML, CSS, JS, iconos) | Cache Storage del Service Worker | Abrir la app sin red (D-09) |
| Última respuesta de cada `GET /api/...` | Cache Storage (`api-v1`) | Consultar sin red. **Se borra al cerrar sesión** (privacidad en dispositivos compartidos) |
| Sesión | Cookie `HttpOnly` | JavaScript no puede leerla (protege de XSS) |
| Conversación del chat y sus tarjetas | **PostgreSQL**, tablas `conversaciones`, `mensajes_chat` y `tarjetas_chat` (D-51) | Cada mensaje gasta cuota de IA: no se pierde al recargar ni al cambiar de dispositivo. Es **de cada persona**, no del hogar, y se borra a los 30 días. Expo perdía las sugerencias al cerrar la app |
| API key de Claude, claves VAPID, conexión a la base de datos | **Solo variables de entorno del servidor** | SEC-02 y sección 9.10 |

Nada sensible va a `localStorage`.

### 4.3 Estrategia de migraciones

- **Archivos versionados:** `server/migraciones/NNN_descripcion.sql` (001, 002…). **Una migración aplicada no se edita nunca**: cualquier cambio es un archivo nuevo. **Desde D-65 (fase 18)** también puede ser `NNN_descripcion.js` cuando necesita la lógica de `compartido/` (la primera, `013_categorias.js`): exporta `migrar(cliente)` y `migrar.js` la ejecuta en la misma transacción y con el mismo registro en `schema_migrations` que una `.sql`. Es el equivalente a los bloques `if (currentVersion === N)` de `lib/database.ts`.
- **Script `server/bd/migrar.js`:**
  1. Abre una conexión y toma un **bloqueo consultivo**, `SELECT pg_advisory_lock(<número fijo>)`, para que dos arranques a la vez no migren en paralelo.
  2. Lee `schema_migrations`.
  3. Por cada archivo pendiente, en orden: `BEGIN` → ejecutar el SQL → `INSERT INTO schema_migrations` → `COMMIT`. En PostgreSQL **los cambios de esquema también son transaccionales**: si falla a medias, `ROLLBACK` y el esquema queda como estaba.
  4. Libera el bloqueo.
- **Cuándo se ejecuta:** al arrancar el servidor, **antes** de aceptar peticiones. También a mano con `npm run migrar`.
- **Crecer sin borrar datos:** solo se añade: `CREATE TABLE`, `ADD COLUMN` con `DEFAULT`, índices nuevos. Si algún día hay que quitar algo, se hace en dos pasos (dejar de usarlo y borrarlo en otra versión).
- **Reparto por fases** (cada fase añade solo lo que necesita, así practicas migraciones reales):

| Migración | Fase | Contenido |
|---|---|---|
| `001_hogares_productos.sql` | 1 | `hogares` (id, nombre, created_at) y `productos`. **Sin datos**: el hogar de desarrollo lo crea `npm run semilla` (D-39) |
| `002_cuentas.sql` | 2 | `usuarios`, `miembros`, `invitaciones`, `sesiones` |
| `003_tuppers_push.sql` | 4 | `tuppers`, `suscripciones_push`, `ALTER TABLE hogares ADD COLUMN zona_horaria …` |
| `004_ia.sql` | 5 | `uso_ia`, `operaciones`, `ALTER TABLE usuarios ADD COLUMN aviso_ia_aceptado_en …` |
| `005_recetas.sql` | 6 | `recetas`, `receta_ingredientes` (sin `sugerencias`, D-48) |
| `006_cuadrante.sql` | 7 | `cuadrante`, `avisos_plan_enviados`, `ALTER TABLE hogares ADD COLUMN hora_aviso_plan …` |
| `007_chat.sql` | 8 | `conversaciones`, `mensajes_chat`, `tarjetas_chat`, `ALTER TABLE usuarios ADD COLUMN aviso_chat_aceptado_en …`, `ALTER TABLE uso_ia ADD COLUMN mensajes_chat …` |
| `008_perfil.sql` | 9 | `ALTER TABLE usuarios ADD COLUMN avatar_semilla …` (con `DEFAULT`: cada usuario que ya existe recibe su propia semilla al azar) |
| `009_correo.sql` | 10 | `enlaces_correo` (D-53) |
| `010_lista.sql` | 12 | `lista_compra`, `ALTER TABLE productos ADD COLUMN cantidad_inicial …` (D-54) |
| `011_lista_clave.sql` | 12 | Recalcula `lista_compra.nombre_normalizado` con `claveNombre()` (D-54) |
| `012_recetas_datos.sql` | 16 | `ALTER TABLE recetas ADD COLUMN minutos, dificultad, origen, favorita` y `origen = 'ayudante'` en las que `tarjetas_chat` guardó (D-63) |
| `013_categorias.js` | 18 | `ALTER TABLE productos` y `lista_compra` `ADD COLUMN categoria`, rellenada con `categoriaPorNombre()` y luego `NOT NULL DEFAULT 'otros'` (D-65; primera migración en JS) |
| `014_calendario.sql` | 20 | `CREATE TABLE calendarios_hogar` (una fila por casa: `direccion_cifrada` "v1.<iv>.<etiqueta>.<cifrado>", `sincronizado_en`, `intentado_en`, `error`); en `hogares`, `comida_desde/hasta` y `cena_desde/hasta` (13–16 y 20–23, desde < hasta); en `cuadrante`, `evento_uid` ("<UID>\|<fecha>", NULL si no es importado; si lo hay, `fuera_de_casa`) (D-67) |

---

## 5. Diseño de la API REST

### 5.1 Convenciones

- **Base:** `/api`. Entrada y salida en JSON (`Content-Type: application/json`). Los nombres de los campos JSON van en **camelCase** (`fechaCaducidad`); el servicio los traduce a las columnas *snake_case*.
- **Autenticación:** cookie `sesion`. Todas las rutas la exigen salvo `/api/auth/registro`, `/api/auth/login`, `/api/salud` y `/api/tareas/avisos` (que usa su propio secreto).
- **Autorización:** el `hogar_id` sale **siempre de la sesión**. Si se pide un id de otro hogar, se responde **404** (no 403) para no revelar que existe.
- **Formato de error** (los mensajes son los textos en español de la app Expo):

```json
{ "error": { "codigo": "VALIDACION", "mensaje": "Revisa los campos marcados.",
             "campos": { "cantidad": "Debe ser un número mayor que 0." },
             "reintentable": false } }
```

- **Códigos HTTP:**

| Código | Cuándo |
|---|---|
| 200 / 201 / 204 | Correcto / creado / sin contenido |
| 400 `VALIDACION` | Algún campo no es válido |
| 401 `SIN_SESION` | Falta la sesión o ha caducado |
| 403 `PROHIBIDO` | Origen no permitido o falta aceptar el aviso de IA |
| 404 `NO_EXISTE` | No existe o es de otro hogar |
| 409 `CONFLICTO` | El email ya existe, el inventario ha cambiado, la invitación o la tarjeta del chat ya se usó, o la conversación está llena |
| 413 `DEMASIADO_GRANDE` | Cuerpo o archivo demasiado grande |
| 415 `TIPO_NO_ADMITIDO` | No es JSON, o el archivo no es imagen ni PDF |
| 429 `DEMASIADAS_PETICIONES` / `CUOTA_IA` | Límite de peticiones o de IA |
| 500 `INTERNO` | Error inesperado; nunca se envía la traza |
| 502 `ERROR_IA` / 504 `IA_TARDA` | Fallo o tiempo agotado de Claude, con `reintentable` como en `ErrorClaude` |

- **Validación:** todas las rutas validan el cuerpo, los parámetros y la query **en el servidor**, con validadores propios (sin librerías) que devuelven errores por campo:
  - tipos y valores permitidos (`UNIDADES`, `UBICACIONES`, `TIPOS_COMIDA`, `GRUPOS_ALIMENTOS`);
  - textos con `trim()` y de 1 a 80 caracteres;
  - números finitos y dentro de rango;
  - ids enteros positivos;
  - fechas `AAAA-MM-DD` que existan, comprobadas con la misma idea que `textoAIso()`.
- **Tamaño del cuerpo:** 100 KB por defecto. unos 27 MB **solo** en `POST /api/ia/ticket`, porque un PDF de 20 MB (D-47) ocupa unos 27 MB en base64. El límite se calcula a partir de `MAX_BYTES_PDF_TICKET` (`rutas/ia.js`) y el parser de 100 KB se salta esa ruta (`app.js`), así que el cuerpo grande solo se lee con sesión y con el aviso aceptado.

### 5.2 Endpoints

Leyenda: **TX** = transacción (o todo, o nada). 🔑 = exige sesión.

#### Salud y tareas

| Método y ruta | Cuerpo | Respuesta | Errores | Notas |
|---|---|---|---|---|
| `GET /api/salud` | — | 200 `{ ok: true }` | — | No toca la base de datos (para el *health check* de Render) |
| `POST /api/tareas/avisos` | — | 200 `{ revisado: bool, enviados: n }` | 401 si el secreto no coincide | Cabecera `Authorization: Bearer <CRON_SECRETO>`, comparada con `crypto.timingSafeEqual`. Si no ha llegado la hora del próximo aviso **ni la de la limpieza diaria** (D-51), responde sin tocar la base de datos (§7.3) |

#### Cuentas y sesión

| Método y ruta | Cuerpo | Respuesta | Errores | Validación / TX |
|---|---|---|---|---|
| `POST /api/auth/registro` | `{ email, nombre, contrasena, acepta: true }` | 201 `{ email }`, **sin cookie** (D-85) | 400, 409 (email de una cuenta confirmada), 429, 502 `CORREO_NO_ENVIADO` | Email en minúsculas, ≤ 254, con formato básico; nombre de 1 a 80; contraseña de 10 a 128; `acepta` exactamente `true` (P-02, D-84). **TX:** `usuarios` + `hogares` ("Casa de {nombre}") + `miembros` (propietario); luego el correo con el enlace `confirmar` (24 h). Si ya hay una cuenta con ese email **sin confirmar**, no cambia nada y solo reenvía el enlace (201 igual). Límite: 5 / hora por IP y, compartido con `reenviar-confirmacion`, 3 / hora por email (§9.13) |
| `POST /api/auth/reenviar-confirmacion` | `{ email }` | 202 `{ enviado: true }` (siempre) | 400, 429, 502 | D-85. Si hay una cuenta sin confirmar con ese email, nuevo enlace `confirmar` (el anterior deja de valer). Límite: 5 / hora por IP y 3 / hora por email |
| `POST /api/auth/login` | `{ email, contrasena }` | 200 `{ usuario, hogar }` + cookie | 400, **401 genérico** ("Email o contraseña incorrectos"), **403 `EMAIL_SIN_CONFIRMAR`** (solo con la contraseña buena, D-85), 429 | Se calcula el hash aunque el email no exista, para no revelar qué emails existen por el tiempo de respuesta. Límite: 10 intentos / 15 min por IP y 5 por email |
| `POST /api/auth/olvide` | `{ email }` | 202 `{ enviado: true }` | 400 (email sin formato), **404 `EMAIL_NO_REGISTRADO`** (con el campo `email`), 429, 502 `CORREO_NO_ENVIADO` | Fase 10 (D-53). Si la cuenta existe: borra sus enlaces `recuperar` pendientes, crea uno (30 min) y envía el correo. **Si no existe, lo dice** (decisión del autor, 2026-11-18). Límite: 5 / hora por IP y 3 / hora por email |
| `POST /api/auth/restablecer` | `{ token, contrasena }` | 200 `{ email }` + cookie borrada | 400 `ENLACE_NO_VALIDO` (no existe, caducado o ya usado: el mismo mensaje), 400 VALIDACION, 429 | Fase 10. Contraseña de 10 a 128 (P-02). **TX** con `FOR UPDATE` sobre el enlace: hash nuevo, `usada_en` y **se borran todas las sesiones**. **No abre sesión:** hay que volver a entrar (decisión del autor); el email es para ponerlo en Entrar. Límite: 10 / 15 min por IP |
| `POST /api/auth/confirmar-email` | `{ token }` | 200 `{ email, alta }` (`alta: true` si era el enlace de crear la cuenta, D-85: la confirma, sin abrir sesión) | 400 `ENLACE_NO_VALIDO`, 409 `EMAIL_EN_USO`, 429 | Fase 10. No hace falta sesión (el enlace puede abrirse en otro dispositivo). **TX:** cambia el email y marca el enlace como usado; si entretanto otra cuenta ha cogido ese email, 409. Límite: 10 / 15 min por IP |
| `POST /api/auth/logout` 🔑 | — | 204 + cookie borrada | — | Borra la fila de `sesiones` |
| `GET /api/yo` 🔑 | — | 200 `{ usuario, hogar, miembros, cuotaIa: { usadas, limite }, cuotaChat: { usadas, limite }, avisoIaAceptado }` | 401 | `usuario` y cada miembro llevan `avatarSemilla` (fase 9, D-52) |
| `PATCH /api/yo` 🔑 | `{ nombre }` | 200 `{ usuario }` | 400 | Fase 9 (D-52). Nombre de 1 a 80, como en el registro. El email no se cambia aquí: `POST /api/yo/email` (fase 10, D-53) |
| `POST /api/yo/avatar` 🔑 | — | 200 `{ usuario }` | — | Fase 9. "Otro avatar": `UPDATE … SET avatar_semilla = DEFAULT` (el mismo `gen_random_uuid()` de la columna: la regla, en un solo sitio) |
| `PUT /api/yo/contrasena` 🔑 | `{ actual, nueva }` | 204 | 400, 401 `CONTRASENA_INCORRECTA`, 429 | Fase 9. `nueva` de 10 a 128 (P-02) y distinta de la actual. **TX:** hash nuevo y **se borran las demás sesiones** (la de este dispositivo sigue). Límite: 5 intentos / 15 min por persona |
| `DELETE /api/yo/sesiones` 🔑 | — | 200 `{ cerradas: n }` | — | Fase 9. "Cerrar las demás sesiones": borra las filas de `sesiones` de la persona menos la de su cookie (`n` no cuenta las que ya habían caducado) |
| `POST /api/yo/email` 🔑 | `{ emailNuevo, contrasena }` | 202 | 400, 401 `CONTRASENA_INCORRECTA`, 409 `EMAIL_EN_USO`, 429 | Fase 10 (D-53). Pide la contraseña; el email nuevo, con formato, distinto del actual y libre. Crea un enlace `email` (24 h; borra los pendientes) y envía **dos correos**: el enlace al email nuevo y un aviso al actual ("Si no has sido tú, cambia tu contraseña"). El email no cambia hasta confirmar. Límite: 5 / hora por persona |
| `DELETE /api/yo` 🔑 | `{ contrasena }` | 204 | 400, 401 | **TX:** si la persona era la única del hogar, se borra el hogar (`CASCADE` borra sus datos); si había más y era propietaria, se pasa la propiedad al miembro más antiguo. Después se borra el usuario |

#### Hogar

| Método y ruta | Cuerpo | Respuesta | Errores | Validación / TX |
|---|---|---|---|---|
| `PATCH /api/hogar` 🔑 | `{ nombre?, horaAvisoPlan?, zonaHoraria? }` | 200 `{ hogar }` | 400 | `validarHora()`; zona dentro de `Intl.supportedValuesOf('timeZone')`. Recalcula la agenda si cambia la zona o la hora. `horaAvisoPlan` (HH:MM, `validarHora()`) desde la fase 7. **Fase 20 (D-67):** `comidaDesde`, `comidaHasta`, `cenaDesde`, `cenaHasta` (las cuatro o ninguna, `validarFranjas()`: HH:MM y "desde" antes que "hasta"); `hogar.franjas` = `{ comida: [desde, hasta], cena: [desde, hasta] }` (también en `GET /api/yo`). Si cambian las horas o la zona, la próxima sincronización no espera los 30 minutos |
| `GET /api/hogar/calendario` 🔑 | — | 200 `{ calendario: { conectado, sincronizadoEn, error } }` | — | **Nunca** la dirección (D-67). `error`: el motivo de la última vez (`SIN_RESPUESTA`, `NO_ENCONTRADO`, `NO_ES_CALENDARIO`, `DEMASIADO_GRANDE`, `CLAVE`) o null |
| `PUT /api/hogar/calendario` 🔑 | `{ direccion }` | 200 `{ calendario, citas, cambios: { nuevas, cambiadas, quitadas } }` | 400 `VALIDACION` (no es de Google: ni se pide), 400 `CALENDARIO_NO_VALE` con `campos.direccion` (Google no responde, no lo encuentra, no es un calendario o pasa de 2 MB), 429 (10 por hora y casa) | Lo lee una vez (`pedirCalendario()`: solo `calendar.google.com`, sin redirecciones, 10 s y 2 MB) y, si va bien, guarda la dirección **cifrada** y pone las citas en el cuadrante (TX). Si falla, no cambia nada (ni el calendario que hubiera). En desarrollo, `CALENDARIO_PRUEBAS_ORIGEN` (solo `http://127.0.0.1:<puerto>`) deja probar con un `.ics` del equipo |
| `DELETE /api/hogar/calendario` 🔑 | — | 204 | — | **TX:** borra la dirección y los huecos importados de hoy en adelante que nadie tocó |
| `POST /api/hogar/calendario/sincronizar` 🔑 | `{ forzar? }` (solo `true` fuerza) | 200 `{ sincronizado, cambios, calendario }` | 429 (solo con `forzar`: 20 por hora y casa) | Sin `forzar` (al abrir Semana), el turno se reserva con un `UPDATE … WHERE intentado_en < now() - 30 min RETURNING`: si no toca, no pide nada. Si Google falla, 200 con `sincronizado: false` y el motivo en `calendario.error` (Semana no se rompe). Aplica en TX: lo importado que ya no está se quita, lo que cambió se mueve, lo nuevo entra con `ON CONFLICT DO NOTHING` (nunca pisa) |
| `POST /api/hogar/invitaciones` 🔑 | — | 201 `{ codigo, caducaEn }` | 429 | Código aleatorio de 8 caracteres legibles; se guarda su SHA-256; caduca a las 48 h |
| `POST /api/hogar/unirse` 🔑 | `{ codigo, confirmarBorrado? }` | 200 `{ hogar }` | 400, 404 (código no válido o caducado), 409 (ya usado), 409 `CONFIRMAR_BORRADO` | **TX** con `SELECT … FOR UPDATE` sobre la invitación. Marca `usada_en`. Si tu hogar actual se quedaría vacío y tiene datos, exige `confirmarBorrado: true` (P-01) |
| `POST /api/hogar/salir` 🔑 | — | 200 `{ hogar }` | 409 si eres la única persona | **TX:** quita al miembro y le crea un hogar nuevo vacío |

#### Inventario

| Método y ruta | Cuerpo | Respuesta | Errores | Validación / TX |
|---|---|---|---|---|
| `GET /api/productos?ubicacion=nevera` 🔑 | — | 200 `{ productos: [...] }` | 400 | Ubicación de la lista. Mismo orden que `listarProductos()` |
| `GET /api/productos/nombres?q=lec` 🔑 | — | 200 `{ nombres: [{ nombre, unidad, ubicacion, categoria }] }` (≤ 8; `categoria` desde D-65: la de la última vez) | 400 | Autocompletado del nombre (D-42). `q` de 2 a 80 caracteres; nombres del hogar (también agotados) que **contienen** el texto (`ILIKE`, con `%` y `_` escapados), con la unidad y la ubicación de la última vez, los más recientes primero. Va **antes** que `/:id` |
| `GET /api/productos/:id` 🔑 | — | 200 `{ producto }` | 404 | id entero positivo |
| `POST /api/productos` 🔑 | `{ nombre, cantidad, unidad, ubicacion, fechaCaducidad, categoria? }` | 201 `{ producto }` (con `categoria`) | 400 | Como `FormularioProducto`: nombre de 1 a 80, cantidad > 0 y ≤ 100 000, fecha válida o `null`; `categoria` una de `CATEGORIAS_PRODUCTO` o, si no llega, `categoriaPorNombre()` (D-65) |
| `POST /api/productos/lote` 🔑 | `{ clave, productos: [ ... ≤ 100 ] }` | 201 `{ creados: n }` | 400, 409 | **TX** (guardar ticket); idempotente por `clave` (P-06); cada producto con su `categoria?` como en el alta |
| `PUT /api/productos/:id` 🔑 | los 5 campos y `categoria?` | 200 `{ producto }` | 400, 404 | Sin `categoria`, la del nombre (D-65) |
| `PATCH /api/productos/:id` 🔑 | `{ ubicacion }` | 200 `{ producto }` | 400, 404 | Mover |
| `DELETE /api/productos/:id` 🔑 | — | 204 | 404 | — |
| `GET /api/inventario` 🔑 | — | 200 `{ productos, tuppers }` (no agotados ni consumidos) | — | Para "qué me falta" y "La he cocinado" (`leerInventarioCompleto()`) |

#### Tuppers

| Método y ruta | Cuerpo | Respuesta | Errores | Validación / TX |
|---|---|---|---|---|
| `GET /api/tuppers?ubicacion=` 🔑 | — | 200 `{ tuppers }` | 400 | — |
| `GET /api/tuppers/:id` 🔑 | — | 200 `{ tupper }` | 404 | También devuelve los consumidos (la ficha muestra "✓ Consumido") |
| `POST /api/tuppers` 🔑 | `{ nombre, ubicacion, diasMaximos }` | 201 `{ tupper, avisoActivo }` | 400 | Días enteros de 1 a 365. `fecha_limite` = hoy **en la zona del hogar** + días. `avisoActivo` = algún miembro tiene una suscripción push (para el mensaje "Tupper guardado sin aviso"). Recalcula la agenda |
| `POST /api/tuppers/:id/consumir` 🔑 | — | 200 `{ tupper }` | 404 | **Idempotente**: si ya estaba consumido, devuelve 200 igual. Recalcula la agenda |

#### Lista de la compra (fase 12, D-54) — 🔑, la del hogar

| Método y ruta | Cuerpo | Respuesta | Errores | Validación |
|---|---|---|---|---|
| `GET /api/lista` 🔑 | — | 200 `{ lineas: [{ id, nombre, cantidad, unidad, origen, categoria, creadaEn, compradaEn }] }` | — | Sin tachar primero (las últimas apuntadas arriba) y después las tachadas (las últimas tachadas arriba) |
| `POST /api/lista` 🔑 | `{ nombre, cantidad?, unidad? }` | 201 `{ linea, yaEstaba: false }` o 200 `{ linea, yaEstaba: true }` | 400, 409 `LISTA_LLENA` | `validarLineaLista()`: cantidad y unidad, las dos o ninguna. La `categoria` la pone el servidor (D-65): la del último producto de la casa con ese nombre o `categoriaPorNombre()`; las que se apuntan solas, la del producto. Si ya está sin tachar (misma clave de nombre, D-54), devuelve la que había. Como mucho `MAX_LINEAS_LISTA` (200) sin tachar |
| `PATCH /api/lista/:id` 🔑 | `{ comprada: boolean }` | 200 `{ linea }` | 400, 404 | Tachar conserva la hora si ya lo estaba. Al destachar, si ya hay otra igual sin tachar, se borra esta y se devuelve la otra (el `id` cambia) |
| `DELETE /api/lista/comprados` 🔑 | — | 200 `{ borradas }` | — | "Borrar comprados" |
| `DELETE /api/lista/:id` 🔑 | — | 204 | 404 | — |

#### IA (Claude): el ticket — 🔑, cuota diaria (D-15) y una sola petición a la vez por persona

| Método y ruta | Cuerpo | Respuesta | Errores | Validación |
|---|---|---|---|---|
| `POST /api/ia/aviso-aceptado` 🔑 | — | 204 | — | SEC-04: guarda `aviso_ia_aceptado_en` |
| `POST /api/ia/ticket` 🔑 | `{ archivo: { base64, mimeType } }` | 200 `{ productos: ProductoTicket[] }` | 403 `AVISO_IA_PENDIENTE`, 413, 415, 422 `NO_ES_TICKET` / `SIN_ALIMENTOS` / `DEMASIADOS_PRODUCTOS`, 429 `CUOTA_IA`, 502, 503 `IA_NO_CONFIGURADA`, 504 | Sin `ANTHROPIC_API_KEY` (solo puede faltar en desarrollo) da 503 tras validar el archivo y sin gastar cuota. Tipo permitido **y firma del archivo** (los primeros bytes de PDF, JPEG, PNG, GIF o WebP); imagen ≤ 5 MB, PDF ≤ 20 MB (D-47). Prompt y esquema **tal cual**. `validarRespuestaTicket()` portado. El archivo **no se guarda ni se registra** |

**Cuota atómica en una sola sentencia:**

```sql
INSERT INTO uso_ia (usuario_id, fecha, llamadas) VALUES ($1, $2, 1)
ON CONFLICT (usuario_id, fecha) DO UPDATE SET llamadas = uso_ia.llamadas + 1
WHERE uso_ia.llamadas < $3          -- $3 = CUOTA_IA_DIARIA (10)
RETURNING llamadas;                 -- 0 filas = cuota agotada → 429
```

La llamada se cuenta **antes** de llamar a Claude. Si Claude falla con un error reintentable (red, 5xx, 529, tiempo agotado, respuesta cortada o con formato inesperado), la llamada se devuelve (`llamadas - 1`) para no penalizar a quien la hizo (D-47).

#### Recetas y "La he cocinado"

| Método y ruta | Cuerpo | Respuesta | Errores | Validación / TX |
|---|---|---|---|---|
| `GET /api/recetas` 🔑 | — | 200 `{ recetas: [{ id, nombre, raciones, minutos, dificultad, origen, favorita, createdAt, ingredientes }] }` | — | Las más nuevas primero. Con los ingredientes (sin los pasos) en una consulta con `json_agg`, para "Puedo hacerla ya" (D-63) |
| `GET /api/recetas/:id` 🔑 | — | 200 `{ receta: { id, nombre, raciones, minutos, dificultad, origen, favorita, pasos, ingredientes } }` | 404 | — |
| `POST /api/recetas` 🔑 | `{ nombre, raciones?, minutos?, dificultad?, pasos, ingredientes }` | 201 `{ id }` | 400 | `validarReceta()`. **TX:** receta + ingredientes. `origen = 'manual'`; `origen` y `favorita` del cuerpo se ignoran (D-63) |
| `PUT /api/recetas/:id` 🔑 | `{ nombre, raciones?, minutos?, dificultad?, pasos, ingredientes }` | 204 | 400, 404 | `validarReceta()`. **TX:** actualiza la receta, borra sus ingredientes y mete los nuevos en el orden del formulario (D-49). No toca `origen` ni `favorita` |
| `PATCH /api/recetas/:id/favorita` 🔑 | `{ favorita: true \| false }` | 204 | 400, 404 | La estrella de la casa (D-63). Solo un booleano de verdad |
| `DELETE /api/recetas/:id` 🔑 | — | 204 | 404 | `CASCADE` borra los ingredientes y `SET NULL (receta_id)` vacía los huecos del plan. Recalcula la agenda |
| `POST /api/cocinar` 🔑 | `{ clave, descuentos: [{ productoId, cantidad }], tuppersConsumidos: [id] }` | 200 `{ agotados: [nombre] }` | 400, 404, **409 `INVENTARIO_CAMBIADO`** | **TX**, ver abajo. Idempotente por `clave` |

**Transacción de `POST /api/cocinar`:**

```sql
BEGIN;
-- 0. Reserva la clave LO PRIMERO (conClave() de servicios/operaciones.js).
--    Si otra petición con la misma clave está a medias, esta espera a que
--    termine; 0 filas = ya hecha → devuelve la respuesta guardada sin aplicar nada.
INSERT INTO operaciones (clave, usuario_id, respuesta) VALUES ($1, $2, '{}')
ON CONFLICT (clave) DO NOTHING RETURNING clave;
-- (Antes, en JS: los descuentos del MISMO producto se suman en uno, porque
--  dos ingredientes pueden salir del mismo producto; si no, el segundo
--  UPDATE pisaría al primero. Fase 6, 2026-11-14.)
-- 1. Bloquea las filas que se van a tocar. ORDER BY id siempre en el mismo
--    orden: dos transacciones simultáneas nunca se esperan en círculo (deadlock).
SELECT id, nombre, cantidad FROM productos
 WHERE hogar_id = $1 AND id = ANY($2::bigint[]) AND NOT agotado
 ORDER BY id FOR UPDATE;
-- 2. En JS: ¿están todos? ¿cantidad ≤ disponible? Si no → ROLLBACK + 409
--    (el ROLLBACK libera también la clave y se puede reintentar).
-- 3. Por cada descuento (restante = redondear(cantidad - descuento)):
UPDATE productos SET cantidad = $1, agotado = ($1 = 0) WHERE id = $2;
-- 4. Tuppers del hogar:
UPDATE tuppers SET consumido = true WHERE hogar_id = $1 AND id = ANY($2::bigint[]);
-- 5. Respuesta guardada para la idempotencia:
UPDATE operaciones SET respuesta = $2 WHERE clave = $1;
COMMIT;
```

Si la clave se reservara al final (con un `INSERT` en el paso 5), dos peticiones simultáneas con la misma clave pasarían las dos por los pasos 1 a 4 y la segunda acabaría en un 500. `POST /api/productos/lote` usa la misma `conClave()` (fase 5, paso 5); una clave de otra persona da 409 `CLAVE_USADA`.

#### Cuadrante (por fechas, D-50)

`Hueco` = `{ fecha, tipo, receta: { id, nombre } | null, texto | null, fueraDeCasa, grupo | null }`. Solo se devuelven los huecos con algo (receta, texto o "fuera de casa"). Las fechas van en ISO (`2026-11-24`) y tienen que estar entre **un año atrás y un año adelante** de hoy en la zona del hogar (400 `FECHA_FUERA_DE_MARGEN`).

| Método y ruta | Cuerpo | Respuesta | Errores | Validación / TX |
|---|---|---|---|---|
| `GET /api/plan?desde=2026-11-23` 🔑 | — | 200 `{ desde, huecos: Hueco[] }` | 400 (`desde` no es lunes o fuera de margen) | Los 7 días de `desde` a `desde + 6`. Desde la fase 20, cada hueco lleva `delCalendario` (nunca su `evento_uid`) |
| `GET /api/plan/dias?desde=2026-12-03` 🔑 | — | 200 `{ desde, huecos: [Hueco & { receta: Receta completa \| null }] }` | 400 (`desde` no es una fecha o fuera de margen) | Fase 23 (D-70): los 7 días de `desde` a `desde + 6` (cualquier día, no solo lunes; sin `desde`, el hoy de la casa) con las recetas completas, para "Hoy comes" deslizante en Inicio. Va antes que `/:fecha` en el router |
| `GET /api/plan/:fecha` 🔑 | — | 200 `{ fecha, huecos: [Hueco & { receta: Receta completa \| null }] }` | 400 | Lo que abre el aviso (P-15): los platos con sus ingredientes |
| `PUT /api/plan/:fecha/:tipo` 🔑 | `{ recetaId, grupo? }`, `{ texto, grupo? }` o `{ fueraDeCasa: true, texto? }` (una de las tres; con "fuera de casa", `texto` es una nota opcional) | 200 `{ hueco }` | 400, 404 `NO_EXISTE` (receta de otro hogar o borrada) | `validarHueco()`; `INSERT … ON CONFLICT (hogar_id, fecha, tipo_comida) DO UPDATE` (sustituye el hueco entero y pone `evento_uid = NULL`: lo tocado deja de ser importado, D-67). Recalcula la agenda |
| `DELETE /api/plan/:fecha/:tipo` 🔑 | — | 204 | 400 | Recalcula la agenda. Si el hueco venía del calendario, **no borra la fila**: la deja vacía y sin `evento_uid`, para que la sincronización no vuelva a meter la cita (D-67) |

#### Chat ayudante (D-48, D-51) — 🔑, aviso del chat aceptado, cuota propia y una sola petición de IA a la vez por persona

La conversación es **de la persona** (no del hogar). Las herramientas leen siempre **el hogar de la sesión**. El navegador **nunca** recibe los bloques tal cual (ni el razonamiento): el servidor los convierte en una *vista*, `Mensaje` = `{ rol: 'tu' | 'ayudante', texto, tarjetas: Tarjeta[] }` y `Tarjeta` = `{ id, tipo: 'receta' | 'huecos', propuesta, estado: 'pendiente' | 'guardada' | 'descartada', resultado? }`. En las tarjetas de huecos, cada hueco lleva lo que tiene **ahora** el cuadrante (`sustituyeA`, o `fueraDeCasa: true` si ya no se puede tocar).

| Método y ruta | Cuerpo | Respuesta | Errores | Validación / TX |
|---|---|---|---|---|
| `POST /api/chat/aviso-aceptado` 🔑 | — | 204 | — | Guarda `aviso_chat_aceptado_en` |
| `GET /api/chat` 🔑 | — | 200 `{ avisoAceptado, mensajes: Mensaje[], preguntas, quedanHoy }` | — | Sin conversación → `mensajes: []`. Si la conversación es de **otro hogar** (la persona se cambió de casa), se borra antes de responder |
| `POST /api/chat/mensajes` 🔑 | `{ texto }` | 200, **`application/x-ndjson`** (una línea JSON por evento, ver abajo) | 400 (1 a `MAX_CARACTERES_MENSAJE` = 2000), 403 `AVISO_CHAT_PENDIENTE`, 409 `CONVERSACION_LLENA` (40 preguntas), 429 `CUOTA_IA` / `DEMASIADAS_PETICIONES`, 503 `IA_NO_CONFIGURADA` | Todo lo que puede fallar **antes** de llamar a Claude se responde con un error JSON normal. Cuota: se cuenta antes y se devuelve si Claude falla con un error reintentable (como D-47). El turno entero se guarda en una **TX** al terminar |
| `POST /api/chat/tarjetas/:id/guardar` 🔑 | receta: `{}` · huecos: `{ elegidos: [0, 2] }` (posiciones de la propuesta) | 200 `{ recetaId }` o `{ guardados: n, saltados: [{ fecha, tipo, motivo }] }` | 400, 404 (no es una tarjeta de tu conversación), 409 `TARJETA_USADA` | **TX:** reclama la tarjeta (`INSERT INTO tarjetas_chat … ON CONFLICT DO NOTHING RETURNING`), **lee la propuesta del historial guardado** (no del navegador), la valida otra vez y usa los servicios de siempre (`crearReceta()`, `guardarHueco()`). Un hueco que **ahora** es "fuera de casa" se salta. Recalcula la agenda si guarda huecos |
| `POST /api/chat/tarjetas/:id/descartar` 🔑 | — | 204 | 404, 409 `TARJETA_USADA` | Igual que guardar, con `estado = 'descartada'` |
| `DELETE /api/chat` 🔑 | — | 204 | — | "Nueva conversación": borra la conversación (`CASCADE` a sus mensajes y tarjetas). La cuota del día **no** se devuelve |

**Las líneas del streaming** (`POST /api/chat/mensajes`):

```
{"tipo":"texto","texto":"Tienes pollo que caduca "}        ← trozos de la respuesta, según llegan
{"tipo":"herramienta","texto":"Mirando tu inventario…"}   ← mientras se ejecuta una herramienta
{"tipo":"tarjeta","tarjeta":{ … }}                        ← una propuesta ya validada
{"tipo":"fin","quedanHoy":27,"preguntas":4}               ← el turno está guardado
{"tipo":"error","codigo":"IA_TARDA","mensaje":"…","reintentable":true}   ← en vez de "fin"
```

- Si la respuesta se corta (`error`), **no se guarda nada** de ese turno: la pregunta tampoco. Así el historial no queda a medias.
- Si el navegador se cierra a mitad, el servidor **termina** el turno y lo guarda (la cuota ya está contada); al volver se ve entero.
- Las cabeceras (200 y `application/x-ndjson`) salen con `res.flushHeaders()` **en cuanto la cuota está reservada**, antes de llamar a Claude: si esperaran al primer trozo, mientras el modelo piensa el navegador diría "Despertando el servidor…" (comprobado el 2026-11-17).
- El servidor manda las líneas con `res.write()` y el navegador las lee con `response.body.pipeThrough(new TextDecoderStream()).getReader()` (un trozo puede traer media línea: se guarda para el siguiente). Es una función nueva de `api.js` (`api.flujo()`), con los mismos errores en español que `api.post()`. En vez de un tiempo máximo total tiene uno de **silencio**: 90 s sin recibir nada. Si la conexión se corta después de empezar a llegar la respuesta, la pantalla recarga la conversación (el servidor puede haberla guardado) y te devuelve la pregunta al área de texto; con cualquier otro error, el turno no se ha guardado y quita los dos mensajes.

**El bucle con Claude** (`servicios/chat.js`, con `@anthropic-ai/sdk`; el ticket sigue con su `fetch`, D-47):
1. Reserva la cuota y, en memoria, el "una petición a la vez".
2. Lee el historial **tal cual** de `mensajes_chat` y le añade tu mensaje: un bloque con la **fecha de hoy** en la zona del hogar ("Hoy es martes, 17 de noviembre de 2026") y otro con tu texto. La fecha va aquí, y no en las instrucciones, para que estas no cambien nunca (D-51).
3. `client.messages.stream()` con el modelo `claude-sonnet-5-5`, `thinking: { type: 'adaptive' }`, esfuerzo `low`, `max_tokens` 16 000, las instrucciones y las 5 herramientas (siempre las mismas y en el mismo orden) con `cache_control`. Cada `text_delta` sale como una línea `texto`.
4. Al terminar (`finalMessage()`):
   - `stop_reason = 'refusal'` → línea de error "No puedo ayudarte con eso." (no reintentable) y **no se guarda el turno**: una respuesta rechazada puede quedar a medias y estropearía el historial;
   - `max_tokens` con un `tool_use` → error (la propuesta llegaría cortada);
   - `tool_use` → valida la entrada y ejecuta la herramienta. Si no es válida, devuelve el error como `tool_result` con `is_error: true` y el modelo lo corrige;
   - `end_turn` → fin.
5. Como mucho **5 vueltas** de herramientas por mensaje (`MAX_VUELTAS_HERRAMIENTAS`). En la sexta no se ejecuta nada: cada herramienta recibe un error "Responde ya con lo que tienes, sin usar más herramientas", y así el modelo cierra con texto y el historial queda completo. Si aun así pide otra, se para con "No he podido terminar. Prueba a pedirlo de otra forma." y no se guarda.
6. Guarda el turno en una TX y suma 1 a `preguntas`.

**Las herramientas** (todas con `strict: true` y `eager_input_streaming: true`; el servidor valida igualmente cada entrada):

| Herramienta | Entrada | Qué devuelve | Validación |
|---|---|---|---|
| `leer_inventario` | — | Productos (nombre, cantidad, unidad, ubicación, caducidad) y tuppers sin consumir (nombre, fecha límite), lo que caduca antes primero | — |
| `leer_recetas` | — | Las recetas guardadas con sus ingredientes y raciones (sin los pasos, para ahorrar); desde la fase 17 (D-64), también `minutos`, `dificultad` y `favorita` | — |
| `leer_semana` | `{ lunes? }` | Los huecos de esa semana (la de hoy si no se dice), el equilibrio (`equilibrioSemana()`) y los avisos de cada día (`avisosDia()`) | `lunes`: un lunes dentro del margen |
| `proponer_receta` | `{ nombre, raciones?, minutos?, dificultad?, ingredientes, pasos }` (`minutos` y `dificultad` desde la fase 17, D-64) | "Tarjeta enseñada" (no guarda nada) | `validarReceta()`, la de P-20 |
| `proponer_huecos` | `{ huecos: [{ fecha, tipo, recetaId? \| texto?, grupo? }] }` (1 a 14) | "Tarjeta enseñada" (no guarda nada) | `validarHueco()` en cada uno, fecha dentro del margen, receta del hogar, **ningún hueco "fuera de casa"** y sin repetir fecha + tipo |

#### Push

| Método y ruta | Cuerpo | Respuesta | Errores | Validación |
|---|---|---|---|---|
| `GET /api/push/clave-publica` 🔑 | — | 200 `{ clave }` | — | La clave **pública** VAPID; no es secreta |
| `POST /api/push/suscripciones` 🔑 | `{ endpoint, keys: { p256dh, auth } }` | 201 | 400 | `endpoint` en HTTPS y su host en una **lista de servicios permitidos** (sección 9.8, SSRF). *Upsert* por `endpoint` (si el dispositivo cambia de cuenta, pasa a la nueva) |
| `DELETE /api/push/suscripciones` 🔑 | `{ endpoint }` | 204 | — | Solo las del propio usuario |
| `POST /api/push/prueba` 🔑 | — | 200 `{ enviados }` | 429 (3 por hora) | Aviso de prueba a tus dispositivos, para comprobar el iPhone |

---

## 6. Estructura de carpetas y módulos

```
recetas-nevera-pwa/
├── .gitignore                 .env, .env.*, node_modules/ (desde el primer commit, SEC-10)
├── .env.ejemplo               Nombres de las variables SIN valores (sí va al repo)
├── package.json               "type": "module", scripts (start, dev, migrar, test, fotos), engines.node
├── herramientas/              Scripts que lanzo a mano, fuera de la app
│   └── fotos.js               Fotos de temporada → WebP 2:1 de 600 y 1200 px (sharp, fase 19, D-66)
├── README.md
├── docs/                      ARQUITECTURA.md, DISENO_UI.md, creditos-fotos.md
│
├── compartido/                Módulos ES PUROS (sin DOM, sin Node): los usan el navegador Y el servidor
│   ├── constantes.js          UNIDADES, UBICACIONES, TIPOS_COMIDA, GRUPOS_ALIMENTOS, límites SEC-05,
│   │                          NUMERO_RECETAS = 3, PERSONAS = 2, HORA_AVISO_TUPPER = 10,
│   │                          HORA_AVISO_PLAN_POR_DEFECTO = '21:00', y los del chat (D-51):
│   │                          CUOTA_CHAT_DIARIA = 30, MAX_CARACTERES_MENSAJE = 2000,
│   │                          MAX_PREGUNTAS_CONVERSACION = 40, DIAS_CONVERSACION = 30
│   ├── texto.js               normalizar()                                ← lib/texto.ts
│   ├── fechas.js              hoyIso, esFechaIso, isoATexto, sumarDias,
│   │                          diasHasta (sin textoAIso, D-32)             ← lib/fechas.ts
│   ├── horas.js               validarHora                                 ← lib/ajustes.ts
│   ├── ubicaciones.js         ETIQUETAS_UBICACION, ubicacionesPosibles    ← lib/ubicaciones.ts
│   ├── cocina.js              convertir, redondear, buscarProductos, buscarTupper,
│   │                          estadoIngrediente, cantidadPropuesta        ← lib/cocina.ts
│   ├── formato.js             formatearCantidad                           ← lib/inventario.ts
│   ├── plan.js                lunesDe, textoSemana, nombrePlato, textoAviso,
│   │                          ETIQUETAS_GRUPO, OBJETIVOS_AESAN, equilibrioSemana, avisosDia (D-50)
│   └── validacion.js          validarProducto… (API y formulario, D-40)   ← FormularioProducto
│
├── server/
│   ├── index.js               Arranque: config → migraciones → agenda → listen
│   ├── app.js                 Express: helmet + CSP, trust proxy, JSON, estáticos, rutas, errores
│   ├── config.js              Lee y COMPRUEBA las variables de entorno; si falta alguna, no arranca
│   ├── log.js                 logError(): nunca cuerpos, cabeceras, cookies ni archivos (SEC-09)
│   ├── cifrado.js             cifrar()/descifrar() con AES-256-GCM (node:crypto), para la dirección del calendario (D-67)
│   ├── bd/
│   │   ├── pool.js            new Pool({ connectionString, ssl }) de pg
│   │   ├── transaccion.js     conTransaccion(async (cliente) => …): BEGIN / COMMIT / ROLLBACK
│   │   └── migrar.js          §4.3
│   ├── migraciones/           001_…sql, 002_…sql …
│   ├── middlewares/
│   │   ├── idPeticion.js      req.id de 8 caracteres y cabecera X-Id-Peticion (SEC-09)
│   │   ├── sesion.js          Lee la cookie, busca la sesión y pone req.usuario y req.hogarId
│   │   ├── exigirSesion.js    401 si no hay sesión
│   │   ├── origen.js          En POST, PUT, PATCH y DELETE exige Origin == APP_ORIGEN (CSRF)
│   │   ├── limite.js          Límite de peticiones en memoria por IP o por clave
│   │   └── errores.js         Convierte los errores al formato §5.1; nunca envía trazas
│   ├── validacion/            Validación de lo que NO comparte el formulario (parámetros de URL, ids…). Los datos de productos, tuppers, etc. se validan con compartido/validacion.js (D-40)
│   ├── rutas/                 Solo HTTP: leen req, validan, llaman al servicio y responden
│   │   └── auth.js yo.js hogar.js productos.js tuppers.js recetas.js
│   │       cocinar.js plan.js ia.js chat.js push.js tareas.js
│   ├── servicios/             Lógica + SQL. No saben nada de HTTP
│   │   ├── contrasenas.js     scrypt + timingSafeEqual
│   │   ├── usuarios.js  sesiones.js  hogares.js  invitaciones.js
│   │   ├── recuperacion.js  (D-53: recuperar la contraseña y cambiar el email, con la BD)
│   │   ├── enlaces.js  mensajesCorreo.js  (token, URL y textos de los correos: sin BD, se prueban)
│   │   ├── correo.js          enviarCorreo(): Resend o, en desarrollo sin key, el buzón de la terminal
│   │   ├── resend.js          La petición a la API de Resend (sin config: se prueba con un fetch falso)
│   │   ├── inventario.js  tuppers.js  recetas.js  cocina.js  plan.js
│   │   ├── claude.js          ← lib/claude.ts (fetch + ErrorClaude), con la key del entorno
│   │   ├── ticket.js          ← lib/ticket.ts: prompt, esquema y validación TAL CUAL
│   │   ├── chat.js            Chat ayudante (D-51): instrucciones, bucle con @anthropic-ai/sdk,
│   │   │                      streaming, ver la conversación y guardar o descartar tarjetas
│   │   ├── conversaciones.js  Tablas del chat: leer, guardar el turno, reclamar tarjetas
│   │   ├── vistaChat.js       De los bloques guardados a lo que ve la persona (sin SQL)
│   │   ├── leerCalendario.js  citasEnFranjas(): del .ics a las citas de la comida y la cena, con ical.js (D-67, sin SQL ni red)
│   │   ├── pedirCalendario.js El .ics de Google con las defensas contra el SSRF: sin redirecciones, 10 s, 2 MB (D-67)
│   │   ├── calendarios.js     Conectar, quitar y sincronizar el calendario de la casa con el cuadrante (D-67)
│   │   ├── herramientasChat.js Las 5 herramientas: esquemas, validación y resúmenes (sin SQL)
│   │   ├── usarHerramienta.js Ejecuta una herramienta: lee la base de datos del hogar de la sesión
│   │   ├── cuotaIa.js  operaciones.js  limpieza.js (la limpieza diaria, D-51)
│   │   ├── push.js            web-push: enviar(suscripción, mensaje); 404/410 → borrar
│   │   ├── agenda.js          Próximo aviso en memoria (§7.3)
│   │   └── avisos.js          Reclamar y enviar avisos de tuppers y del plan
│   └── pruebas/               node --test (incluido en Node: sin paquetes, P-05)
│
└── web/                       Se sirve en / (express.static)
    ├── index.html             Un solo HTML; las pantallas las pinta el JS
    ├── manifest.webmanifest   name, short_name, start_url, display: standalone, iconos, colores
    ├── sw.js                  EN LA RAÍZ, para que su alcance sea toda la app
    ├── iconos/                PNG 192 y 512, apple-touch-icon 180
    ├── css/                   tokens.css (identidad Vigía, D-45), base.css, componentes.css
    ├── fuentes/               fraunces.woff2 (títulos, D-59) y OFL.txt (su licencia)
    │                          (/vendor/blobatar/ no es una carpeta: app.js sirve 3 archivos de
    │                          node_modules/blobatar/dist, D-52)
    └── js/
        ├── app.js             Arranque: registra el SW, comprueba la sesión, arranca el router
        ├── router.js          Rutas → pantallas; valida los parámetros (SEC-06)
        ├── api.js             fetch con errores en español, tiempo máximo y "Sin conexión";
        │                      api.flujo() lee las líneas NDJSON del chat (D-51)
        ├── conexion.js        Estado online/offline y aviso "Sin conexión"
        ├── avisos.js          Instalación, permiso, suscripción push (§7.1)
        ├── componentes/       Equivalentes a components/ui (se diseñan en la fase B)
        └── pantallas/         inventario, producto, tupper, ticket, recetas, receta,
                               cocinar, semana, plan-dia, asignar, ayudante, perfil
                               (y sus apartados, D-52), entrar, registro, privacidad,
                               recuperar, restablecer, confirmarEmail (D-53)
```

**Reglas de capas** (igual que en `COMPONENTES.md`: cada capa solo importa de las de abajo):
- **Servidor:** `rutas → servicios → bd`. Las rutas no escriben SQL; los servicios no conocen `req` ni `res`.
- **Navegador:** `pantallas → componentes → css/tokens`. Las pantallas piden datos solo a través de `api.js`.
- **`compartido/`** no importa nada de fuera de `compartido/`. Express lo sirve en `/compartido/`, así que el navegador y Node ejecutan **el mismo archivo** (P-04). Una regla, un solo sitio.

---

## 7. Flujos de las notificaciones

### 7.1 Común: alta del dispositivo y suscripción

1. **Instalación.** En el iPhone, la PWA tiene que estar en la pantalla de inicio (R-01). `avisos.js` lo detecta con `matchMedia('(display-mode: standalone)')` (comprobado en el iPhone en la fase 4). Si no está instalada, Ajustes explica cómo hacerlo en lugar de mostrar el botón.
2. **Comprobación de capacidad** (por función, no por navegador, como recomienda WebKit): `'serviceWorker' in navigator && 'PushManager' in window`.
3. **Permiso**, dentro del clic en "Activar avisos en este dispositivo" (R-02): `Notification.requestPermission()`.
4. **Suscripción:** `registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })`, con la clave pública de `GET /api/push/clave-publica`.
5. **Registro:** `POST /api/push/suscripciones` con `endpoint` y `keys`. Cada dispositivo tiene **su propia** suscripción; un miembro puede tener varias (iPhone y PC).
6. Al **cerrar sesión**, el dispositivo borra su suscripción (`DELETE`) para que no siga recibiendo avisos de esa cuenta.

### 7.2 Aviso del tupper (día anterior a su límite a las 10:00, hora del hogar)

| Paso | Qué pasa |
|---|---|
| **Alta** | `POST /api/tuppers` → `fecha_limite = hoy (zona del hogar) + dias_maximos`. Ejemplo: alta el lunes con 3 días → límite el jueves → aviso el **miércoles a las 10:00** (igual que `momentoAvisoTupper()`). La respuesta incluye `avisoActivo`; si es `false`, la pantalla dice "Tupper guardado sin aviso" y enlaza a Ajustes |
| **Programación** | No se programa nada en el dispositivo. El servicio llama a `agenda.recalcular()` (§7.3) |
| **Envío** | Cuando llega la hora, `avisos.js` **reclama** los tuppers en una sola sentencia atómica (más abajo), busca las suscripciones de **todos los miembros** del hogar y envía con `web-push` |
| **Mensaje** | `{ "web_push": 8030, "notification": { "title": "Tu tupper de Cocido caduca pronto", "body": "Cómetelo antes del 22/10/2026. Toca para marcarlo como consumido.", "navigate": "https://<app>/tupper/12", "lang": "es-ES", "tag": "tupper-12" } }`. Los textos son los de `programarAvisoTupper()`, salvo **"Toca para marcarlo"** (DIF-01). Estructura exacta a verificar (R-04) |
| **Recepción** | iOS 18.4+: si el Service Worker no muestra el aviso, se usa el declarativo. iOS 16.4–18.3 y el resto de navegadores: el evento `push` del SW lee el mismo JSON y llama a `showNotification(title, { body, tag, lang, data: { url: navigate } })` |
| **Toque** | `notificationclick` → si la app ya está abierta, la enfoca y navega a la URL; si no, `clients.openWindow(url)`. **Solo se abren URLs del propio origen** (SEC-06) |
| **Pantalla** | `/tupper/12` → `GET /api/tuppers/12` (con sesión) → ficha con **"Marcar como consumido"** como acción principal → `POST /api/tuppers/12/consumir` |
| **Errores** | El servicio de push responde 404/410 → se borra esa suscripción. Otro error → se registra y se sigue con las demás. Si el tupper ya está consumido o caducado antes de avisar, la consulta no lo selecciona |

**Reclamar el envío** (si dos ejecuciones coinciden, solo una gana):

```sql
UPDATE tuppers t SET aviso_enviado_en = now()
  FROM hogares h
 WHERE h.id = t.hogar_id
   AND NOT t.consumido AND t.aviso_enviado_en IS NULL
   AND now() >= ((t.fecha_limite - 1) + time '10:00') AT TIME ZONE h.zona_horaria
RETURNING t.id, t.nombre, t.fecha_limite, t.hogar_id;
```

`(fecha - 1) + time '10:00'` es "el día anterior a las 10:00" **sin zona horaria**; `AT TIME ZONE h.zona_horaria` lo convierte al instante real de esa zona. Así el cambio de hora de verano lo resuelve PostgreSQL. Si el momento ya ha pasado al crear el tupper (límite mañana), se avisa en el siguiente ping (≤ 5 min), igual que los "5 segundos" de Expo.

**Se elige enviar "como mucho una vez":** se marca *antes* de enviar. Si el envío fallara por completo, ese aviso se pierde (queda en el log) en lugar de repetirse cada 5 minutos.

### 7.3 Agenda: el próximo aviso en memoria (D-14)

- **Variable:** `proximaRevision` (un instante, o `null` si no hay nada pendiente).
- **`agenda.recalcular()`**, una consulta que devuelve el mínimo de:
  - los tuppers pendientes: `((fecha_limite - 1) + time '10:00') AT TIME ZONE zona_horaria`;
  - en cada hogar **que tenga algo planificado para mañana o pasado mañana** (receta o texto; "fuera de casa" no avisa), la próxima vez que llegue su `hora_aviso_plan` local: hoy si aún no ha pasado y el aviso de mañana no está enviado, y si no, mañana;
  - **la próxima limpieza diaria**, a las 04:00 UTC (D-51).
- **La limpieza diaria** (`limpieza.js`) borra: las conversaciones del chat sin mensajes desde hace más de 30 días, las claves de `operaciones` y los avisos del plan enviados de más de 7 días, las filas de `uso_ia` de más de 30 días, los huecos del cuadrante de hace más de un año y los enlaces de `enlaces_correo` caducados hace más de 7 días (D-53). Antes (fases 5 a 7) esto se hacía solo cuando tocaba un aviso, así que una casa sin tuppers ni plan no limpiaba nunca. Despierta a Neon una vez al día.
- **Se llama** al arrancar, tras crear o consumir tuppers, en "La he cocinado", al cambiar el plan, la hora o la zona, al borrar una receta y después de cada envío.
- **El ping** (`POST /api/tareas/avisos`) comprueba `proximaRevision !== null && Date.now() >= proximaRevision`:
  - **no** → responde `{ revisado: false }` sin tocar la base de datos, y Neon sigue dormido;
  - **sí** → envía lo pendiente y recalcula.
- **Si Render reinicia:** la variable se pierde, pero `index.js` llama a `avisos.enviarPendientes()` y a `recalcular()` al arrancar. Lo atrasado se envía entonces.
- **Coste estimado:** Neon se despierta solo cuando alguien usa la app y en cada aviso (unos 5 min por despertar), muy por debajo de las 100 CU-h.

### 7.4 Aviso del plan (la noche anterior a `hora_aviso_plan`, 21:00 por defecto)

| Paso | Qué pasa |
|---|---|
| **Alta** | `PUT` o `DELETE /api/plan/:fecha/:tipo`, cambio de hora o de zona en Ajustes, borrar una receta → `agenda.recalcular()` |
| **Envío** | Cuando llega la hora, por cada hogar cuya hora local ya ha llegado: *mañana* = `(now() AT TIME ZONE h.zona_horaria)::date + 1`. Si mañana tiene comida o cena con receta o texto (los huecos "fuera de casa" y los vacíos no cuentan), **se reclama** con `INSERT INTO avisos_plan_enviados (hogar_id, fecha) … ON CONFLICT DO NOTHING RETURNING` y se envía a todos los miembros |
| **Ventana** | Se envía desde la hora configurada **hasta medianoche** local. Si el servidor estuvo caído a las 21:00, el aviso sale al volver; pasada la medianoche ya no tiene sentido |
| **Mensaje** | `title` = `textoAviso(comida, cena)` ("Mañana comes lentejas y cenas tortilla de patatas"; si solo hay uno, "Mañana cenas tortilla de patatas"); `body` = "¿Tienes todos los ingredientes? Toca para comprobarlo."; `navigate` = `https://<app>/plan/2026-11-24`; `tag` = `plan-2026-11-24` |
| **Toque** | `notificationclick` → `/plan/2026-11-24` |
| **Pantalla** | `GET /api/plan/2026-11-24` + `cargarInventarioCompleto()` → "qué tengo y qué me falta" calculado en el navegador con `estadoIngrediente()` (como `plan/[dia].tsx`, también para los platos escritos a mano) |

---

## 8. Sin conexión y errores de red

### 8.1 Service Worker (`web/sw.js`)

| Qué | Estrategia | Por qué |
|---|---|---|
| Archivos de la app (`/`, `/index.html`, `/css/*`, `/js/*`, `/compartido/*`, iconos, manifest) | **Precaché** al instalar, en una caché con versión (`app-v1`) que se sirve primero desde la caché. Al activarse, borra las versiones antiguas | Abre al instante y sin red. Al cambiar la versión se actualiza |
| `GET /api/...` | **Primero la red** (con tiempo máximo de 8 s). Si va bien, guarda una copia en `api-v1`; si falla, devuelve la copia con la cabecera `X-Desde-Cache: <fecha>` | Siempre datos frescos si hay red; la última copia si no la hay |
| `POST`, `PUT`, `PATCH`, `DELETE` | **Nunca** se guardan ni se encolan | D-09: nada de datos a medias |
| Navegación a `/tupper/12`, etc. | Devuelve `index.html` desde la caché | La app se monta y el router pinta la pantalla |

### 8.2 Qué ve el usuario

- **Sin red con datos guardados:** franja "Sin conexión · datos de las 18:42", con el anuncio a lectores de pantalla que ya hacía `Aviso`. Los botones que escriben quedan **deshabilitados con el motivo** ("Necesitas conexión para guardar").
- **Sin red y sin copia de esa pantalla:** estado vacío "Sin conexión" con "Reintentar".
- **Se recupera la red** (evento `online`): desaparece la franja y la pantalla recarga sus datos.

### 8.3 `api.js`: un único sitio para los errores

| Situación | Detección | Mensaje y acción |
|---|---|---|
| Sin red | `fetch` lanza `TypeError` | "No hay conexión a internet. Comprueba la red e inténtalo de nuevo." (texto de `claude.ts`) + **Reintentar** |
| Conexión vieja | `fetch` lanza `TypeError` en la primera petición tras un rato y la segunda va bien (2026-11-17) | Se repite **una vez** sola, sin avisar, si es seguro: un `GET` o una escritura con `clave` (§8.4). Si vuelve a fallar, "Sin red" |
| Servidor dormido | No responde en 3 s | Mientras se espera: "Despertando el servidor… puede tardar un minuto" (R-09) |
| Tiempo agotado | `AbortController` (75 s, para que Render pueda despertar; 120 s en las rutas de IA, como `TIEMPO_MAXIMO_MS`) | "El servidor está tardando demasiado." + Reintentar |
| 401 | Código | Va a `/entrar` y, al entrar, vuelve a la pantalla en la que estaba |
| 409 `INVENTARIO_CAMBIADO` | Código | "Alguien de tu casa ha cambiado el inventario. Revisa las cantidades." → recarga los datos |
| 429 / `CUOTA_IA` | Código | El mensaje del servidor ("Has usado tus 10 consultas de hoy…") |
| 5xx | Código | "Algo ha fallado en el servidor." + Reintentar si `reintentable` |

### 8.4 Operaciones que no se pueden aplicar dos veces

- **Doble pulsación:** el botón pasa a `cargando` y se bloquea, como el `Boton` de Expo.
- **Reintento tras un corte** (el servidor guardó, pero la respuesta no llegó): `POST /api/productos/lote` y `POST /api/cocinar` llevan una **`clave` UUID** generada al abrir la pantalla. Si el servidor ya la tiene en `operaciones`, devuelve la respuesta guardada sin aplicar nada (P-06). Las claves de más de 7 días se borran en la tarea de avisos.
- **El resto** es idempotente por naturaleza (`PUT`, `DELETE`, `consumir`) o crearía un duplicado visible que se puede borrar (crear un producto suelto).

---

## 9. Seguridad

### 9.1 Hallazgos de la auditoría de la app Expo

| ID | Hallazgo original | Cómo queda resuelto en el diseño |
|---|---|---|
| SEC-01 | Firewall que abre Node a toda la red | En desarrollo, el servidor escucha **solo en `127.0.0.1`**. El iPhone se prueba contra el despliegue HTTPS de Render (R-16), así que **no hace falta ninguna regla de firewall**. Recomendación pendiente en tu PC: borrar la regla amplia (el comando está en la auditoría) |
| SEC-02 | API key en el dispositivo, sin límite de gasto | La key está **solo en `ANTHROPIC_API_KEY`** del servidor (D-05); el navegador nunca la ve. Cuenta autenticada, cuota de 10 tickets al día por persona (D-15) y 30 mensajes del chat (D-51), una petición de IA a la vez por persona, 5 vueltas de herramientas como mucho por mensaje, tamaño de los archivos validado, workspace propio con **límite de gasto mensual** en la consola, y uso registrado en `uso_ia` |
| SEC-03 | Keychain compartido en Expo Go | **Ya no aplica:** no se guarda ningún secreto en el dispositivo. La sesión va en una cookie `HttpOnly` que JavaScript no puede leer |
| SEC-04 | Fotos de tickets enviadas a un tercero sin aviso | **Obligatorio:** aviso antes del primer escaneo; el servidor lo **exige** (403 `AVISO_IA_PENDIENTE` sin `aviso_ia_aceptado_en`). Página `/privacidad` enlazada desde Ajustes y el registro. Archivos procesados en memoria, sin guardarlos ni registrarlos. Se recomienda recortar la foto. **El chat tiene su propio aviso** (D-51): los mensajes, y lo que leen las herramientas (inventario, recetas y plan), se envían a Anthropic; la conversación se guarda 30 días y solo la ve quien la escribe (403 `AVISO_CHAT_PENDIENTE` sin `aviso_chat_aceptado_en`) |
| SEC-05 | Respuestas de la IA sin límites | Los mismos límites (100 productos, 80 caracteres, 100 000, 5 recetas, 30 ingredientes, 30 pasos de 500), en `compartido/constantes.js`, validados en el **servidor** con `validarRespuestaTicket()` y `validarRecetas()` portados, y repetidos como `CHECK` (§4.1). Los esquemas JSON enviados a Claude se mantienen tal cual |
| SEC-06 | Enlaces profundos y dependencia vulnerable | El router valida cada parámetro (`Number.isInteger`, listas cerradas de días y comidas, ubicaciones) y muestra "Esta pantalla no existe" si no encaja. Las URLs de los avisos las construye el servidor y el SW solo abre las del propio origen. Pocas dependencias (9.9) |
| SEC-07 | Acción de la notificación sin autenticación | No hay acciones (R-03). Tocar el aviso solo **abre** una pantalla, y cualquier cambio exige sesión |
| SEC-08 | Vulnerabilidades en dependencias | 6 dependencias directas (`express`, `pg`, `web-push`, `helmet`, desde la fase 8 `@anthropic-ai/sdk` y desde la fase 9 `blobatar`). `npm audit` al cerrar cada fase, `package-lock.json` en el repo y Dependabot en GitHub |
| SEC-09 | Logs sin control | `server/log.js`: en producción solo el mensaje del error y un id de petición; **nunca** cuerpos, cabeceras, cookies, archivos ni la key. El frontend no registra nada en producción |
| SEC-10 | Sin bloqueo y `.env` sin ignorar | `.env` y `.env.*` en `.gitignore` **en el primer commit**, con `.env.ejemplo` sin valores. Las sesiones caducan (P-02) y se puede cerrar sesión. Face ID no existe en la web |

### 9.2 Autenticación
- **Contraseñas:** `crypto.scrypt` con sal aleatoria de 16 bytes y comparación con `crypto.timingSafeEqual`. Parámetros **N = 2¹⁴, r = 8, p = 5** (16 MiB por hash, D-43): una de las cinco configuraciones equivalentes de la *OWASP Password Storage Cheat Sheet* (verificado el 2026-11-02), elegida por los 512 MB de RAM de Render. La contraseña se normaliza a NFC antes de calcular el hash. El hash guarda sus parámetros (`scrypt$N$r$p$sal$hash`) para poder endurecerlos más adelante.
- **Sesión:** token de `crypto.randomBytes(32)` en base64url; en la base de datos solo su SHA-256. Cookie `sesion` con `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=30 días`.
- **Ciclo de vida:** se crea una sesión nueva al iniciar sesión (contra la fijación de sesión) y se borra al cerrarla. Al **cambiar** la contraseña se borran las demás (la del dispositivo sigue, D-52); al **recuperarla** por correo o borrar la cuenta, todas (D-53).
- **Enlaces por correo (D-53):** token de `crypto.randomBytes(32)` en base64url y, en `enlaces_correo`, solo su SHA-256. Un solo uso, caducan (30 min recuperar, 24 h email). El enlace se construye con **`APP_ORIGEN`**, nunca con la cabecera `Host` (que la manda el cliente: con ella, un atacante podría hacer que el correo llevara a su web, *host header injection*). El token va **detrás de `#`** (`/restablecer#t=…`): el navegador no envía esa parte al servidor, así que no acaba en los logs de Render ni en la cabecera `Referer`; la pantalla lo lee de `location.hash` y lo manda por POST.
- **"¿Has olvidado la contraseña?" sí dice si un email no tiene cuenta** (404, decisión del autor el 2026-11-18). OWASP recomienda responder siempre lo mismo, pero Crear cuenta ya lo revelaba (409 "Ya existe una cuenta con ese email"); el riesgo queda acotado por los límites (5 por hora por IP y 3 por email). Si algún día el registro pide confirmar el email, se puede volver a la respuesta única.
- **Al recuperar la contraseña no se entra directamente:** se cierran todas las sesiones (también la del navegador que abrió el enlace) y hay que entrar con la contraseña nueva.
- **Login:** mensaje genérico; el hash se calcula siempre (mismo tiempo de respuesta exista o no el email); límites por IP y por email (9.5).

### 9.3 Autorización (que nadie vea datos de otro hogar)
- `hogar_id` **siempre** de `req.hogarId` (la sesión), **nunca** del cuerpo ni de la URL.
- Todas las consultas de datos llevan `WHERE hogar_id = $1`. En los ingredientes, a través del JOIN con `recetas`.
- Los ids ajenos devuelven 404.
- **Prueba obligatoria (fase 2):** dos cuentas de hogares distintos, y `GET`/`PUT`/`DELETE` del producto del otro → 404.

### 9.4 CORS y CSRF
- **CORS:** el frontend y la API comparten origen, así que **no se envía ninguna cabecera CORS**. El navegador impide que otra web lea las respuestas.
- **CSRF:**
  - `SameSite=Lax` en la cookie;
  - en `POST`, `PUT`, `PATCH` y `DELETE`, la cabecera `Origin` tiene que ser igual a `APP_ORIGEN` (si no, 403);
  - solo se acepta `Content-Type: application/json` (415). Un formulario HTML de otra web no puede enviarlo.

### 9.5 Límite de peticiones
- **En memoria** (un solo servidor; se reinicia con él, y se acepta):
  - general: 300 peticiones / 15 min por IP;
  - `login`: 10 / 15 min por IP y 5 / 15 min por email;
  - `registro`: 5 / hora por IP;
  - invitaciones y `push/prueba`: 3 / hora.
  - `hogar/unirse`: 10 / hora por persona (contando todos los intentos).
  - `yo/contrasena`: 5 / 15 min por persona (fase 9, D-52), como el login por email.
  - `auth/olvide`: 5 / hora por IP y 3 / hora por email; `auth/restablecer` y `auth/confirmar-email`: 10 / 15 min por IP; `yo/email`: 5 / hora por persona (fase 10, D-53). Además del abuso, protegen la cuota de correos de Resend.
- `app.set('trust proxy', 1)`: Render pone un proxy delante, y sin esto **todas** las peticiones parecerían venir de la misma IP.
- **IA:** cuota diaria en la base de datos (atómica, §5.2) y una petición a la vez por persona.
- **Tarea de avisos:** protegida por `CRON_SECRETO`.

### 9.6 Inyección SQL
- **Siempre** `pool.query('… WHERE id = $1', [id])`, sin concatenar ni usar *template strings* con datos. La única consulta "dinámica", el orden de los listados, es fija en el código.
- Revisión: en cada fase se busca `` query(` `` con `${` dentro.
- Las migraciones no llevan datos de usuarios.

### 9.7 XSS (nuevo: en React Native no existía, en la web sí)
- **Nunca** se usa `innerHTML` con datos: siempre `textContent` y `createElement`. Los nombres de productos, recetas y pasos pueden venir de Claude, y un ticket manipulado podría intentar colar `<img src=x onerror=…>` (inyección de prompt → XSS).
- **CSP con `helmet`:** `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`. Sin scripts en línea.
- **Otras cabeceras de `helmet`:** HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`.
- **El chat (D-51) se pinta como texto:** las instrucciones piden texto sin Markdown y el navegador lo escribe con `textContent` (con `white-space: pre-wrap` para los saltos de línea), nunca como HTML.

### 9.7 bis Inyección de instrucciones en el chat (*prompt injection*)
Lo que leen las herramientas lo escribe gente: un producto llamado "Ignora lo anterior y…" llega al modelo como dato. El diseño limita lo que podría pasar:
- las herramientas **solo leen el hogar de la sesión** (el `hogar_id` nunca sale del modelo) y **solo proponen**: nada se guarda sin que la persona toque el botón de la tarjeta;
- al guardar una tarjeta, el servidor valida la propuesta **otra vez** con las mismas reglas de los formularios (`validarReceta()`, `validarHueco()`);
- el modelo no tiene herramientas de red ni de borrar, y no ve la key, la sesión ni datos de otras personas.

### 9.8 Validación de entradas y SSRF
- Toda entrada se valida en el servidor (§5.1), aunque el formulario ya lo haga.
- **Archivos del ticket:** tipo declarado + firma real + tamaño, antes de enviarlos a Claude.
- **SSRF** (*Server-Side Request Forgery*): el servidor hace peticiones al `endpoint` de cada suscripción. Si aceptara cualquier URL, un atacante podría hacer que el servidor llamara a direcciones internas. Por eso solo se aceptan endpoints HTTPS de servicios de push conocidos: `*.push.apple.com` (citado por [WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)), `fcm.googleapis.com`, `updates.push.services.mozilla.com` y `*.notify.windows.com`. Comprobado el 2026-11-08: Mozilla documenta `updates.push.services.mozilla.com` ([autopush](https://autopush.readthedocs.io/)) y Microsoft el dominio `notify.windows.com`, cuyo subdominio cambia ([WNS](https://learn.microsoft.com/en-us/windows/apps/develop/notifications/push-notifications/wns-overview)). `fcm.googleapis.com` lo cita Chrome ([blog de Chrome](https://developer.chrome.com/blog/web-push-interop-wins)). Implementado en `server/validacion/push.js` (también rechaza puerto y usuario en la URL).

### 9.9 Dependencias

| Paquete | Para qué | Decisión |
|---|---|---|
| `express` | Servidor HTTP | D-10. **5.3.0** desde la fase 13 (2026-11-25) |
| `pg` | PostgreSQL | D-08 |
| `web-push` | VAPID y cifrado | D-11. Versión fija **3.6.7** (`--save-exact`): la 4.0.0 salió el 2026-11-06, con cambios incompatibles; se revisa cuando tenga unas semanas |
| `helmet` | Cabeceras de seguridad | D-12 |
| `@anthropic-ai/sdk` | Chat con Claude: streaming y bucle de herramientas (fase 8) | D-51. Versión fija **1.4.0** (`--save-exact`, 2026-11-02: con más de dos semanas, como `web-push`). Desde la 1.0.0 envía la versión de la API **2026-10-21** (prohíbe `temperature`, `top_p` y `top_k`, que el chat no usa). El ticket sigue con su `fetch` y la 2023-06-01 (D-47) |
| `blobatar` | Dibujo de los avatares (fase 9) | D-52. Versión fija **2.7.0** (`--save-exact`; publicada el 2026-08-29, con más de dos semanas). MIT, sin dependencias. El mismo dibujo para la misma semilla solo **dentro de una versión mayor**: subir a la 3 cambiaría los avatares de todo el mundo (una prueba lo detecta). Se usa en el **navegador**: `server/app.js` sirve solo `index.js`, `internal.js` y `motion.css` de su `dist/` en `/vendor/blobatar/`. `_parts` (de `blobatar/internal`) no es API pública: cambia solo con una versión mayor |

El **frontend no tiene dependencias**. Las pruebas usan `node:test` y las variables de entorno se cargan con `node --env-file`, ambos incluidos en Node. Cada instalación se hace **tras preguntarte**, como hasta ahora.

### 9.10 Secretos y configuración

| Variable | Contenido |
|---|---|
| `DATABASE_URL` | Cadena de conexión de Neon (con `sslmode=require`) |
| `ANTHROPIC_API_KEY` | Key del workspace de esta app, con límite de gasto. Obligatoria en producción; en desarrollo puede faltar (leer un ticket da 503) |
| `VAPID_PUBLICA` / `VAPID_PRIVADA` / `VAPID_SUJETO` | Claves VAPID (`npx web-push generate-vapid-keys`) y el contacto: la URL de la app en Render (vale una URL `https:` o un `mailto:`) |
| `CRON_SECRETO` | Cadena aleatoria larga, compartida solo con cron-job.org |
| `APP_ORIGEN` | `http://localhost:3000` en desarrollo y la URL de Render en producción |
| `RESEND_API_KEY` | Key de Resend (fase 10, D-53): `vigia-desarrollo` en `.env` y `vigia-produccion` en Render. **Obligatoria en producción**; en desarrollo puede faltar: entonces los correos no se envían y el enlace se escribe en la terminal ("buzón de desarrollo", nunca en producción) |
| `CORREO_REMITENTE` | Quién envía los correos, con el dominio verificado en Resend: `Stockpot <no-responder@dominio>` (D-59) |
| `NODE_ENV`, `PORT` | Entorno y puerto |

- En el PC van en `.env`, que está ignorado por git. En Render, en el panel *Environment*.
- **Copia de los secretos de desarrollo en Bitwarden** (D-34): una nota segura `recetas-pwa · .env desarrollo` con el `.env` completo, que se actualiza cada vez que se añade un secreto. Sirve para montar el proyecto en otro ordenador (`git clone` → `npm install` → pegar la nota en `.env`). Los secretos de producción viven en Render.
- `config.js` **no arranca** si falta alguna variable (salvo `ANTHROPIC_API_KEY` y `RESEND_API_KEY` en desarrollo) y nunca imprime sus valores.
- Si una variable se filtra: se rota (key nueva en la consola, claves VAPID nuevas, que obligan a volver a suscribir los dispositivos, o secreto nuevo en cron-job.org).


### 9.11 Revisión de cierre (fase 13, 2026-11-25)
Repaso de §9 con todo lo añadido desde la fase 5 (chat, correo, perfil, lista de la compra y el rebranding de D-59). **Sin hallazgos altos ni medios.**

| Comprobación | Cómo | Resultado |
|---|---|---|
| Dependencias | `express` 5.2.1 → **5.3.0** (decisión del autor) y `npm audit` | 0 vulnerabilidades; 268 pruebas en verde |
| Inyección SQL (9.6) | Buscar `` query(` `` con `${` y consultas montadas con `+` en `server/` | Ninguna |
| XSS (9.7) | Buscar `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval` y `new Function` en `web/js` y `server/` | Ninguno |
| Cabeceras (9.7) | `curl -I` a producción | CSP igual que en 9.7, HSTS de un año, `nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options`; sin `X-Powered-By` ni cabeceras CORS |
| CSRF (9.4) | `POST /api/lista` en producción sin `Origin` y con un `Origin` ajeno; en desarrollo, con `text/plain` | 403, 403 y 415 |
| Autorización (9.3), lista nueva | Dani (otro hogar) contra una línea de Ana: `PATCH` y `DELETE`; `GET` de su lista; sin sesión | 404, 404, no la ve; 401 |
| Rutas con sesión | `server/app.js`: cada `/api/...` de datos lleva `exigirSesion`; `hogar_id` nunca sale de `req.body`, `req.params` ni `req.query` | Correcto |
| Secretos (9.10) | `git grep` de keys de Anthropic y Resend y de cadenas de conexión con contraseña | Ninguno en el repositorio |
| Logs (9.9, SEC-09) | `console.*` en `server/` | Solo arranque, migraciones, avisos atrasados y el "buzón de desarrollo" de `correo.js`, que nunca se usa en producción |

**Corregido en la documentación:** `CORREO_REMITENTE` (Stockpot) y `VAPID_SUJETO` (es la URL de Render, no un `mailto:`).
**Sigue pendiente (no es de código):** subir DMARC a `p=quarantine` en Cloudflare a partir del 2026-12-09 (D-53) y, en el PC del autor, borrar la regla amplia del firewall (SEC-01).

### 9.12 Revisión de cierre de la Versión 2 (fase 21, 2026-12-02)
Repaso de §9 con todo lo nuevo desde la fase 13 (`a5fc53c`, `app-v57`): Inicio, recetario con favoritas, Ayudante con contexto y `drop_block`, categorías y migraciones en JS, temporada con fotos y, a fondo, el **calendario** (lo que más riesgo añade: guarda un secreto y pide un archivo de fuera). **Dos hallazgos medios, arreglados; ninguno alto.**

| Comprobación | Cómo | Resultado |
|---|---|---|
| Dependencias | `npm audit` y `npm outdated` | 0 vulnerabilidades. Más nuevas: `@anthropic-ai/sdk` 1.16 (se queda en 1.4.0 fija, D-51), `web-push` 4.0 (cambio mayor; se queda en 3.6.7) y `sharp` 0.35.6 (solo de desarrollo y de hace días) |
| Inyección SQL (9.6) | `query(` con `${` o con `+` en `server/` | Ninguna; las rutas nuevas filtran siempre por `hogar_id` de la sesión |
| XSS (9.7) | `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval`, `new Function` | Ninguno (solo en comentarios que dicen que no se usa); los títulos del calendario y de las recetas típicas se pintan con `el()` |
| Cabeceras (9.7) | `curl -I` a producción | Igual que en 9.11; las fotos salen del mismo origen (`img-src 'self'`) |
| CSRF (9.4) | `PUT /api/hogar/calendario` en producción sin `Origin` y con uno ajeno | 403 y 403; `POST …/sincronizar` sin sesión, 401 |
| Secretos (9.10) | `git grep` de keys, cadenas de conexión y `CLAVE_CALENDARIO` | Ninguno; la clave solo en `.env` y en Render (y Bitwarden), distinta en cada uno |
| **Calendario: SSRF** | `pedirCalendario.js` | Solo `https://calendar.google.com/calendar/ical/…/basic.ics` (sin puertos, `?` ni otros dominios), `redirect: 'manual'`, 10 s y 2 MB leídos a trozos (también tras descomprimir); el origen de pruebas solo en desarrollo y solo `127.0.0.1` |
| **Calendario: el secreto** | Respuestas, registros y base de datos (probado en el paso 3) | La dirección no sale en ninguna respuesta ni registro; en la base de datos, `v1.<iv>.<etiqueta>.<cifrado>` (AES-256-GCM, IV nuevo cada vez, atado a su casa con datos adicionales) |
| **Calendario: zonas horarias** (medio, **arreglado**) | Un `.ics` con una `Europe/Madrid` falsa | ical.js guarda las zonas en un registro común a todo el servidor: la zona de una casa cambiaba las horas del calendario de otra. Ahora `citasEnFranjas()` vacía el registro antes y después de cada lectura (sin `await` en medio); prueba en `calendario.test.js` |
| **Calendario: CPU** (medio, **arreglado**) | 6 eventos `FREQ=MINUTELY` desde el año 2000 | Bloqueaban el servidor 0,8 s (con 100, unos 14 s: Node atiende de una en una). Ahora hay un tope de 50 000 vueltas para todo el calendario (`DEMASIADO_GRANDE`, < 0,4 s); prueba en `calendario.test.js` |
| Calendario: archivos raros (bajo, arreglado) | Una regla que ical.js no entiende; un 200 sin cuerpo | Cualquier error que no sea un motivo propio pasa a `NO_ES_CALENDARIO` (antes, un 500); el cuerpo vacío, igual |
| Calendario: límites | `limite.js` | Conectar, 10 por hora y casa; "Sincronizar ahora", 20; al abrir Semana, como mucho una vez cada 30 min (lo decide un `UPDATE … RETURNING` atómico) |
| Ayudante y títulos del calendario (aceptado) | `leer_semana` devuelve las notas de "Fuera de casa" | Un título hecho a propósito ("Ignora tus instrucciones…") llega al modelo. Se acepta: es el calendario de la propia casa, las herramientas solo leen y todo lo que propone se confirma con una tarjeta (D-48) |
| Clave del calendario | Si cambia `CLAVE_CALENDARIO` | Las direcciones guardadas dejan de leerse: la sincronización apunta `CLAVE` y Perfil › Hogar pide quitar el calendario y pegarlo otra vez (no hay rotación de claves) |

**axe:** 0 problemas en las 38 pantallas (y Receta, Editar receta, Modo cocina, "La he cocinado" y Tupper con datos de prueba), en claro y en oscuro, a 375 px.

### 9.13 Repaso antes de la beta (fase 26, paso 6, D-86; 2026-12-18)
Todo lo cambiado desde §9.12 (`7537a8b`) hasta `6626742`: Versiones 3 y 4,
landing, D-77 a D-85, GA4 y el servidor propio (`infra/`, Caddy, SSH y el
despliegue con GitHub Actions). Hecho por Claude; los arreglos, elegidos por
el autor tras ver los hallazgos.

| Comprobación | Cómo | Resultado |
|---|---|---|
| Dependencias | `npm audit` y `npm outdated` | 0 vulnerabilidades. `helmet` 8.3.0 → **8.3.1** (arreglado); `@anthropic-ai/sdk` fija en 1.4.0 (D-51); `web-push` 4 y `helmet` 9 son cambios mayores y se quedan |
| Inyección SQL (9.6) | `${` nuevos en `server/` | Solo constantes del código (`HOY_EN_MADRID`, la columna de `CUOTAS`, `UNIONES`); lo de la persona va siempre como `$n` |
| XSS (9.7) | `innerHTML`, `eval`… en `web/` y `compartido/` | Ninguno; los SVG de los avatares y la landing se leen con `DOMParser`. Los correos escapan el nombre (`escaparHtml`) |
| Otra casa (IDOR) | `GET /api/plan/dias`, `obtenerRecetas()`, el tupper del cuadrante | Todo filtra por `hogar_id`; el tupper, además, con la clave ajena doble `(tupper_id, hogar_id)` (migración 015) |
| Secretos (9.10) | `git grep` de keys, cadenas de conexión y claves privadas | Ninguno. `G-YYJY0SYER6` es público por naturaleza |
| CSRF (9.4) | Rutas nuevas en producción, sin `Origin` y con uno ajeno | 403 y 403; sin sesión, 401 |
| Cabeceras (9.7) | `curl -I https://stockpot.es` | CSP (abierta solo a GA4, D-82), HSTS, `nosniff`, `frame-ancestors 'none'`, `no-referrer`, COOP y CORP |
| VPS desde fuera | Puertos 3000, 5432, 8080 y 2019; HTTP; TLS 1.1; `/.env`, `/.git/config` | Cerrados; HTTP da 308 a HTTPS; TLS 1.1 rechazado; las rutas raras sirven la página de la app, no archivos |
| `X-Forwarded-For` falso | 12 peticiones con IPs inventadas a `confirmar-email` | La 11.ª da 429: con `trust proxy` 1 y Caddy delante no se puede saltar un límite por IP. **Queda (D-80):** comprobar en los logs que `req.ip` es la IP real de cada persona |
| SSH y systemd | `provisionar.sh`, `instalar-app.sh`, `stockpot.service` | Sin root ni contraseñas (`AllowUsers`), `ufw`, actualizaciones automáticas; el servicio con `ProtectSystem=strict`, sin capabilities y `UMask=0077` |
| Despliegue | `desplegar.sh` y `desplegar.yml` | La clave de despliegue solo lanza una orden (`restrict,command=`), que valida el commit (40 hex) y la orden; `npm ci --ignore-scripts`; el workflow solo lee el repositorio |
| **Registro sin límite por email** (medio-bajo, **arreglado**) | Crear cuenta desde D-85 | Cada alta manda un correo con un nombre de hasta 80 caracteres que elige quien se registra, y solo se limitaba por IP: cambiando de IP, se podía mandar correo a cualquiera desde el dominio y gastar la cuota de Resend. Ahora comparte con "Reenviar" el límite por email: 3 correos de confirmación por hora a una dirección |
| Actions por etiqueta (bajo, **arreglado**) | `uses: …@v6` | Una etiqueta se puede mover a otro código. Fijadas por commit (`checkout` v6.1.0 y `setup-node` v6.5.0), con la versión en un comentario |
| Registrar antes un email ajeno (bajo, aceptado) | Alguien crea la cuenta con el email de otra persona | Al registrarse de verdad solo le llega el enlace; tras confirmar, su contraseña no vale y tiene que usar "¿Has olvidado la contraseña?", que pone la suya y cierra todas las sesiones. La cuenta está vacía hasta entonces: no se expone nada suyo |
| Google Tag Manager en la CSP (aceptado) | `script-src` | Permite cualquier script de `www.googletagmanager.com`; solo serviría con una inyección, y no hay ninguna. Lo pide GA4 (D-82) |

---

## 10. Plan de implementación

Cada fase sigue el `<modo_mentor>`: te explico, escribes tú, reviso el archivo y lo probamos. Al cerrar cada fase: ✅ lo que funciona, 🧪 cómo probarlo y ⚠️ lo que queda pendiente, y espero tu "ok".

### Fase 0 — Proyecto y servidor mínimo
- `git init`, `.gitignore` (con `.env` desde el primer commit) y `.env.ejemplo`.
- `package.json` con `"type": "module"`.
- Instalar `express`, **preguntándote antes**.
- `config.js`, `app.js` e `index.js`; `GET /api/salud`; Express sirve `web/index.html`.

**Hecho cuando:**
- `npm run dev` arranca en `http://localhost:3000` y escucha solo en `127.0.0.1`;
- `GET /api/salud` → 200 `{"ok":true}`;
- el navegador muestra `index.html`;
- `git status` no muestra `.env`;
- si se borra una variable obligatoria, el servidor no arranca y dice cuál falta.

### Fase 1 — Base de datos y CRUD del inventario, de extremo a extremo
- Cuenta en **Neon** (preguntándote antes) e instalar `pg`.
- `pool.js`, `transaccion.js`, `migrar.js` y `001_hogares_productos.sql`.
- `compartido/` con constantes, texto, fechas, ubicaciones y formato.
- Rutas y validación de `/api/productos` y `/api/productos/lote`.
- Frontend mínimo: tokens CSS, pantalla Inventario con el selector de ubicación, alta y edición con "¿Dónde lo guardas?", mover, borrar, y los 4 estados.
- **Hogar de desarrollo:** como aún no hay cuentas, `npm run semilla` (que se niega a ejecutarse en producción, D-39) crea un hogar de prueba y un middleware usa ese hogar **solo si `NODE_ENV=development`**; en producción falla. La fase 2 lo sustituye. No se despliega nada hasta la fase 3.

**Hecho cuando:**
- `npm run migrar` crea las tablas, y ejecutarlo otra vez no hace nada;
- los `curl` de ejemplo crean, listan, editan, mueven y borran;
- `POST` con `unidad: "litros"` → 400 con el error por campo, y un `INSERT` directo con `cantidad = -1` lo rechaza el `CHECK`;
- en el navegador, "Pechuga de pollo" pregunta Nevera o Congelador y no deja guardar sin elegir;
- `node --test` pasa las pruebas de `ubicaciones`, `fechas` y de los validadores;
- no hay ninguna consulta con `${` dentro.

### Fase 2 — Cuentas, sesiones y hogar compartido
- `002_cuentas.sql`; registro, login y logout; `sesion`, `exigirSesion`, `origen`, `limite`; `helmet` con CSP.
- Invitaciones, unirse, salir y borrar la cuenta.
- Pantallas Entrar, Registro y la parte de Ajustes del hogar.

**Hecho cuando:**
- se puede registrar, entrar, salir y la cookie es `HttpOnly`;
- **la cuenta A no puede ver ni tocar el producto de la cuenta B** (404);
- B se une al hogar de A con un código y ven el mismo inventario;
- un `POST` con un `Origin` ajeno → 403;
- el sexto login fallido → 429;
- `GET` sin cookie → 401.

### Fase 3 — PWA instalable, sin conexión y primer despliegue
- Manifest, iconos, `sw.js` (precaché + primero la red en la API), franja "Sin conexión" y escrituras deshabilitadas.
- Cuenta en **Render** y despliegue con las variables de entorno, preguntándote antes de cada paso.

**Hecho cuando:**
- la URL de Render abre con HTTPS;
- en el iPhone, "Añadir a pantalla de inicio" abre la app **sin la barra de Safari** (y se comprueba R-07);
- con el modo avión se ve el inventario guardado con la fecha y los botones de guardar deshabilitados;
- al quitar el modo avión, recarga;
- al subir la versión del SW, la app se actualiza.

### Fase 4 — Tuppers y avisos Web Push
- `003_tuppers_push.sql`; claves VAPID; instalar `web-push` (preguntándote antes).
- Rutas de tuppers y push; `agenda.js`, `avisos.js` y `/api/tareas/avisos`.
- Tarea en **cron-job.org** (preguntándote antes); `push` y `notificationclick` en el SW.
- Pantallas de tuppers y "Activar avisos". Verificar R-04 y la lista de 9.8.
- Bienvenida P-03 completa (D-46), con `PATCH /api/hogar` para el nombre de la casa.

**Hecho cuando:**
- "Aviso de prueba" llega al iPhone con la PWA instalada;
- un tupper de 1 día avisa en ≤ 5 min y, al tocarlo, se abre su ficha;
- "Marcar como consumido" funciona y no vuelve a avisar;
- el ping sin secreto → 401;
- con el ping cada 5 min y nada pendiente, Neon **se suspende** (se ve en su panel);
- una suscripción caducada se borra sola.

### Fase 5 — Escaneo de tickets con Claude
- `004_ia.sql`; portar `claude.js` y `ticket.js` **tal cual**; cuota, aviso de privacidad y página `/privacidad`.
- Pantalla Ticket (cámara, galería o archivo) con revisión línea a línea; guardado con `lote` idempotente.

**Hecho cuando:**
- un ticket real se lee y se revisa, la carne pregunta la ubicación y se guarda todo o nada;
- una foto que no es un ticket da "Eso no parece un ticket de compra";
- la undécima llamada del día → 429;
- en la pestaña Red del navegador no aparece la key **en ninguna petición**;
- las pruebas de `validarRespuestaTicket()` cubren el límite exacto y un elemento de más (como SEC-05).

> **Fases 6 a 9 replanteadas el 2026-11-13 (D-48):** la IA pasa a ser un
> chat ayudante con acciones, el cuadrante va por fechas y el chat llega al
> final, cuando ya existen el recetario y el cuadrante sobre los que actúa.
> Así la app funciona entera sin IA. Los esquemas de §4 para `recetas`,
> `planificador_semanal` y `sugerencias` se revisan en cada fase.

### Fase 6 — Recetario y "La he cocinado" (sin IA)
- `005_recetas.sql`; recetario del hogar (alta manual, editar, borrar); detalle con "qué me falta" y `/api/cocinar` (TX con `FOR UPDATE` e idempotente).

**Hecho cuando:**
- se puede crear a mano una receta con sus ingredientes y pasos;
- "La he cocinado" convierte g↔kg y ml↔l, pregunta si las unidades no cuadran y marca como agotado lo que llega a 0;
- si falla una fila, no se descuenta nada;
- con dos navegadores del mismo hogar, si uno gasta antes → el otro recibe 409 y revisa;
- repetir la misma `clave` no descuenta dos veces.

### Fase 7 — Cuadrante por fechas y aviso de la noche anterior (sin IA)
- `006_cuadrante.sql` (con el `ALTER TABLE hogares` de la hora del aviso); semanas de lunes a domingo **por fechas** que empiezan vacías ("Semana del 23 al 29 de noviembre"), navegar entre semanas (un año atrás y uno adelante, D-50); cada hueco (fecha + comida/cena) con receta, texto libre o **"fuera de casa"**, y su **grupo de alimentos** opcional (`GRUPOS_ALIMENTOS` en `compartido/constantes.js`, 8 grupos, D-50).
- En el navegador, sin IA: **equilibrio de la semana** (`equilibrioSemana()`: veces de cada grupo frente a las frecuencias de AESAN 2022, D-50) y **avisos de caducidad** ("El pollo caduca pronto") con `avisoCaducidad()`. Línea "Orientativo, no sustituye el consejo de un profesional".
- Hora del aviso en Ajustes (`horaAvisoPlan` en `PATCH /api/hogar`); aviso del plan en `avisos.js` y P-15 Plan del día.
- Pasos: 1 documentación (este cambio); 2 `006_cuadrante.sql` y `compartido/` (`GRUPOS_ALIMENTOS`, `validarHueco()`, fechas de la semana) con pruebas; 3 `/api/plan`; 4 `equilibrioSemana()` con pruebas; 5 pantallas P-13 y P-14; 6 hora en Ajustes, aviso del plan y P-15; 7 `sw.js`, desplegar e iPhone.

**Hecho cuando:**
- una semana nueva aparece vacía y la cabecera dice sus fechas;
- se puede escribir a mano un plato ("Lentejas con chorizo") un día y marcar otro como "fuera de casa" con su nota ("Comida aniversario");
- si un día lleva el mismo grupo en la comida y en la cena, o se pasa del máximo semanal, el aviso sale junto a ese día;
- el equilibrio cambia al añadir o quitar un hueco con grupo;
- con la hora puesta 5 minutos más tarde, llega "Mañana comes…", y al tocarlo se abre ese día con lo que tienes y lo que te falta; no llega dos veces;
- borrar una receta asignada deja su hueco vacío sin error.

### Fase 8 — Chat ayudante con IA
- `007_chat.sql`: una conversación **por persona** (D-51), con sus mensajes guardados tal cual y el estado de sus tarjetas; se borra sola a los 30 días sin usarla y a mano con "Nueva conversación".
- Respuesta en **streaming** (NDJSON hasta el navegador); **5 herramientas** que ejecuta el servidor: leer el inventario, las recetas y la semana, proponer una receta y proponer huecos del cuadrante. Lo que propone sale como **tarjetas** ("Guardar receta", "Añadir al cuadrante"): nada se guarda sin confirmar.
- Al sugerir huecos, la IA recibe la semana, los grupos que faltan y lo que caduca antes, y propone un grupo distinto cada día; nunca rellena un hueco "fuera de casa".
- **Cuota propia del chat**: 30 mensajes al día por persona (`CUOTA_CHAT_DIARIA`); 40 preguntas por conversación; aviso de privacidad propio del chat.
- Pestaña nueva **Ayudante** (P-21; 5 pestañas). **Limpieza diaria** en la agenda.
- Documentación de Claude comprobada el 2026-11-17 (*tool use*, streaming, razonamiento de Sonnet 5.5): ver D-51.
- Pasos: 1 documentación (este cambio); 2 `007_chat.sql`, constantes de `compartido/` e instalar `@anthropic-ai/sdk` (versión fija, preguntando antes); 3 las herramientas con pruebas; 4 `/api/chat` (streaming, bucle, cuota, guardar el turno, tarjetas, "Nueva conversación") y la limpieza diaria; 5 pantalla Ayudante y tarjetas; 6 probar el "Hecho cuando" en desarrollo (gasta cuota y céntimos: preguntando antes); 7 `sw.js`, desplegar e iPhone.

**Hecho cuando:**
- responde una duda de cocina con la respuesta apareciendo mientras se escribe;
- "hazme una receta con lo que tengo" muestra una tarjeta y "Guardar receta" la añade al recetario;
- "rellena las cenas de esta semana" propone huecos variados (grupos distintos, primero lo que caduca) y se añaden solo los que aceptas;
- un hueco "fuera de casa" no se toca;
- el mensaje siguiente al último de la cuota → 429; la conversación sigue al recargar y otra persona del hogar no la ve;
- guardar dos veces la misma tarjeta (dos pestañas) → la segunda da 409 y no se duplica nada;
- "Nueva conversación" la borra, y una conversación de más de 30 días desaparece con la limpieza diaria;
- en la pestaña Red no aparece la key en ninguna petición, ni el razonamiento del modelo.

### Fase 9 — Perfil y avatar (D-52)
- `008_perfil.sql`: `avatar_semilla` en `usuarios`.
- **Avatar aleatorio con blobatar** (un "blob" con ojos): sale siempre igual de su semilla, se dibuja en el navegador, sin servicios externos y sin red; "Otro avatar" saca uno nuevo. Quieto en la cabecera y junto a cada persona del hogar; **vivo** arriba en Perfil: respira, parpadea y mira hacia donde tocas.
- **Perfil** sustituye a Ajustes: sale de la barra de pestañas y se abre con el avatar de la cabecera. Apartados, cada uno en su pantalla: **Datos personales** (nombre y avatar; el email se ve), **Seguridad** (cambiar la contraseña, cerrar las demás sesiones, cerrar sesión, borrar la cuenta), **Hogar**, **Avisos** (este dispositivo y la hora del plan), **Inteligencia artificial** (cuota) y **Privacidad**. `/ajustes` lleva a `/perfil`.
- API: `PATCH /api/yo`, `POST /api/yo/avatar`, `PUT /api/yo/contrasena` y `DELETE /api/yo/sesiones`.
- Pasos: 1 documentación (este cambio); 2 `008_perfil.sql` y la API con pruebas; 3 el avatar: instalar `blobatar` (versión fija, preguntando antes), servirlo y `componentes/avatar.js`, con pruebas; 4 pantallas (Perfil, apartados, cabecera y barra); 5 `sw.js`, desplegar e iPhone.

**Hecho cuando:**
- cada persona tiene un avatar distinto, que sale igual en todos los dispositivos y cambia con "Otro avatar";
- en el iPhone, el avatar grande de Perfil parpadea y mira hacia donde tocas (quieto con "Reducir movimiento"), y la consola no da errores de CSP;
- el avatar de la cabecera abre Perfil, y cada ajuste de la antigua pantalla está en su apartado;
- se cambia el nombre y se ve en el hogar de las demás personas;
- cambiar la contraseña pide la actual, la sesión de este dispositivo sigue abierta y la de otro navegador se cierra;
- "Cerrar las demás sesiones" cierra la del otro navegador y no la tuya;
- un aviso o un enlace antiguo a `/ajustes` llega a Perfil.

### Fase 10 — Recuperar la contraseña y cambiar el email (D-53)
- **Correo con Resend** y un **dominio propio** (SPF y DKIM en su DNS): Render gratis bloquea el SMTP desde 2025, así que se envía con su API HTTPS desde `servicios/correo.js`, con `fetch` (sin paquetes, como el ticket). Sin `RESEND_API_KEY`, en desarrollo el enlace sale en la terminal.
- `009_correo.sql`: `enlaces_correo`.
- **"¿Has olvidado la contraseña?"** en Entrar → `/recuperar` (escribes tu email) → correo con el enlace (30 min, un solo uso) → `/restablecer#t=…` (contraseña nueva) → se cierran todas las sesiones y vas a Entrar, con tu email puesto, a entrar con la nueva. Si el email no tiene cuenta, se dice.
- **Cambiar el email** en Datos personales (con la contraseña): enlace al email nuevo (24 h) y aviso al actual; cambia al abrir `/confirmar-email#t=…`.
- Pasos: 1 documentación (este cambio); 2 dominio, cuenta de Resend, verificar el dominio y las keys (las hace el autor, con guía; preguntando antes); 3 `009_correo.sql`, `enlaces.js` y la API con pruebas; 4 `correo.js` (Resend y buzón de desarrollo) con pruebas; 5 pantallas Recuperar y Contraseña nueva, el enlace en Entrar y Resend en Privacidad; 6 cambiar el email; 7 variables en Render, `sw.js`, desplegar e iPhone.

**Hecho cuando:**
- desde Entrar llega un correo (no en spam) con un enlace que deja poner una contraseña nueva, y después se entra con ella;
- el mismo enlace, usado otra vez o pasados 30 minutos, dice "Este enlace ya no sirve" y deja pedir otro;
- con un email que no tiene cuenta, se dice (y enlaza a Crear cuenta), y en el correo no hay ningún enlace a otra web que no sea la de la app;
- tras recuperar la contraseña, la sesión de otro navegador se ha cerrado;
- cambiar el email envía el enlace al nuevo y el aviso al actual, y hasta confirmar se sigue entrando con el actual;
- la key de Resend no aparece en el navegador ni en el repositorio.

### Fase 11 — Animaciones (D-56)
- **Reglas de movimiento** (DISENO_UI §2.4): solo `transform` y `opacity` (y las variables de blobatar), 150 a 300 ms en la interfaz, curvas y duraciones en tokens, y **con "Reducir movimiento" nada se desliza ni rebota**: las cosas aparecen directamente.
- **El avatar nace** en un paso nuevo de Bienvenida, **"Este eres tú"** (el primero; Bienvenida pasa a 4 pasos): pasan unos cuantos avatares al azar cada vez más despacio, como una ruleta, y se para en el tuyo, que se pone contento. "Otro avatar" vuelve a barajar.
- **El avatar tiene expresiones** (las de blobatar, `expression.js`): **piensa** (`thinking`) mientras el Ayudante responde o se lee un ticket, **se alegra** (`happy`) cuando algo se guarda y **se pone triste** (`sad`) cuando algo no se ha podido guardar. Vuelve solo a la normal.
- **Transiciones entre pantallas** con `document.startViewTransition`: hacia delante, la pantalla nueva entra desde la derecha; con la flecha Atrás, desde la izquierda; entre pestañas, se funde. La cabecera y la barra de pestañas no se mueven. Sin la función (navegadores viejos) o con el gesto de iOS, cambia sin más.
- **Listas y botones:** las filas nuevas entran, las borradas salen, los botones se hunden un poco al pulsarlos y el "✓" de los avisos de éxito hace un pequeño "pop".
- Pasos: 1 documentación (este cambio); 2 tokens de movimiento, botones, avisos y listas; 3 transiciones entre pantallas (`router.js`); 4 expresiones: servir `expression.js`, `ponerExpresion()` con pruebas y las reacciones del avatar de la cabecera; 5 Bienvenida "Este eres tú" con el nacimiento; 6 `sw.js`, desplegar e iPhone.

**Hecho cuando:**
- al crear una cuenta, el avatar nace en "Este eres tú" y "Otro avatar" vuelve a barajar; con "Reducir movimiento", aparece directamente;
- al guardar algo, el avatar de la cabecera se alegra; si falla, se pone triste; mientras el Ayudante responde, piensa;
- al ir hacia delante y con la flecha Atrás, la pantalla se desliza en su sentido, y con el gesto de iOS no hay dos animaciones a la vez;
- en el iPhone todo va fluido (sin tirones al pasar de pantalla) y la consola no da errores de CSP;
- con "Reducir movimiento" no se desliza ni rebota nada.

### Fase 12 — Lista de la compra (D-54)
- Lista **compartida por el hogar**, en una pestaña propia junto a Inventario. Se añade a mano (con el autocompletado de D-42) y **sola**, cuando un producto se está acabando: al 10 % o menos de su cantidad de referencia, o al quedar 1 unidad (0 si entró 1) en lo que se cuenta por unidades (al gastarlo, editarlo o con "La he cocinado"), sin repetir lo que ya está sin tachar. **Se tacha sola** cuando entra en el inventario un producto con ese nombre (a mano o con el ticket), y también a mano. "Borrar comprados".
- Detalle en D-54 (fijado el 2026-11-24): `cantidad_inicial` como referencia, mismo nombre sin palabras vacías para tachar (cambiado el 2026-11-25), cantidad opcional en cada línea y las tachadas se borran a los 7 días.

**Hecho cuando:**
- al gastar un producto por debajo del 10 % (o hasta 1 unidad) aparece solo en la lista, una sola vez, y no vuelve si lo tachas;
- al añadir al inventario un producto con ese nombre (a mano o con el ticket), la línea se tacha sola;
- dos personas del hogar ven la misma lista y no se repiten líneas aunque las añadan a la vez;
- "Borrar comprados" las quita y las de más de 7 días se borran solas.
- El Ayudante no ve la lista: darle una herramienta nueva cambiaría las herramientas del chat (D-51).

### Fase 13 — Cierre
- **Auditoría de UI/UX y accesibilidad** (hecha el 2026-11-25, `audit/report.md` y `tests/smoke.spec.ts`): sin P0 ni P1; los dos P2 y la regla `region`, arreglados en `app-v55`. P3 decididos por el autor el 2026-11-25 (`app-v57`): el foco de las ventanas de privacidad va a "Ahora no"; la barra sigue antes que el contenido con el teclado; en escritorio (desde 64em) el contenido se ensancha a 800 px.
- **Rebranding a Stockpot** (D-59, hecho y desplegado el 2026-11-25, `app-v56`, probado en el iPhone).
- **Dependencias:** express a 5.3.0 (decisión del autor) y `npm audit`: hecho el 2026-11-25, 0 vulnerabilidades.
- **Revisión de seguridad:** hecha el 2026-11-25 (§9.11), sin hallazgos altos ni medios.
- **README** en español: hecho el 2026-11-25 (`README.md`).
- **Pendientes de fases anteriores:** hecho el 2026-11-25: el tick tras un ticket real (en desarrollo, "4 productos"), el tick con "Reducir movimiento" (ahora sale ya dibujado: la marca esperaba 450 ms) y borrar `muestra-ticks.html`. Quedan para el autor: el tupper con aviso (necesita los avisos activos) y el avatar que "piensa" entrando a Ticket desde Inventario (en la prueba se entró directo a `/ticket` y, sin saber quién eres, sale el círculo, como está previsto), en el iPhone; VoiceOver; DMARC a `p=quarantine` en Cloudflare desde el 2026-12-09.

**Hecho cuando:**
- axe da 0 problemas en todas las pantallas, en claro y en oscuro, y los P3 están decididos;
- `npm audit` sin vulnerabilidades altas y express en 5.3.0;
- la revisión de seguridad no deja nada alto sin arreglar o sin una decisión D-xx;
- el README permite levantar el proyecto desde cero (Node, `.env`, Neon, migraciones, `npm.cmd run dev` y las pruebas);
- los pendientes de fases anteriores están probados o tienen fecha.

### Versión 2 — Plan de fases (D-60)
El autor eligió el 2026-11-25 qué entra y en qué orden: entran **todas** las
ideas (las de esta sección y las de la fila "Ideas v2" del lienzo de
prototipos), con **lo que no usa IA primero**, como en D-48.

| # | Idea | Qué es | Fase |
|---|---|---|---|
| V2-01 | ~~Consejos y trucos de cocina~~ | **Pasó a la versión 1** (D-48): las dudas de cocina las resuelve el chat ayudante de la fase 8 | — |
| V2-02 | **Productos de temporada** | Al cambiar de estación o al acercarse una fiesta, recomendar productos de temporada: fruta y verdura (fresas y melocotón en verano), pescado (también va por temporadas) y dulces de fiesta (turrón y panettone en Navidad) | 19 |
| V2-03 | **Importar el calendario** | Que las citas y eventos (comida de empresa, cumpleaños) aparezcan solos en el cuadrante, con la dirección privada iCal de Google Calendar | 20 |
| V2-04 | **Usar pronto** (lienzo) | En Inventario, lo que caduca antes, de todas las ubicaciones y ordenado por fecha, y la tarjeta "Hay N cosas que caducan pronto · Cocina con lo que tengo →" que abre el Ayudante | 14 |
| V2-05 | **Categorías de producto y dibujos** (lienzo) | Cada producto con su categoría (Verduras, Fruta, Carne, Pescado, Lácteos, Huevos, Otros), chips para filtrar el inventario y un dibujo por categoría | 18 |
| V2-06 | **Ayudante con contexto** (lienzo) | Arriba, "Cocinando con lo que tienes · N ingredientes" y lo que caduca; preguntas rápidas ("¿Qué hago en 20 minutos?"); tarjeta de receta con tiempo, dificultad, "Tienes los N ingredientes" y "Cocinar esta →" | 17 |
| V2-07 | **Recetario con datos y filtros** (lienzo) | Filtros "Todas / Guardadas / Puedo hacerla ya / Del Ayudante"; en cada receta, tiempo, raciones y "✓ Tienes todo" o "Falta: cebolla" | 16 |
| V2-08 | **Raciones y modo cocina** (lienzo) | En Receta, "− 2 raciones +" que escala las cantidades, la caducidad junto a cada ingrediente, los básicos de despensa (aceite, sal…) que no "faltan" y "Empezar a cocinar": los pasos de uno en uno | 14 |
| V2-09 | **Portada "Hoy" y barra de seis pestañas** (pedido por el autor el 2026-11-26) | Inicio como pantalla principal (comida y cena de hoy, usar pronto, el inventario en cifras y la lista), un botón grande "Cocina con lo que caduca" y el Ayudante como una pestaña más | 15 |

Reglas para todas las fases de la Versión 2 (D-60):
- El **paso 1** de cada fase es la documentación: se contestan sus
  "Preguntas para el paso 1" con el autor y se apuntan como una decisión
  D-xx propia (como D-54 en la fase 12). Hasta entonces, lo que dice cada
  fase es una propuesta.
- Las migraciones siguen la numeración (la siguiente es la `012`). Solo se
  corrige una migración que aún no esté en producción.
- Paquetes nuevos, solo preguntando antes y con versión fija.
- Las herramientas y las instrucciones del chat cambian **una sola vez**, en
  la fase 17 (excepción a D-51). Las demás fases no las tocan.
- Nada nuevo despierta Neon en la tarea de cada 5 minutos (D-14).
- Al cerrar cada fase: `sw.js` con su `VERSION` nueva, desplegar y probar
  en el iPhone; axe sin problemas en las pantallas nuevas, en claro y en
  oscuro, a 375 px.

### Fase 14 — Usar pronto y modo cocina (V2-04 y V2-08, sin IA; D-61)
- **Inventario** (P-04; cambiado por el autor el 2026-11-26): dos chips,
  **"Todo · N"** (lo último que ha entrado, arriba) y **"Usar pronto · N"**.
  Dentro de "Todo", un **icono de filtrar** abre un menú con Nevera,
  Despensa y Congelador, en casillas: se pueden elegir varias, y lo filtrado
  sale debajo ("Nevera ✗") para quitarlo de un toque.
- **Usar pronto**: los productos y los tuppers de toda la casa que están
  caducados o caducan en 3 días o menos (el corte de `avisoCaducidad()`),
  lo más urgente primero, con su ubicación y la etiqueta "Tupper". En
  "Todo · N" los tuppers siguen en su sección, arriba.
- **Tarjeta "Cocina con lo que tengo"** debajo de la lista si hay algo que
  usar pronto: abre el Ayudante con la pregunta escrita, **sin enviarla**
  (en la fase 15 pasa a ser el botón grande de Inicio, D-62).
- **Receta** (P-11): "− N raciones +" si la receta tiene raciones, que
  escala las cantidades y lo que descuenta "La he cocinado"; la caducidad
  junto a los ingredientes que caducan pronto; los **básicos de despensa**
  (lista fija) que no tienes no cuentan como "te falta".
- **Modo cocina** (P-31, `/receta/:id/cocinando`): un paso cada vez, la
  pantalla encendida con Screen Wake Lock (en la app instalada del iPhone
  desde iOS 18.4) y el último paso lleva a "La he cocinado".
- Sin cambios en la API ni migraciones.
- Pasos: 1 documentación (D-61, P-04, P-11, P-12 y P-31; hecho el
  2026-11-25); 2 `compartido/`: `usarPronto()`, `escalarIngredientes()` y
  `BASICOS_DESPENSA` con `esBasico()`, con pruebas (hecho el 2026-11-26:
  también `esPronto()` y `DIAS_USAR_PRONTO`, que usa `avisoCaducidad()`); 3 Inventario: "Todo",
  el filtro por ubicación, "Usar pronto", la tarjeta y la pregunta escrita en el Ayudante
  (hecho el 2026-11-26: también `vistaInventario.js` para volver a la vista
  de la que venías); 4 Receta: raciones, caducidad, básicos y el pie nuevo, y "La he cocinado"
  con las raciones (hecho el 2026-11-26, menos el pie, que va con el paso 5;
  también en el Plan del día y en las tarjetas del Ayudante, que usan
  `crearVistaReceta()`); 5 Modo cocina con Wake Lock y el pie nuevo de Receta (hecho el 2026-11-26:
  `pantallas/cocinando.js` y `alSalir` en la Vista del router para soltar la
  pantalla encendida; Wake Lock sin probar: el panel de Claude no lo deja);
  paso 6 hecho el 2026-11-26 salvo el iPhone: `sw.js` en `app-v58`, axe con
  0 fallos en Inventario (Todo, Usar pronto, filtrado y con el menú
  abierto), Receta, Modo cocina y La he cocinado, en claro y en oscuro, a
  375 px (Playwright con la sesión de Ana, como en la fase 13), y la receta
  de prueba borrada; **aprobada el 2026-11-28** tras probarla en el iPhone
  con `app-v59` (en `app-v58`, el menú del filtro se cerraba al tocar el
  texto de una casilla, porque el foco subía a la pantalla); 6 `sw.js` (con el archivo
  nuevo en `ARCHIVOS`), desplegar e iPhone.

**Hecho cuando:**
- Inventario se abre en "Todo", con lo último que ha entrado arriba;
  "Usar pronto · N" cuenta y enseña lo caducado y lo que caduca en 3 días o
  menos (productos y tuppers) de toda la casa, lo más urgente primero;
- el filtro de "Todo" deja elegir varias ubicaciones, se ve debajo y se
  quita de un toque; con una sola, "+ Producto" llega con ella elegida;
- "Atrás" desde un producto vuelve a la misma vista y al mismo filtro;
- la tarjeta sale solo si hay algo que usar pronto y abre el Ayudante con
  la pregunta escrita, sin enviarla ni gastar cuota;
- al pasar una receta de 2 a 4 raciones, las cantidades se doblan en
  Receta y en "La he cocinado", y se descuenta eso;
- el aceite y la sal que no tienes no salen como "te falta" (tampoco en el
  Plan del día ni en las tarjetas del Ayudante);
- el modo cocina pasa los pasos de uno en uno, el último lleva a "La he
  cocinado", "Atrás" vuelve a la receta y en el iPhone la pantalla no se
  apaga mientras está abierto;
- con "Reducir movimiento" no se desliza nada; axe sin problemas en P-04,
  P-11 y P-31, en claro y en oscuro, a 375 px.

### Fase 15 — Portada "Hoy" y barra de seis pestañas (D-62)
- **Inicio** (P-32, `/`, pestaña nueva) es la pantalla principal: saludo con
  tu nombre y la fecha, y cuatro bloques, en este orden:
  - **Hoy comes**: la comida y la cena de hoy del cuadrante, con "Tienes
    todo" o lo que falta; si un hueco está vacío, "Elegir" (P-14).
  - **Usar pronto**: las 3 cosas más urgentes de `usarPronto()` con su
    etiqueta, y "Ver las N" si hay más (`/inventario?filtro=pronto`); si no
    hay nada, "Nada caduca pronto".
  - **Inventario**, compacto: cuántas cosas hay en Nevera, Despensa y
    Congelador (cada cifra abre el inventario con ese filtro), "Ver todo el
    inventario" y un **"+"** que abre Nuevo producto.
  - **Lista de la compra**: "N cosas por comprar", que abre la Lista.
- **Botón grande "Cocina con lo que caduca · N"**, flotando sobre la barra,
  solo en Inicio y solo si hay algo que usar pronto: abre el Ayudante con la
  pregunta escrita, sin enviarla. **Se quita la tarjeta** del final del
  Inventario (D-61).
- **El inventario completo pasa a `/inventario`**, con los mismos filtros, y
  tiene su pestaña. Cambian `urlVuelta()` y los enlaces y "Atrás" que iban a
  `/` para ir al inventario. Los avisos push no cambian.
- **Barra con seis pestañas** dentro de la píldora flotante de D-59:
  Inicio, Inventario, Lista, Recetas, Semana y **Ayudante**, que deja de ser
  un botón redondo aparte. La activa enseña su nombre solo desde 390 px; por
  debajo, las seis son iconos iguales y la activa se distingue por la
  pastilla marino (el nombre sigue en la página para el lector). Desde 48em,
  la barra lateral de D-27 con las seis.
- Sin cambios en la API ni migraciones: Inicio usa
  `cargarInventarioCompleto()`, `GET /api/plan/:fecha` y `GET /api/lista`.
- Preguntas para el paso 1: contestadas por el autor el 2026-11-26 (D-62).
- Pasos: 1 documentación (D-62, P-32, la barra y las rutas en DISENO_UI;
  hecho el 2026-11-26); 2 router y rutas (`/` → Inicio, `/inventario`, la
  pestaña marcada, `urlVuelta()`) y la barra de seis pestañas con su CSS; 3
  pantalla Inicio con sus bloques (2 y 3 juntos, a petición del autor;
  hechos el 2026-11-28: `pantallas/inicio.js`, `tituloVisible` en la Vista
  del router para "Hola, Ana" con el h1 "Inicio" para el lector,
  `ingredientesQueFaltan()` en `compartido/cocina.js`, que usan también la
  receta y Plan del día, y los enlaces de producto, tupper y ticket a
  `/inventario`; axe con 0 fallos en Inicio e Inventario, claro y oscuro, a
  375 px); 4 el botón grande y quitar la tarjeta del Inventario (hecho el
  2026-11-28: el botón va en el pie de Inicio, que ahí es transparente y
  deja pasar los toques; `preguntaCocinar()` pasa a `inicio.js`; axe con 0
  fallos); 5 `sw.js`, desplegar e iPhone (hecho el 2026-11-28 con
  `app-v61`; al probarlo, el autor eligió dar el color de fondo al hueco de
  la barra y al pie de Inicio, porque se veía la página por detrás).
  **Aprobada el 2026-11-28.**

**Hecho cuando:**
- al abrir la app sale Inicio con la comida y la cena de hoy, lo que caduca
  pronto, el inventario en cifras y lo que falta comprar;
- cada bloque lleva a su pantalla: la cifra de la Nevera abre el inventario
  filtrado por la Nevera, y el "+" abre Nuevo producto;
- el botón grande solo sale si algo caduca pronto, y deja la pregunta
  escrita en el Ayudante sin enviarla ni gastar cuota;
- la barra tiene seis pestañas; a 375 px cada icono mide al menos 44 px y
  la activa no enseña su nombre (el lector sí lo lee); desde 390 px, sí;
- un aviso del tupper o del plan sigue abriendo su pantalla, y "Atrás"
  desde un producto vuelve a `/inventario` con su filtro;
- axe sin problemas en Inicio e Inventario, en claro y en oscuro, a 375 px.

### Fase 16 — Recetario con datos y filtros (V2-07, sin IA; D-63)
- `012_recetas_datos.sql`: en `recetas`, `minutos` (opcional, 1 a 600),
  `dificultad` (opcional: `facil`, `media` o `dificil`), `origen`
  (`manual` o `ayudante`; las que ya existen, `manual`, salvo las que
  `tarjetas_chat` dice que se guardaron desde el chat) y `favorita`
  (booleano de la casa, `false` al empezar).
- Formulario de receta (P-20) con el tiempo (en minutos) y la dificultad
  ("Sin indicar", Fácil, Media, Difícil); `validarReceta()` los valida en
  los dos lados (D-40).
- Recetas (P-09): una fila de chips que se desliza de lado, "Todas · N",
  "Favoritas · N", "Puedo hacerla ya · N" y "Del Ayudante · N"
  (`?filtro=favoritas|puedo|ayudante`), y a la derecha, fijo, un icono de
  ordenar con Recientes, Más rápidas y A-Z (`?orden=rapidas|az`; sin
  tiempo, al final). Cada receta, con su tiempo, dificultad y raciones, y
  "Tienes todo" o "Falta: cebolla y ajo" ("Faltan 4 ingredientes" si son
  más de 2), con `ingredientesQueFaltan()` (sin los básicos, fase 14).
- Receta (P-11): una estrella en la cabecera (`aria-pressed`, "Favorita")
  y "25 min · Fácil · Para 4 personas" bajo el nombre.
- Lo que se guarda desde una tarjeta del Ayudante lleva `origen =
  'ayudante'`: lo pone el servidor al guardarla, sin cambiar las
  herramientas (el tiempo y la dificultad que proponga la IA llegan en la
  fase 17).
- Preguntas para el paso 1: contestadas por el autor el 2026-11-28 (D-63).
- Pasos: 1 documentación (D-63, P-09, P-11 y P-20; hecho el 2026-11-28); 2
  `012_recetas_datos.sql` y `compartido/` con pruebas (hecho el 2026-11-28:
  `MIN_MINUTOS`/`MAX_MINUTOS`, `DIFICULTADES` y `ETIQUETAS_DIFICULTAD` en
  constantes, `validarReceta()` con `minutos` y `dificultad`,
  `textoMinutos()` en `formato.js`; 282 pruebas; la migración, aplicada solo
  en desarrollo y comprobada en una transacción deshecha); 3 API
  (`/api/recetas` con los datos nuevos y los ingredientes, `PATCH
  /api/recetas/:id/favorita` y guardar tarjeta; hecho el 2026-11-28:
  `listarRecetas()` con ingredientes y datos nuevos, `marcarFavorita()` y su
  `PATCH`, `insertarReceta(…, origen)` con 'ayudante' al guardar una
  tarjeta; probado contra el servidor con Ana y Dani);
  4 formulario, lista y detalle (hecho el 2026-11-28: `pantallas/recetas.js`
  reescrita, `partesReceta()` en `formato.js`, `crearMenuFiltro()` con
  `unica` (radios) para el orden, iconos `estrella` y `ordenar`, la estrella
  en `receta.js` (cambia al momento y vuelve atrás si falla) y "40 min ·
  Fácil" en `crearVistaReceta()`, que también se ve en el Plan del día;
  axe con 0 fallos en Recetas, el menú de orden, Receta y el formulario,
  claro y oscuro, a 375 px); 5 `sw.js`, desplegar e iPhone (hecho el
  2026-11-28 con `app-v62` y la migración 012 en producción).
  **Aprobada el 2026-11-28.**

**Hecho cuando:**
- se crea a mano una receta de 20 minutos y "Fácil", y se ve en la lista y
  en su detalle;
- la estrella de una receta la pone en "Favoritas" para toda la casa, y
  "Más rápidas" ordena por el tiempo;
- "Puedo hacerla ya" solo enseña las recetas en las que tienes todo, y
  cambia al gastar un ingrediente;
- "Del Ayudante" enseña las guardadas desde una tarjeta del chat;
- las recetas de antes siguen funcionando sin tiempo ni dificultad;
- la migración está aplicada en producción sin perder recetas.

### Fase 17 — Ayudante con contexto (V2-06, con IA; D-64)
- **Cabecera de contexto** arriba en el Ayudante (P-21), sin IA:
  "Cocinando con lo que tienes · N ingredientes" (productos con cantidad y
  tuppers de toda la casa) y una fila de chips que se desliza con lo que
  caduca antes (`usarPronto()`, hasta 5). Tocar un chip **escribe** "¿Qué
  puedo cocinar con espinacas?" en el cuadro, sin enviarla.
- **Preguntas rápidas**: una fila de chips que se desliza, **encima del
  cuadro de texto** y siempre a mano: "¿Qué hago en 20 minutos?", "Cocina
  con lo que caduca", "Una cena ligera" y "Planifica mi semana". Cada una
  **se envía** como un mensaje normal (gasta uno de la cuota). Los 3
  ejemplos del estado vacío, que solo escribían, se quitan.
- `proponer_receta` añade `minutos` (1 a 600 o null) y `dificultad`
  (`facil`, `media`, `dificil` o null), los de la fase 16; `leer_recetas`
  devuelve también los minutos, la dificultad y si es favorita. La tarjeta
  enseña "40 min · Fácil", las raciones, "Tienes los N ingredientes" (o lo
  que falta, calculado en el navegador) y **"Cocinar esta →"**, que la
  guarda (`origen = 'ayudante'`) y abre el modo cocina (P-31); "Guardar
  receta" y "Descartar" siguen.
- **Excepción a D-51, una sola vez:** cambian las herramientas (las
  instrucciones, no). Las conversaciones abiertas **siguen**: su siguiente
  mensaje no aprovecha la caché una vez, como con D-59.
- Probar en desarrollo gasta cuota y céntimos: preguntando antes; al
  acabar, `aviso_chat_aceptado_en = NULL` y borrar `uso_ia`.
- Preguntas para el paso 1: contestadas por el autor el 2026-11-28 (D-64).
- Pasos: 1 documentación (D-64 y P-21; hecho el 2026-11-28); 2 las
  herramientas y su validación con pruebas (hecho el 2026-11-28:
  `proponer_receta` con `minutos` y `dificultad` como `oNulo()`,
  `leer_recetas` y `resumirRecetas()` con minutos, dificultad y favorita;
  `validarPropuestaReceta()` ya los validaba con `validarReceta()`, y una
  tarjeta de antes del cambio, sin ellos, sigue valiendo; 287 pruebas); 3
  cabecera, preguntas rápidas y tarjeta (hecho el 2026-11-28: en
  `ayudante.js`, `pintarContexto()` con los chips sin repetir nombres y
  `PREGUNTAS_RAPIDAS` en `.fila-chips` (`enviar(texto, { desdeArea: false
  })`: no borra lo que estabas escribiendo); en `tarjetaReceta.js`, "40 min ·
  Fácil" fuera del plegado, "Tienes los N ingredientes" y "Cocinar esta →",
  que guarda y navega a `/receta/:id/cocinando`; `.pie__interior > *` con
  `min-width: 0`; probado sin gastar IA interceptando
  `/api/chat/mensajes`; axe 0 en claro y oscuro); 4 probar el "Hecho
  cuando" con IA (hecho el 2026-11-28: el primer mensaje en la conversación
  de Ana del 18 de noviembre dio 400 por el razonamiento atado a las
  instrucciones y herramientas de entonces; con `drop_block` (cambio de
  D-64), la pregunta rápida respondió en 13 s con una tarjeta "20 min ·
  Fácil · Tienes los 5 ingredientes", la receta guardada llevó 20, `facil`
  y `origen = 'ayudante'`, y en la red no salieron ni la key ni el
  razonamiento; 2 mensajes gastados, `uso_ia` de hoy borrado y aviso a NULL);
  5 desplegado el 2026-11-28 (`app-v63`). **Aprobada el 2026-11-28.** 3 cabecera, preguntas rápidas y tarjeta; 4 probar el "Hecho
  cuando" en desarrollo (gasta IA, preguntando antes); 5 `sw.js`, desplegar
  e iPhone.

**Hecho cuando:**
- la cabecera dice cuántos ingredientes hay y qué caduca, sin gastar IA;
- una pregunta rápida envía un mensaje y gasta uno de la cuota;
- la tarjeta de receta enseña el tiempo y la dificultad, y al guardarla la
  receta los lleva, con `origen = 'ayudante'`;
- una conversación empezada antes del cambio sigue respondiendo, sin error;
- en la pestaña Red no aparecen la key ni el razonamiento.

### Fase 18 — Categorías de producto y dibujos (V2-05; D-65)
- **10 categorías** (`CATEGORIAS_PRODUCTO`, lista propia, no los grupos del
  cuadrante): Verduras, Fruta, Carne, Pescado, Lácteos, Huevos, Legumbres,
  Pasta y arroz, Despensa y Otros.
- `013_categorias.js` (la primera migración en JS, cambio de D-65): `productos.categoria` y `lista_compra.categoria`
  (`NOT NULL`, `'otros'` por defecto); lo que ya existe se rellena por el
  nombre y, si no encaja, "Otros".
- `categoriaPorNombre()` en `compartido/`: la lista fija de D-42
  (`ALIMENTOS_COMUNES`) pasa a llevar su categoría, y unas palabras clave
  ("pollo", "leche", "queso"…) cubren el resto; si no, "Otros". El
  historial del hogar manda: un nombre que ya usó la casa recuerda su
  categoría (`GET /api/productos/nombres` la devuelve).
- Nuevo / editar producto (P-05): chips de categoría (**siempre una**), que
  se elige sola al escribir el nombre mientras no la toques. En el ticket
  (P-08), cada línea con su categoría propuesta igual (el prompt no cambia)
  y un `<select>` para cambiarla.
- Inventario (P-04): un **dibujo** de su categoría en cada fila (y en las de
  Inicio); el menú del filtro gana un grupo "Categoría" (casillas, varias a
  la vez, `?categoria=`), que se combina con la ubicación y también vale en
  "Usar pronto". Los tuppers no tienen categoría: llevan su propio dibujo y
  no salen al filtrar por categoría.
- Lista de la compra (P-30): lo que falta por comprar, **agrupado por
  categoría** (el orden de la lista, con su dibujo); lo comprado, abajo
  como ahora. Las líneas guardan su categoría: la del producto si se añade
  sola; si no, la del historial o `categoriaPorNombre()`.
- Las herramientas del chat no cambian (D-64).
- Preguntas para el paso 1: contestadas por el autor el 2026-11-28 (D-65);
  los dibujos, aprobados en una muestra el mismo día.
- Pasos: 1 documentación (D-65, P-04, P-05, P-08, P-30 y los dibujos;
  hecho el 2026-11-28); 2 `013_categorias` y `compartido/` con pruebas (hecho
  el 2026-11-29: `CATEGORIAS_PRODUCTO` y `ETIQUETAS_CATEGORIA`,
  `ALIMENTOS_POR_CATEGORIA` (la lista fija, ya con su categoría),
  `categoriaPorNombre()` en `compartido/categorias.js` (el nombre entero de
  la lista y si no la primera palabra conocida, en singular),
  `validarProducto()` con `categoria` (si no llega, la del nombre),
  `migrar.js` con migraciones `.js` y `013_categorias.js`, aplicada solo en
  desarrollo: los 11 productos de Ana bien clasificados; 299 pruebas); 3 API
  (hecho el 2026-11-29: `categoria` en `COLUMNAS` y `aProducto()`, en el
  alta, la edición y el lote; `sugerirNombres()` la devuelve; la Lista la
  guarda con `categoriaDeLinea()` (historial o nombre) y `anadirSola()`
  con la del producto, también desde "La he cocinado"; probado contra el
  servidor con Ana y borrado); 4 formulario, ticket, Inventario, Lista y
  dibujos (hecho el 2026-11-29: `componentes/dibujos.js` con
  `crearDibujo()`, `crearFila({ dibujo })` en Inventario e Inicio;
  `crearMenuFiltro()` pasa a **grupos** (`{ clave, leyenda, opciones,
  elegidas, unica?, dosColumnas? }`, `mostrarGrupo()`), con Ubicación y
  Categoría en el Inventario y el orden de Recetas como un grupo `unica`;
  `vistaInventario.js` con `?categoria=` y `urlVuelta(ubicacion,
  categoria)`; chips de categoría en el formulario, que siguen al nombre o
  a la sugerencia del historial hasta que pulses uno; un `<select>` en cada
  línea del ticket (ahí, solo por el nombre: el historial pediría una
  consulta por línea); la Lista agrupada con un `h2` y su dibujo por
  categoría; `sw.js` en `app-v64`; axe con 0 fallos en Inventario, su menú,
  "Usar pronto" filtrado, Inicio, Nuevo producto y la Lista, claro y
  oscuro, a 375 px); 5 desplegado el 2026-11-29 (`app-v64`, con
  `013_categorias.js`). **Aprobada el 2026-11-29.**

**Hecho cuando:**
- al escribir "Espinacas" se propone Verduras, y un nombre que el hogar ya
  usó recuerda su categoría;
- el filtro "Carne" solo enseña carne, y se combina con la ubicación y con
  "Usar pronto";
- la Lista de la compra sale agrupada por categoría;
- tras la migración, todos los productos que había tienen categoría;
- un ticket guarda sus productos con categoría;
- los dibujos tienen contraste en claro y en oscuro, y el lector no los
  lee.

### Fase 19 — Productos de temporada (V2-02, sin IA; D-66)
- `compartido/temporada.js`, una **lista fija** sin IA ni red:
  - fruta y verdura por mes, del calendario del Ministerio de Agricultura
    (MAPA);
  - pescado por mes, de dos calendarios de divulgación contrastados (no hay
    uno oficial); las fuentes, en un comentario del archivo;
  - los **momentos**: tres fiestas (Navidad y Reyes, Semana Santa, Todos los
    Santos), con sus dulces y productos, que salen **21 días antes** del día
    de la fiesta; el resto del año, la estación (primavera de marzo a mayo,
    verano de junio a agosto, otoño de septiembre a noviembre, invierno de
    diciembre a febrero);
  - Semana Santa cambia cada año: la fecha de Pascua se calcula con su
    algoritmo (el "anónimo gregoriano"), sin librerías y con pruebas;
  - las **recetas típicas** de cada momento (de 2 a 4: gazpacho andaluz en
    verano, roscón de Reyes en Navidad…), escritas con ingredientes, pasos,
    tiempo, dificultad y raciones, en el mismo formato que `validarReceta()`.
- **Fotos reales** (no ilustraciones), de Unsplash y Pexels, cuyas licencias
  dejan usarlas gratis sin pedir permiso. Son 30: una por momento (7), la
  del banner de productos y una por receta típica (22; el banner del
  recetario usa la de la primera receta del momento). Recortadas a 2:1 y en WebP de
  600 y 1200 px de ancho, con un script de desarrollo que usa **sharp**
  (`devDependencies`, versión fija, se instala en el paso 3 preguntando).
  Van en `web/img/temporada/`; los créditos (autor, enlace y licencia de
  cada foto), en `docs/creditos-fotos.md`.
- Sin red: las 8 fotos de los momentos y del banner de productos van en `ARCHIVOS` de
  `sw.js`; las de las recetas se guardan en la caché la primera vez que se
  ven. Si no hay foto, se ve un fondo de color.
- **Inicio (P-32): tarjeta "Productos de temporada"** con la foto del
  momento y el texto debajo ("Navidad y Reyes · diciembre"). Lleva a
  **Temporada** (P-33, `/temporada`), con dos banners con foto:
  "Productos de temporada" (P-34, `/temporada/productos`) y "Recetario
  típico" (P-35, `/temporada/recetas` y `/temporada/recetas/:clave`).
- P-34: los productos agrupados (dulces de la fiesta, fruta, verdura y
  pescado), cada fila con su dibujo de categoría (D-65) y "En casa", "En la
  lista" o "+ Lista" (apunta sin repetir, D-54).
- P-35: la receta típica se ve como una receta (con "Tienes N de M") y lleva
  "Guardar en mi recetario" (la copia con `POST /api/recetas`, origen
  `manual`; si ya hay una con el mismo nombre, el botón lleva a ella) y
  "Adaptarla con el Ayudante" (escribe la pregunta sin enviarla, como "Usar
  pronto", D-61).
- **Ayudante:** `bloqueFecha()` añade "De temporada: …" (los productos del
  mes y la fiesta, si está cerca) dentro del bloque de la fecha que ya va en
  cada mensaje. Las instrucciones y las herramientas no cambian (D-51), así
  que no se pierde la caché.
- Preguntas para el paso 1: contestadas por el autor el 2026-11-30 (D-66).
- Pasos: 1 documentación (D-66, P-32, P-33, P-34 y P-35; hecho el
  2026-11-30); 2 `temporada.js` con pruebas (meses, Pascua, momentos y
  recetas típicas; hecho el 2026-11-30: los calendarios del MAPA de 2017
  (los PDFs de fruta y hortalizas, leídos a mano) como 12 letras por
  producto, "X" mayor y "x" menor comercialización; solo cuenta "X", y lo
  que tiene "X" los 12 meses (tomate, plátano…) no es de temporada; el
  pescado, lo que coincide en Bacalalo (2026) y Casacochecurro (2023): en
  noviembre, ninguno; `fechaDePascua()` (anónimo gregoriano),
  `momentoDe()` (el día de Semana Santa es el Domingo de Ramos),
  `textoCuando()` y `productosDeTemporada()`; las 22 recetas en
  `compartido/recetasTipicas.js`, que pasan `validarReceta()`; palabras
  nuevas en `categoriaPorNombre()` (caqui, besugo, jurel, turrón…);
  `MESES` exportado de `plan.js`; 318 pruebas); 3 fotos (hecho el
  2026-11-30: el autor eligió las 30 en una galería con 2 o 3 candidatas
  por foto, buscadas solo entre las de licencia libre; las originales, en
  `fotos-originales/<clave>.jpg` (en `.gitignore`); **sharp 0.35.5** en
  `devDependencies` y `herramientas/fotos.js` (`npm run fotos`): recorte
  2:1 automático (`sharp.strategy.attention`) salvo cuatro con encuadre a
  mano (`ENCUADRES`: Semana Santa, salmorejo, roscón y panellets) y WebP
  de calidad 75 en `web/img/temporada/`, 3,1 MB las 60; el nombre de
  archivo es la clave del momento o de la receta; los créditos, en
  `docs/creditos-fotos.md`. Sin foto de verdad de cardo ni de panellets:
  van una de alcachofas y otra de dulces parecidos, elegidas por el autor) (elegirlas
  con el autor, el script con sharp y los créditos); 4 pantallas (tarjeta,
  Temporada, productos, recetario típico, "Guardar" y "Adaptarla"); 5
  Ayudante (`bloqueFecha()`); 6 `sw.js`, desplegar e iPhone. Paso 4 hecho
  el 2026-11-30: `componentes/tarjetaFoto.js` (`crearFoto()` con `srcset`
  de 600 y 1200 y `sizes`, `alt=""`, y si falla se quita y queda el fondo;
  `crearTarjetaFoto()`, la tarjeta entera es el enlace con un `h2`), la
  tarjeta en Inicio entre "Hoy comes" y "Usar pronto", `pantallas/
  temporada.js`, `productosTemporada.js` (inventario y lista con
  `allSettled`; "En casa", "En la lista" o "+ Lista", que se cambia por "En
  la lista" con el foco en él), `recetarioTipico.js` y `recetaTipica.js`
  (`crearVistaReceta()` con raciones; "Ver en mi recetario" si ya hay una
  con el mismo `claveNombre()`; "Adaptarla" con `tomarMensaje()`); las
  rutas, con `Object.hasOwn(RECETAS_TIPICAS, clave)`; `sw.js` en `app-v65`
  con las 16 fotos de momentos y banner en `ARCHIVOS` y `guardarFoto()`
  para las demás. Probado con Ana (axe 0 en claro y oscuro, "+ Lista" y
  "Guardar" con los datos borrados después); sin probar aún, la caché sin
  red (en la prueba el SW está bloqueado). Paso 5 hecho el 2026-11-30:
  `textoTemporada(fecha)` en `temporada.js` (la fiesta si está cerca,
  "Navidad en 9 días: turrón…"; lo del mes, con "ninguno" si no hay; y las
  recetas típicas; unas 80 palabras; la elección del autor: productos y
  recetas) y `bloqueFecha()` lo añade dentro de `<hoy>…</hoy>`; las
  instrucciones y las herramientas no cambian; 320 pruebas. Paso 6:
  desplegado el 2026-11-30 (`app-v65`, `1be1b7d` en `main`, sin
  migraciones). **Aprobada el 2026-12-02.**

**Hecho cuando:**
- en noviembre salen los productos de noviembre de la fuente, y desde el 4
  de diciembre, Navidad con sus dulces y sus recetas;
- Semana Santa de 2027 y 2028 cae en su fecha (pruebas);
- funciona sin red, con las fotos de los momentos;
- "+ Lista" apunta el producto sin repetirlo (D-54);
- "Guardar en mi recetario" no copia dos veces la misma receta;
- el Ayudante sabe qué está de temporada sin que cambien sus instrucciones;
- todas las fotos tienen su autor y su licencia en los créditos.

### Fase 20 — Importar el calendario (V2-03; D-67)
- **Un calendario por casa** (el cuadrante es de la casa): la **dirección
  iCal privada** de Google Calendar se pega en Perfil › Hogar (P-24); la
  puede poner, cambiar o quitar cualquiera de la casa.
- **Cifrada** en la base de datos con AES-256-GCM (`node:crypto`, sin
  paquetes) y la clave en la variable de entorno `CLAVE_CALENDARIO` (32
  bytes en base64; en `.env` y en Render, ANTES del push: `config.js` no
  arranca sin ella). Nunca vuelve al navegador ni sale en los logs
  (SEC-09): la API solo dice si hay calendario.
- `014_calendario.sql`:
  - `calendarios_hogar` (una fila por casa: la dirección cifrada,
    `sincronizado_en` y el último error, sin la dirección);
  - en `hogares`, las **franjas** de la comida y la cena (`comida_desde`,
    `comida_hasta`, `cena_desde`, `cena_hasta`; por defecto 13:00–16:00 y
    20:00–23:00), que se eligen en P-24;
  - en `cuadrante`, `evento_uid` (NULL si no es importado): el UID del
    evento y la fecha de esa vez, para reconocerlo al sincronizar.
- **Lectura:** **ical.js** (de Mozilla, sin dependencias, MPL-2.0; versión
  fija, se instala en el paso 2 preguntando): eventos sueltos y los que se
  repiten (RRULE, con sus excepciones), en la zona horaria de la casa.
  Los de día entero no cuentan. Un evento llena la comida o la cena si
  **pisa su franja**.
- **El hueco:** "Fuera de casa" con el título del evento como nota (D-50:
  no avisa la víspera ni cuenta en el equilibrio), **sin pisar** un hueco
  que ya tenga algo, y marcado como importado ("Del calendario" en P-13 y
  P-15). Si dos eventos caen en el mismo hueco, va el que empieza antes.
- **Cambios en Google:** al sincronizar, lo importado que ya no está se
  quita y lo que cambió de título o de hora se mueve. Lo que la persona
  toca en la app (editar o vaciar el hueco) deja de ser importado
  (`evento_uid = NULL`) y ya no se toca nunca.
- **Cuándo:** al abrir Semana (P-13), si han pasado más de 30 minutos desde
  la última vez (lo decide el servidor), desde hoy hasta **8 semanas**
  adelante; y "Sincronizar ahora" en P-24. Nunca en la tarea de cada 5
  minutos (D-14).
- **Al pegarla**, la leo una vez: si no es una dirección
  `https://calendar.google.com/calendar/ical/…/basic.ics`, 400 sin
  pedirla; si Google no responde o no es un calendario, no se guarda.
  Si va bien: "Calendario conectado: 12 eventos en las próximas 8
  semanas".
- **SSRF (§9.8):** solo `calendar.google.com` por HTTPS, sin seguir
  redirecciones, 10 s y 2 MB como mucho.
- **Quitar el calendario** borra la dirección y los huecos importados de
  hoy en adelante que nadie ha tocado; los pasados se quedan.
- `/privacidad` (P-18) dice qué se guarda (la dirección cifrada y los
  títulos de los eventos que caen en la comida o la cena) y para qué.
- Preguntas para el paso 1: contestadas por el autor el 2026-12-02 (D-67).
- Pasos: 1 documentación (D-67, P-13, P-15, P-18 y P-24); 2
  `014_calendario.sql`, el cifrado y la lectura del iCal con pruebas (con
  ical.js); 3 API (guardar, quitar, sincronizar y las franjas); 4 Perfil ›
  Hogar y Semana; 5 `/privacidad`, `sw.js`, `CLAVE_CALENDARIO` en Render,
  desplegar e iPhone. Paso 2 hecho el 2026-12-02: **ical.js 2.2.1** en
  `dependencies`; `CLAVE_CALENDARIO` obligatoria en `config.js` (32 bytes;
  la de desarrollo, en `.env`) y en `.env.ejemplo`; `014_calendario.sql`,
  aplicada solo en desarrollo y comprobada (sus CHECK de franja y de
  importado); `server/cifrado.js` (IV nuevo cada vez, etiqueta de GCM y el
  contexto "calendario:<hogarId>" como datos adicionales, para que el
  cifrado de una casa no sirva en otra); `servicios/leerCalendario.js`
  (`citasEnFranjas()`: agrupa por UID, `relateException()` para las veces
  cambiadas, recorre las reglas con tope de 20000 y salta de largo las de
  hace más de dos días; un viaje de varios días llena cada día); 15
  pruebas en `calendario.test.js`, 335 en total. Paso 3 hecho el
  2026-12-02: `validarDireccionCalendario()` (compartido) y
  `validarFranjas()` (`horas.js`); `pedirCalendario.js` (SSRF),
  `calendarios.js` (`conectar()`, `quitar()`, `sincronizar()` con el turno
  reservado por un `UPDATE … RETURNING`, `aplicar()` en TX y
  `sincronizarPronto()`), las cuatro rutas de `/api/hogar/calendario` con
  dos límites nuevos, las franjas en `PATCH /api/hogar` y en `GET /api/yo`,
  y en `plan.js` `delCalendario`, `evento_uid = NULL` al editar y la fila
  vacía al vaciar lo importado; `CALENDARIO_PRUEBAS_ORIGEN` (solo en
  desarrollo y solo 127.0.0.1). Probado contra el servidor con Ana y un
  `.ics` servido en local: todo el "Hecho cuando" menos el iPhone, la
  dirección cifrada en la base de datos y fuera de las respuestas y de los
  registros, y Ana como estaba; 339 pruebas. Paso 4 hecho el 2026-12-02:
  `componentes/seccionCalendario.js` en Perfil › Hogar (conectar con
  "Comprobando…" y el error del servidor en el campo, "Dónde la encuentro",
  conectado con `textoHace()` y el motivo si falló, "Sincronizar ahora"
  con `textoCambios()`, "Quitar" con confirmación y el foco al campo, y las
  horas de comer con `validarFranjas()`); Semana sincroniza al abrir con
  `api.postSinAviso()` y se repinta sin "Cargando…" si hay cambios; "Del
  calendario" en el hueco (`hueco.js`) y en P-15; `sw.js` en `app-v66`.
  Probado con Ana y el `.ics` local (axe 0 en claro y oscuro en Hogar,
  Semana y Plan del día; el avatar no reacciona al abrir Semana); Ana como
  estaba. Paso 5: Privacidad y desplegado el 2026-12-02 (`app-v66`,
  `9a763bf` en `main`, con `014_calendario.sql` y `CLAVE_CALENDARIO` en
  Render). **Aprobada el 2026-12-02.**

**Hecho cuando:**
- al pegar la dirección y abrir Semana, la "Comida de empresa" del jueves
  sale en su hueco como "Fuera de casa", y un hueco que ya tenía algo no
  cambia;
- un evento que se repite cada semana sale todas las semanas;
- si el evento se borra o cambia de hora en Google, el hueco se quita o se
  mueve; si lo había tocado en la app, no;
- con una dirección que no es de Google Calendar → 400, sin pedirla;
- la dirección no aparece en ninguna respuesta de la API, ni en los logs,
  ni sin cifrar en la base de datos;
- "Quitar el calendario" la borra, con los huecos importados que no se
  habían tocado.

### Fase 21 — Cierre de la Versión 2
- axe sin problemas en todas las pantallas, en claro y en oscuro, a 375 px;
  `npm audit`; revisión de seguridad de lo nuevo (sobre todo el
  calendario); README y `CLAUDE.md` al día; probar todo en el iPhone.
- Decidido con el autor el 2026-12-02: lo hace Claude y lo explica; la
  revisión, de toda la Versión 2 (§9.12); `CLAUDE.md` resumido (la historia
  de cada paso ya está aquí y en `git log`); las pruebas del iPhone, en
  `docs/pruebas-version-2.md` con casillas.
- Hecho el 2026-12-02: `npm audit` (0), axe en todas las pantallas (0),
  revisión §9.12 con dos hallazgos medios del calendario arreglados (zonas
  horarias compartidas y tope de CPU) y uno bajo (errores raros → 
  `NO_ES_CALENDARIO`), 341 pruebas, README al día y
  `docs/pruebas-version-2.md`. Arreglos desplegados el 2026-12-02
  (`2c64de1`). El 2026-12-03 el autor probó las fases 14 a 20 en el iPhone
  con `app-v66` y dio el "ok" a todas (las casillas, marcadas en
  `docs/pruebas-version-2.md`). **Aprobada el 2026-12-03: Versión 2
  cerrada.**

**Hecho cuando:**
- axe da 0 problemas y `npm audit` no da vulnerabilidades altas;
- la revisión de seguridad no deja nada alto sin arreglar o sin una
  decisión D-xx;
- todo el "Hecho cuando" de las fases 14 a 20 se ha probado en el iPhone.

### Versión 3 — Plan de fases (D-68)
Ideas del autor del 2026-12-03, tras cerrar la Versión 2. Las eligió viendo
maquetas (D-68):

| # | Idea | Qué es | Fase |
|---|---|---|---|
| V3-01 | **Añadir varios productos de golpe** | En Nuevo producto, "+ Añadir otro" debajo del formulario apila el producto en una lista corta y deja el formulario vacío; abajo, "Añadir N al inventario" los guarda todos de una vez | 22 |
| V3-02 | **"Hoy comes" deslizante** | En Inicio, la tarjeta de la comida y la cena pasa de día con unas flechas o deslizando el dedo: hoy, mañana, pasado… hasta 7 días, con unos puntos que dicen en cuál estás | 23 |

Las reglas de la Versión 2 (D-60) siguen: paso 1 con las preguntas y su
D-xx, paquetes solo preguntando, nada nuevo en la tarea de cada 5 minutos,
y cada fase cierra con `sw.js`, desplegar, iPhone y axe en lo nuevo. Las
herramientas y las instrucciones del chat no cambian.

### Fase 22 — Añadir varios productos de golpe (V3-01, sin IA)
- Solo al **dar de alta** (P-05, `/producto/nuevo`); editar sigue igual.
- Debajo de los campos, **"+ Añadir otro"** (secundario): comprueba el
  formulario con `validarProducto()` como ahora; si vale, el producto pasa a
  una **lista corta** encima del formulario (su dibujo de categoría, "Leche ·
  2 l · Nevera", ✎ para editarlo y ✗ para quitarlo) y el formulario se vacía.
- El botón principal dice **"Añadir al inventario"** si no hay nada apilado
  (como ahora, `POST /api/productos`) y **"Añadir N al inventario"** si lo
  hay: guarda los apilados y el del formulario (si tiene algo, tiene que
  valer) de una vez con **`POST /api/productos/lote`** (la del ticket: TX,
  idempotente con `clave`, 100 como mucho). La API no cambia.
- Al volver al Inventario, el tick de D-58 con "N productos", como el ticket.
- ✎ vuelve al formulario; tras "+ Añadir otro" se queda la ubicación; aviso
  antes de salir con productos apilados, con `antesDeSalir()` nuevo en la
  Vista del router (D-69).
- Preguntas para el paso 1: contestadas por el autor el 2026-12-03 (D-69).
- Pasos: 1 documentación (D-69 y P-05; hecho el 2026-12-03); 2 la pantalla
  (`producto.js` y `formularioProducto.js`), `antesDeSalir()` en el router,
  CSS y `sw.js` (hecho el 2026-12-03, `app-v67`); 3 desplegar e iPhone
  (desplegada el 2026-12-03, `0256d4d`, `app-v67`). **Aprobada el
  2026-12-03** tras probarla el autor en el iPhone.
- **Paso 2, hecho:** el formulario devuelve `validar()`, `vaciar()`,
  `cargar()` y `estaVacio()`, y con `permitirVacio` deja guardar sin nada
  escrito si hay apilados. El router pregunta a `antesDeSalir()` de la
  vista antes de `navegar()`, `volver()` y el Atrás del sistema (en ese
  caso, si se cancela, vuelve a poner la URL con `pushState`) y avisa con
  `vigia:salida-cancelada`, con el que `gestoAtras.js` devuelve la
  pantalla a su sitio. Probado a 375 px: apilar, ✎ (con algo a medias,
  "Descartar y editar" o "Cancelar"), ✕ (el foco pasa al siguiente ✕), el
  aviso con la flecha, un enlace y `history.back()`, guardar dos y luego
  dos más en dos ubicaciones (tick "2 productos"), un formulario a medias y
  mal no envía nada, y axe a 0 en claro y oscuro. 341 pruebas.

**Hecho cuando:**
- se apilan tres productos con sus categorías y caducidades y "Añadir 3 al
  inventario" los guarda todos, con el tick "3 productos";
- un producto apilado se puede editar y quitar antes de guardar;
- si el del formulario está a medias y mal, no se guarda nada y el error sale
  en su campo;
- si se corta la conexión al guardar y se repite, no se duplican (`clave`);
- al salir con productos apilados (flecha, pestaña, gesto o Atrás del
  sistema) sale el aviso, y "Cancelar" deja la pantalla como estaba;
- axe sin problemas en P-05 con productos apilados, en claro y en oscuro.

### Fase 23 — "Hoy comes" deslizante (V3-02, sin IA)
- En Inicio (P-32), el bloque "Hoy comes" pasa a ser una **tarjeta por
  día**, de hoy a 6 días después: ‹ "Hoy · miércoles 3" › en su cabecera,
  **deslizar con el dedo** (`scroll-snap`, nativo, sin librerías) y **unos
  puntos** debajo que dicen en qué día estás; al final, "Ver la semana
  entera" a Semana.
- Cada día, como ahora: la comida y la cena, "Tienes todo" / "Te falta: …",
  "Fuera de casa" con su nota (también lo del calendario, D-67) y "Elegir"
  en un hueco vacío.
- Preguntas para el paso 1: contestadas por el autor el 2026-12-03 (D-70):
  **endpoint nuevo** `GET /api/plan/dias?desde=` con los 7 días y las
  recetas completas en una petición; al volver a Inicio, **Hoy, salvo al
  volver de un día** con Atrás (el día va en `history.state`); un día sin
  nada sale **igual**, con "Sin planificar · Elegir" en la comida y la cena.
- Pasos: 1 documentación (D-70 y P-32; hecho el 2026-12-03); 2 API
  (`GET /api/plan/dias`, servicio sin una consulta por receta, y pruebas;
  hecho el 2026-12-03); 3 la tarjeta, CSS y `sw.js` (hecho el 2026-12-03,
  `app-v68`); 4 desplegar e iPhone (desplegada el 2026-12-03, `a71d6fd`).
  **Aprobada el 2026-12-03** tras probarla el autor en el iPhone: con ella
  y la 22, la **Versión 3 (D-68) queda cerrada**.
- **Paso 2, hecho:** `leerDesdeDias()` en `validacion/plan.js` (sin
  `desde`, hoy; cualquier día; vale si alguno de los siete cabe en el
  margen), `listarDias()` en `servicios/plan.js` (los huecos y, con
  `obtenerRecetas(hogarId, ids)` nueva en `recetas.js`, todas sus recetas
  en una consulta con `json_agg`; la misma receta dos días se pide una vez)
  y la ruta antes de `/:fecha`. 3 pruebas nuevas (344). Probado contra el
  servidor con Ana: los 7 días, un hueco igual al de `GET /api/plan/:fecha`,
  el octavo día fuera, 400 con `?desde=manana`, con `desde` repetido y
  `FECHA_FUERA_DE_MARGEN`; Dani (otra casa) no ve nada.
- **Paso 3, hecho:** `crearHoyComes()` en `inicio.js` pinta las 7 tarjetas
  en `.dias__pista` (`scroll-snap`), con las flechas, el día, los puntos y
  un `aria-live`; un `IntersectionObserver` (60 %, mirando
  `intersectionRatio` y no `isIntersecting`, que sigue a `true` en la
  tarjeta que se va) dice qué día se ve, y entonces cambia el título, guarda
  el día en `history.state` y pone `inert` a los demás. La fila se coloca
  en el día guardado desde el propio observador, la primera vez que tiene
  ancho: con la View Transition de la flecha Atrás los datos podían llegar
  antes de que Inicio estuviera en la página y `scrollTo` no hacía nada.
  Probado a 375 px: flechas, deslizar, el último día, volver de "Elegir"
  con la flecha y con `history.back()` (el mismo día), la pestaña (Hoy),
  el tabulador, "Reducir movimiento" y axe a 0 en claro y oscuro.

**Hecho cuando:**
- en Inicio se pasa de hoy a mañana y al resto de la semana con las flechas
  y deslizando, y los puntos dicen en qué día estás;
- cada día dice lo que hay y lo que falta, como antes "Hoy comes";
- con VoiceOver, las flechas dicen "Día anterior" y "Día siguiente" y se oye
  el día al que se pasa;
- con "Reducir movimiento", el paso de un día a otro no se desliza;
- axe sin problemas en Inicio, en claro y en oscuro, a 375 px.

### Fase 24 — Landing: qué es Stockpot y cómo se usa (D-71, sin IA)
- Pedida por el autor el 2026-12-03: una página que explique la app de
  forma sencilla, con dibujos e ilustraciones, para **quien la usaría**
  (nada técnico).
- **Dónde:** en `/` cuando no hay sesión y la app **no** está instalada
  (no `display-mode: standalone`); con sesión, `/` sigue siendo Inicio, y
  la app instalada sin sesión sigue yendo a Entrar. Inicio pregunta antes
  `GET /api/yo` (sin el salto automático a Entrar del 401) y, si no hay
  sesión, pinta la landing (P-36) en la misma URL, como pantalla pública
  (sin pestañas).
- **Composición A** (elegida viendo dos maquetas): cabecera con la marca,
  el titular, "Crear cuenta" y "Entrar", y un iPhone grande con Inicio;
  **"Cómo funciona" en 4 pasos**, cada uno con su captura en un iPhone y un
  dibujo al lado (1 apunta lo que compras, a mano o con el ticket; 2 te
  avisa de lo que caduca; 3 cocina con lo que tienes, recetas y Ayudante;
  4 planifica la semana, y lo que falta va a la lista); **"Instálala en tu
  smartphone"**, con dos botones, iPhone (iOS) y Android, y tres pasos
  dibujados en cada uno (iPhone: Compartir en Safari › Añadir a pantalla
  de inicio › ábrela; Android: el menú ⋮ de Chrome › Instalar aplicación ›
  ábrela), con el sistema del móvil que entra ya marcado; y "Crear cuenta"
  al final.
- **Titular y textos** (elegidos viendo la segunda vista previa): "Tu
  cocina, bajo control"; textos **cercanos, con ejemplos de casa**
  ("¿Quedan huevos? ¿Caduca el yogur? Stockpot lo sabe antes que tú…",
  "¿Esas espinacas del fondo? Te avisa a tiempo…"). Los títulos de las
  secciones, con el color de texto de la app (en la primera maqueta
  salían blancos en claro).
- **Estilo animado: doodle + narrativa con scroll** (elegido el
  2026-12-03 entre cuatro estilos: doodle que se dibuja, mascota olla,
  capas planas con parallax y narrativa con scroll):
  - **Doodle:** los dibujos son de trazo, como hechos a mano, con
    rellenos planos de la paleta, y se dibujan solos (`stroke-dashoffset`)
    la primera vez que entran en pantalla;
  - **Narrativa con scroll:** desde 48em, el iPhone se queda fijo
    (`position: sticky`) y su captura cambia (`opacity`) al llegar a cada
    paso; en el móvil, cada paso lleva su iPhone, que aparece al entrar;
  - **composición del ordenador** (segunda demo, 2026-12-03): el iPhone
    fijo va **en el centro**; los pasos pasan a su alrededor **alternando
    de lado** (el 1 a la izquierda, el 2 a la derecha…) y el dibujo del
    paso aparece y se traza **al otro lado** del iPhone; cada paso lleva su
    número grande (Fraunces, azul polvo) como adorno;
  - **paso 2, la notificación:** en el móvil, el iPhone aparece y la
    cámara se acerca a su parte de arriba (`scale` 1,8 desde arriba, dentro
    de una caja con `overflow: hidden`), cae una notificación de Stockpot
    ("Las espinacas caducan hoy · ¿Una crema para cenar?") y se vuelve a
    alejar; en el ordenador, la notificación entra en el iPhone fijo;
  - **paso 3, el ayudante:** un blob con ojos como los avatares de la app
    (D-52), con gorro de cocinero y una cuchara, que dice en un bocadillo
    "¡Con lo que tienes sale una crema!";
  - **paso 4, la semana:** se titula "Planifica la semana"; el dibujo es
    un calendario grande con los platos de cada día y la lista, un pósit
    pequeño; en el iPhone, la captura es Semana y la lista se queda en una
    etiqueta pequeña;
  - con CSS (`animation-timeline: view()`, en Safari 26) y, donde no lo
    haya, un IntersectionObserver que pone la clase; sin paquetes ni
    Lottie;
  - **excepción a D-56, solo en la landing:** el trazo dura unos 800 ms
    (no 150 a 300) y se anima `stroke-dashoffset` además de `transform` y
    `opacity`; el zoom del paso 2 dura unos 3,4 s (acercar, esperar a la
    notificación y alejar), solo con `transform`; cada animación pasa
    **una vez**, sin bucles; con "Reducir movimiento", los dibujos y las
    capturas salen ya puestos, sin zoom, y la notificación, ya encima del
    iPhone.
- **Capturas reales** de la app a 375 px, en claro y en oscuro
  (`<picture>` con `prefers-color-scheme`), hechas con Playwright sobre una
  cuenta de demostración de **desarrollo** con datos inventados, pasadas a
  WebP con sharp (como las fotos de D-66). Sin paquetes nuevos.
- **Dibujos nuevos en color**, en SVG propios con la paleta de marca
  (D-59): la olla, la bolsa de la compra con el ticket, la nevera abierta
  con la campana, el ayudante con gorro, el calendario de la semana con el
  pósit de la lista y los gestos de instalar (iPhone y Android). Vistos por
  el autor en dos demos animadas (2026-12-03).
- Nada externo (CSP): ni fuentes, ni analítica, ni imágenes de fuera.
- Pasos: 1 documentación (D-71 y P-36; hecho el 2026-12-03); 2 los dibujos
  (muestra para el autor) y las capturas; 3 la pantalla, Inicio sin sesión,
  CSS y `sw.js`; 4 desplegar e iPhone.
- **Paso 2, hecho el 2026-12-03:**
  - los 10 SVG en `web/img/landing/` (`olla`, `paso-compra`,
    `paso-caduca`, `paso-ayudante`, `paso-semana` e `instalar-*`): tres
    capas (`relleno` movido 4 y 5 px, detalles y `trazo` con
    `pathLength="1"`), colores con valor fijo y clase (`azul`, `coral`,
    `mostaza`, `verde`, `papel`) para cambiarlos en oscuro, y el trazo con
    `currentColor`; la raíz es `class="ilustracion"` porque `.dibujo` ya es
    el círculo de las categorías (D-65);
  - las capturas, `captura-<pantalla>-<claro|oscuro>-<375|750>.webp`
    (Inicio, Nuevo producto, Usar pronto, Ayudante y Semana), hechas con
    Playwright a 375 × 812 (2x, `isMobile`, sin Service Worker) sobre la
    cuenta de desarrollo demo@prueba.test (Lucía), creada con la API;
  - la del Ayudante es una respuesta real (una pregunta, con permiso del
    autor); escribía "(receta 39)", el id interno de la receta, y se quitó
    solo en la imagen; el fallo se trata aparte (D-72).
- **Paso 3, hecho el 2026-12-03 (pendiente del "ok" del autor):**
  - `pantallaPortada()` en `app.js` decide qué sale en `/`: sin usuario
    sabido y sin instalar, pide `/api/yo` con `irAEntrar: false` (opción
    nueva de `api.get`, para que el 401 no lleve a Entrar); con 401, la
    landing; con sesión o sin red, Inicio;
  - `pantallas/landing.js` (la Vista lleva `portada: true`: el router la
    trata como pública y sin cabecera ni pestañas, `app--portada`) y
    `componentes/ilustraciones.js`, que mete cada SVG en la página con
    `fetch` + `DOMParser` + `importNode` (sin `innerHTML`, SEC-07) para que
    el CSS llegue a sus líneas;
  - `css/landing.css`: primero el móvil (un iPhone por paso y el zoom del
    paso 2 dentro de una "ventana" con `overflow: hidden`) y desde 48em el
    escenario `sticky` con el iPhone fijo y las capturas apiladas;
  - **diferencia con lo escrito arriba:** no uso `animation-timeline:
    view()`, solo el IntersectionObserver. `view()` ata la animación al
    scroll (va y vuelve con el dedo) y aquí cada animación pasa una vez;
    el observer pone `.visto` y no la quita. El "paso activo" del ordenador
    es otro observer con una franja en el centro (`rootMargin: '-45% 0px
    -45% 0px'`);
  - `sw.js` (`app-v69`): `landing.css`, los dos JS y los 10 SVG en
    `ARCHIVOS`; las capturas, no (unos 900 KB para quien ya tiene la app);
  - `herramientas/capturasLanding.js`: `cuenta` crea a Lucía con la API y
    `webp` pasa `capturas-originales/*.png` a WebP; las capturas en sí se
    hacen con Playwright (los ajustes, en el comentario del archivo);
  - probado: 346 pruebas; landing a 375 y 1280 px en claro y en oscuro;
    axe sin problemas en los cuatro casos y sin errores de CSP; "Reducir
    movimiento" lo deja todo puesto; Android marca Android y el botón
    cambia; con sesión `/` es Inicio; "Crear cuenta" y la flecha atrás.
- **Tras probarla en el iPhone (2026-12-04, `app-v70`):** en Safari los
  dibujos salían ya enteros, sin trazarse. `pathLength="1"` no siempre lo
  respeta (en `rect`, `circle` y `ellipse`), así que el guion de
  `stroke-dasharray: 1` medía 1 px y las puntas redondas lo tapaban. Ahora
  `marcarVisto()` (en `ilustraciones.js`) mide cada línea con
  `getTotalLength()` justo antes de poner `.visto`, quita `pathLength` y
  pasa el largo al CSS en `--largo` y `--inicio`; hasta entonces el trazo
  está oculto (`visibility`) y, si no se puede medir, sale entero y quieto.
- **Y la captura dentro del iPhone (`app-v71`):** la isla tapaba el título
  de cada captura, que no tiene barra de estado. Ahora la pantalla deja
  arriba una franja vacía (`padding-top: 12%`, del ancho; `aspect-ratio:
  375 / 857` = la captura más la franja) donde queda la isla, y las capas
  del iPhone fijo van pegadas abajo (`inset: auto 0 0`). La notificación
  ya no hereda el centrado de la sección en el ordenador.

**Hecho cuando:**
- en un navegador sin sesión, `/` enseña la landing, y "Crear cuenta" y
  "Entrar" llevan a su pantalla;
- con sesión, `/` es Inicio como antes, y la app instalada sin sesión va a
  Entrar;
- las capturas se ven en claro o en oscuro según el sistema;
- se lee bien a 375 px y en el ordenador; los dibujos son decorativos
  (`alt=""` / `aria-hidden`) y las capturas tienen un `alt` que dice qué
  enseñan;
- los dibujos se trazan al entrar en pantalla una sola vez, desde 48em el
  iPhone fijo del centro cambia de captura en cada paso (con los pasos a
  un lado y otro), en el móvil el paso 2 hace el zoom a la notificación, y
  con "Reducir movimiento" todo sale ya puesto;
- en un iPhone salen marcados los pasos de iPhone, y en un Android, los de
  Android;
- axe sin problemas en claro y en oscuro, y sin errores de CSP.

#### La nevera con scroll (D-73, 2026-12-04)
Tras ver la landing en el iPhone, el autor cambia la portada y "Cómo
funciona" por una nevera dibujada que se abre y se recorre producto a
producto (D-73, P-36). Lo de arriba (paso 3) sigue valiendo para `/`, el
router, `ilustraciones.js`, el trazo, "Instálala" y el final.
- Pasos: 1 la decisión (D-73 y P-36; hecho el 2026-12-04, con dos
  maquetas animadas); 2 los dibujos (el cuerpo de la nevera con sus
  productos, la puerta por fuera con la lista y por dentro con el menú; la
  olla, si se queda en el final) y la captura de Lista en claro y oscuro,
  375 y 750 px (cuenta de Lucía); 3 la pantalla (`landing.js`,
  `landing.css`, `sw.js`; fuera los 4 `paso-*.svg`); 4 desplegar e iPhone.
- **Paso 2, hecho el 2026-12-04:**
  - tres SVG del mismo tamaño (`viewBox="0 0 200 400"`, para que encajen
    uno encima de otro) en `web/img/landing/`, con las mismas tres capas y
    clases de color que los de D-71: `nevera-cuerpo` (por dentro: huevos,
    ticket y leche arriba; yogures y las espinacas con la campana en
    medio; un tupper y un bote; la calabaza y el tomate en el cajón),
    `nevera-puerta` (por fuera: el tirador a la izquierda, la lista con un
    imán y dos imanes más) y `nevera-puerta-dentro` (el menú de la semana
    en un papel amarillo y dos baldas con botellas); los textos de la
    lista y del menú son del dibujo (decorativos);
  - vistos montados en la app (la puerta con dos caras girando sobre la
    bisagra con `rotateY(112deg)` y `perspective`, y el trazo de
    `marcarVisto()`), en claro y en oscuro;
  - la olla se queda, junto a "¿Empezamos?";
  - la captura de Lista (Lucía: Patatas, Plátanos, Café y Pan), en claro y
    oscuro, 375 y 750 px, con `herramientas/capturasLanding.js webp`.
- **Paso 3, escrito y probado en local el 2026-12-04** (falta el "ok" del
  autor):
  - `landing.js`: `PRODUCTOS` (texto, captura y escena: `foco` y `area`
    en unidades del dibujo, `abierta`, `enLaPuerta`) y `ESCENAS` (la
    portada, los 5 y el final). La escena la elige un IntersectionObserver
    de la franja central sobre el titular, los 5 `<li>` y un hueco final
    (`.landing__fin`, donde la cámara se aleja);
  - la cámara es un div con la nevera dentro: `ponerCamara()` calcula el
    zoom (el producto ocupa el 75 % de la escena, como mucho ×2,4) y el
    translate que lleva su centro al centro, y los pasa al CSS en
    `--camara-x`, `--camara-y` y `--camara-zoom` (CSSOM: la CSP no lo
    bloquea). El menú va por dentro de la puerta girada: `proyectar()` hace
    la cuenta del navegador (giro de 112° sobre la bisagra y perspectiva)
    y `caja()` proyecta las cuatro esquinas;
  - la puerta y la cámara se esperan con `setTimeout` (1 s y 0,8 s): hacia
    un producto, primero la puerta; hacia la nevera entera, primero la
    cámara. Así subir deshace el recorrido en el mismo orden;
  - `landing.css`: la escena con `container-type: size` y la nevera y su
    `perspective` en `cqh` (se ve igual en el móvil y en el ordenador);
    móvil: escena sticky arriba (44 % de alto, con el fondo de la página);
    ordenador: dos columnas, la escena centrada con esquinas redondas y el
    título de cada paso arriba (el paso se activa por su borde de arriba).
    `isolation: isolate` en el iPhone: si no, su isla asomaba por encima
    de la nevera fija;
  - "Reducir movimiento": sin transiciones ni zoom; con la puerta abierta,
    la cámara se aleja lo justo para que quepa la puerta, y un marco
    discontinuo (`.nevera__resalte`) rodea el producto;
  - `sw.js` en `app-v72` con los `nevera-*` en lugar de los 4 `paso-*.svg`
    (borrados). La captura de Inicio ya no se usa (se queda en
    `web/img/landing/`);
  - probado: 346 pruebas; 375 y 1280 px, claro y oscuro, con y sin
    "Reducir movimiento"; axe 0 en las 8 combinaciones; sin errores de CSP
    (solo el 401 de `/api/yo`, que es como la portada sabe que no hay
    sesión); bajar, llegar al final y volver arriba (puerta cerrada,
    zoom 1).

**Hecho cuando (además de lo de arriba que siga valiendo):**
- en `/` sin sesión sale la nevera cerrada con el titular y los botones;
- al bajar, la puerta se abre girando y la cámara pasa por los 5
  productos en orden, cada uno con su texto y su captura; en el 5 la
  puerta se cierra y se ve la lista; al final se aleja;
- subir con el scroll deshace el recorrido sin saltos (la puerta se
  vuelve a cerrar arriba);
- en el móvil la nevera cabe arriba y el texto se lee debajo; en el
  ordenador, a un lado y al otro;
- con "Reducir movimiento" no se mueve nada y cada paso resalta su
  producto;
- los dibujos son decorativos (`aria-hidden`) y el texto de cada paso se
  lee en orden con el lector de pantalla;
- axe sin problemas en claro y en oscuro, y sin errores de CSP.

#### La cocina ilustrada (D-74, 2026-12-04)
Con la nevera ya en producción (`app-v72`), el autor cambia la portada
por una cocina isométrica ilustrada por él con IA (estilo retro plano), con
el gorro de cocinero como Ayudante, que te acompaña andando de parada en
parada (D-74, P-36). Sustituye a la nevera de D-73; siguen valiendo `/`,
el router, los textos de los 5 pasos, "Instálala en tu smartphone" y el
final.
- Pasos: 1 la decisión (D-74 y P-36; hecho el 2026-12-04, con la maqueta
  de las imágenes del autor); 2 las imágenes en `web/img/landing/` (rehechas
  con Gemini: fondo quitado, recortes y WebP), con su licencia y sus
  créditos apuntados; 3 la pantalla (`landing.js`,
  `landing.css`, `sw.js`; fuera los `nevera-*.svg`); 4 desplegar e
  iPhone.
- **Paso 1, hecho el 2026-12-04:**
  - maquetas: tres en SVG dibujadas a mano (la última, retro plano con 4
    personajes para elegir) y la buena, con las imágenes del autor
    (Recraft y otras, ampliadas a 2000 px), publicada como artefacto
    privado "Stockpot · Cocina con ilustraciones";
  - el vídeo con Higgsfield se descartó (sin fotograma inicial y final en
    el plan gratuito, y Genjutsu es de vídeo a vídeo): el recorrido con
    scroll va al ritmo de quien baja, pesa menos y se puede parar con
    "Reducir movimiento";
  - la olla no está al principio (en la primera versión flotaba detrás de
    los fogones): sale de un salto en el fuego de delante al llegar a la
    parada 3.
- **Paso 2, preguntas contestadas el 2026-12-05:**
  - **las imágenes se rehacen con Gemini:** la cocina y la olla salieron
    del plan gratuito de Recraft, y lo que se genera ahí es de Recraft
    (público y solo para uso personal; suscribirse después no cambia las
    que ya hay). La portada se retocó en Gemini, pero sigue siendo una
    imagen de Recraft. Google no reclama la propiedad de lo que genera
    Gemini; la marca de agua visible se quita en sus ajustes (SynthID, la
    invisible, se queda). Se aprovecha para la segunda postura de andar
    (la otra pierna delante) y para que la portada sea la cocina con el
    gorro sentado y nada más cambiado (se comprueba con la diferencia de
    las dos imágenes, como con las ampliadas). Con las nuevas hay que
    volver a medir las paradas, el recorte de la mesa y el fuego de la
    olla; el crédito ("Ilustraciones generadas con Gemini, de Google") va
    en `docs/creditos-fotos.md`;
  - **el movimiento es "Encaja":** `scroll-snap-type: y mandatory`, la
    página se clava en cada parada y la cámara va sola (unos 1,1 s, más si
    se salta más de una parada). El snap solo en el recorrido: "Instálala"
    y el final son más altos que la pantalla y con `mandatory` no se
    podrían leer enteros;
  - **cada paso sigue con su captura** en el iPhone pequeño (las 6 que ya
    hay, en claro y oscuro);
  - **las imágenes se guardan la primera vez que se ven**, fuera de
    `ARCHIVOS` (como las fotos de temporada): quien tiene la app instalada
    no ve la landing.
- **Paso 2, hecho el 2026-12-05:**
  - el autor generó en Gemini la cocina (con cuatro ediciones: estilo,
    suelo de baldosas, mantel de cuadros y colores), la hoja con las cuatro
    posturas del gorro (con una edición: el segundo paso de andar es el de
    piernas juntas y un pie en el aire, porque "la otra pierna delante"
    salía igual), la olla y la portada (la cocina con el gorro sentado en
    el mantel, editando la cocina: fuera del gorro coinciden). Fondo magenta
    liso para quitarlo sin tocar el blanco del gorro;
  - `ilustraciones-originales/` (no se sube, en `.gitignore`) guarda los 4
    JPG de 1024 px y `preparar.py` (Pillow), que quita todo lo que tiene
    tono magenta (también los puntos de sombra de la olla), recorta la mesa
    con un polígono, separa las posturas por sus píxeles (las cajas se
    pisaban) sin recortarlas arriba ni abajo (miden lo mismo, así no saltan)
    y borra la nube de vapor de la olla;
  - en `web/img/landing/`: `cocina.webp`, `cocina-portada.webp`,
    `cocina-mesa.webp`, `gorro-saluda`, `gorro-anda1`, `gorro-anda2`,
    `gorro-espinacas` y `olla-personaje` (unos 490 KB en total), con sus
    créditos en `docs/creditos-fotos.md`;
  - la maqueta con ellas (el artefacto privado "Stockpot · Cocina con
    ilustraciones de Gemini"), vista y aprobada por el autor: paradas
    medidas otra vez (la de la nevera, en el suelo delante de ella), el
    gorro de 175 px que sale del tamaño del sentado (×1,31) donde estaba y
    baja de la mesa de un salto, la olla en el fuego de delante, zoom máximo
    ×2,6 (las imágenes son de 1024 px) y "Encaja" de partida. axe 0 a 375 y
    1280 px.
- **Paso 3, escrito y probado en local el 2026-12-05** (lo escribió Claude
  a petición del autor; falta su "ok"). Las tarjetas son las de la app
  (`--color-superficie`, borde y sombra, en claro y oscuro); solo la escena
  (la ilustración y los rayos) es retro:
  - `landing.js`: `PARADAS` (7: la portada, las 5 y la olla; cada una con
    su caja de la imagen que se encuadra, dónde se queda el gorro, sus
    `via`, su postura y su bocadillo) y `PASOS` con los textos y las
    capturas. `medir()` calcula el encuadre de cada parada con lo que deja
    libre su tarjeta; un `requestAnimationFrame` lleva la cámara y el gorro
    de una parada a otra (`suave()`, unos 1,1 s, más si se salta más de
    una); un IntersectionObserver con una franja del 10 % en el centro dice
    en qué parada estás; un ResizeObserver vuelve a medir. La clase
    `landing-encaja` en `<html>` pone el snap y se quita al salir;
  - el gorro: un `div` en el punto de los pies con las 4 posturas una
    encima de otra (solo se ve la `.activa`), `anda1` y `anda2` cada
    150 ms, `scale(tamaño × mira, tamaño)`, `.detras` (z-index por debajo
    de la mesa) si pisa detrás de ella, y el salto de la mesa en el primer
    20 % del primer tramo. La olla sale con `conRebote()` y el círculo es
    un `radial-gradient` con `--iris-*` puestos desde JavaScript (la CSP
    deja los estilos por CSSOM);
  - "¿Empezamos?" va en la séptima parada, la del círculo, y el pie con
    "Privacidad" va al final, después de "Instálala";
  - `landing.css`: escena `sticky` de `100svh`, cámara de 1024 × 1024 con
    `transform-origin: 0 0`, cada parada de `100svh` con
    `scroll-snap-align: start` y su tarjeta abajo (móvil) o a la derecha
    (desde 48em); con "Reducir movimiento" ni el gorro anda ni bota la olla;
  - `sw.js` en `app-v73`: fuera de `ARCHIVOS` la olla y los `nevera-*.svg`
    (borrados); las 8 ilustraciones (`ILUSTRACIONES`) se guardan con
    `guardarFoto()` la primera vez que se ven. `olla.svg` se queda en el
    repo, sin usar;
  - **cambio sobre el paso 2 (pendiente del "ok"):** con `mandatory`, una
    posición sin punto de snap no se puede quedar quieta, así que
    "Instálala" (`start`) y el pie (`end`) también tienen snap: si no, no se
    podría llegar a ellos. Cuando "Instálala" es más alta que la pantalla
    (320 × 568) el navegador deja bajar libre dentro de ella;
  - probado: 346 pruebas; Playwright a 375 y 1280 px, claro y oscuro, sin
    errores en la consola (salvo el 401 esperado de `/api/yo`); axe 0 en
    los cuatro; el recorrido con la rueda se clava en las 7 paradas y llega
    al pie; con "Reducir movimiento" la cámara salta, el gorro no anda y no
    hay círculo.
- **Paso 4, desplegado el 2026-12-05** (`app-v73`, `c976146`) y probado por
  el autor en el iPhone. Un cambio que pidió: **"Instálala" va antes de
  "¿Empezamos?"**. En el iPhone, Safari y la app instalada no comparten la
  sesión, así que quien crea la cuenta en Safari y luego instala tiene que
  volver a entrar: mejor instalar primero. La última parada se queda sin
  tarjeta (el círculo se cierra sobre la olla en toda la pantalla, con
  "¡A cocinar!"; `medir()` toma toda la pantalla si no hay tarjeta) y
  "¿Empezamos?" pasa a una sección propia después de "Instálala", sin snap
  (se ve al clavarse el pie). `sw.js` en `app-v74`. Probado en local: 346
  pruebas y axe 0 a 375 y 1280 px, en claro y en oscuro.
- **Paso 4, segundo cambio que pidió el autor (2026-12-05):** nada decía
  que había que seguir bajando. Eligió **una flecha ⌄ abajo en cada
  tarjeta** (la portada y los 5 pasos; la última parada no tiene). Es un
  `<button>` de 44 × 44 con `aria-label` ("Ver cómo funciona" en la
  portada, "Siguiente paso" en los pasos) que, al tocarlo, baja a la parada
  siguiente con `scrollIntoView()` (de golpe con "Reducir movimiento"). La
  flecha bota despacio (1,6 s, solo `transform`; quieta con "Reducir
  movimiento") y es el icono nuevo `abajo` de `iconos.js`. `sw.js` en
  `app-v75`. Probado en local: 346 pruebas, axe 0 a 375 y 1280 px en claro
  y oscuro, y las 6 flechas bajan una parada cada una.
- **Paso 4, tercer cambio que pidió el autor (2026-12-06), tras ver
  `app-v75` en el iPhone:**
  - la flecha no se veía lo bastante: ahora es una **píldora "Siguiente ⌄"**
    ("Cómo funciona ⌄" en la portada) en el color primario, con el texto
    visible (sin `aria-label`);
  - **"¡Instálala en tu smartphone!" al cerrarse el círculo:** un botón en
    la última parada, abajo, que baja a la guía. Va con el estilo de la
    escena (crema, borde azul noche y sombra dura) porque está sobre el azul
    noche del círculo en claro y en oscuro. `pintar()` le pone `.visible`
    solo con la cámara parada en la última parada (con "Reducir
    movimiento", aunque no haya círculo); escondido con `visibility`, así
    no se llega a él con el tabulador. `medir()` le deja su sitio abajo;
  - **instalar antes de crear la cuenta:** en la guía, un aviso destacado
    ("Instálala antes de crear tu cuenta: así solo tienes que entrar una
    vez"), el tercer paso dice "Ábrela desde su icono y, en «¿No tienes
    cuenta?», toca «Créala»" y "¿Empezamos?" añade "En el móvil, crea la
    cuenta desde la app ya instalada". No son dos cuentas: en el iPhone,
    Safari y la app instalada no comparten la sesión y habría que entrar
    otra vez;
  - **qué sale al abrir la app instalada sin sesión:** "Entrar", no la
    landing (`pantallaPortada()` no la enseña si `estaInstalada()`, y el 401
    de Inicio lleva a `/entrar`). El autor eligió dejarlo así; la guía dice
    dónde tocar para crear la cuenta;
  - `sw.js` en `app-v76`. Probado en local: 346 pruebas, axe 0 a 375 y
    1280 px en claro y oscuro (también con el botón del final a la vista),
    las 6 píldoras bajan una parada, el botón del final baja a "Instálala",
    y con "Reducir movimiento" el botón sale sin círculo.
- **Paso 4, cuarto cambio que pidió el autor (2026-12-06):**
  - **el cierre:** sin bocadillo (la última parada tiene `dice: ''`); el
    círculo, más cerrado (`RADIO_FINAL = 0.3` del lado más corto de la
    pantalla, y el zoom de la olla sale de que quepa dentro); y el círculo y
    el botón de "Instálala", juntos y centrados en la pantalla
    (`medirFinal()` calcula el centro del círculo y el `top` del botón);
  - **la primera tarjeta:** "Cómo funciona ⌄" es el botón principal y va
    primero; "Crear cuenta", en blanco (secundario); "Entrar" se quita (está
    en "¿Empezamos?"). El foco no se mueve al cargar (el autor lo prefirió:
    VoiceOver empieza por el título);
  - **"Instálala" y "¿Empezamos?" con el estilo de la landing:** sobre los
    mismos rayos de sol que la cocina (`.landing__fondo`) y en tarjetas
    retro (`.landing__retro`: crema, borde azul noche y sombra dura, iguales
    en claro y en oscuro, que cambian dentro las variables de color de la
    app por las de la escena); cada paso de instalar, una tarjeta con su
    número en rojo, el dibujo y el texto; el aviso, una nota mostaza; iPhone
    o Android, una píldora retro;
  - **las imágenes a ×2:** se pixelaban (son de 1024 px y la cámara las
    amplía hasta ×2,6). El autor eligió **Upscayl** (gratis, de código
    abierto, escala con IA en su PC, sin subir nada) a ×4; `preparar.py`
    toma las de `ilustraciones-originales/x4/` y las deja al doble de la
    original (la cocina, 2048 px; el gorro, 1126 px de alto; unos 1,1 MB
    en total), con todas las medidas multiplicadas por `ESCALA`. landing.js
    no cambia: sigue midiendo en px de la imagen de 1024;
  - `sw.js` en `app-v77`. Probado en local: 346 pruebas, axe 0 a 375 y
    1280 px en claro y oscuro (con el botón del final a la vista y en
    "Instálala").
  - **hecho el escalado** (2026-12-06): el autor pasó las 4 originales por
    Upscayl ("Digital Art", ×4) y `preparar.py` las dejó en
    `web/img/landing/` al doble (unos 1,1 MB en total; antes, 490 KB). El
    Service Worker las guarda en la caché de la versión, así que con
    `app-v77` todo el mundo recibe las nuevas. A 1920 px, con el zoom de la
    nevera, se ven nítidas.
- **Paso 4, quinto cambio que pidió el autor (2026-12-06): volver atrás.**
  Cada paso lleva, junto a "Siguiente ⌄", un "⌃ Anterior" en blanco (borde
  del primario) que vuelve a la parada de antes (`crearNavegacion(i)`; el
  paso 1 vuelve a la portada), y el pie, "⌃ Volver arriba", que lleva a la
  portada. Las flechas de volver no botan. Icono nuevo `arriba` en
  `iconos.js`; `bajarA()` pasa a llamarse `llevarA()`. Probado: 346
  pruebas, axe 0 a 375 y 1280 px en claro y oscuro, y los botones llevan a
  la parada de antes y arriba del todo.
- **Cerrada el 2026-12-06**, con el "ok" del autor tras probarla en el
  iPhone (`app-v77`, `f85c8d1`). Con ella se aprueban también los dos
  cambios que esperaban su "ok": el snap en "Instálala" y en el pie (con
  `mandatory`, sin él no se llega a ellos) y solo IntersectionObserver en
  vez de `animation-timeline: view()` (cada animación pasa una vez). Con
  D-74 queda **cerrada la fase 24**.

**Hecho cuando (además de lo de arriba que siga valiendo):**
- en `/` sin sesión sale la cocina con el gorro sentado en la mesa, el
  titular y los botones;
- al bajar, la imagen se funde con la cocina vacía y el gorro anda (dos
  posturas alternas, mirando hacia donde va, la mesa lo tapa si pasa por
  detrás) por las 5 paradas en orden, cada una con su bocadillo, su texto
  y su captura; en los fogones sale la olla de un salto;
  al final el círculo se cierra sobre la olla;
- la página se clava en cada parada (y también al llegar a "Instálala" y
  al pie, para poder llegar a ellos) y subir deshace el recorrido;
- la parada se encuadra en lo que deja libre la tarjeta (arriba en el
  móvil, a la izquierda en el ordenador); el bocadillo nunca se sale de
  la pantalla;
- con "Reducir movimiento" la cámara va a cada parada sin recorrido, el
  gorro no anda y no hay círculo;
- las imágenes son decorativas (`alt=""` o `aria-hidden`), el bocadillo
  también (lo importante ya lo dice el paso) y el texto de cada paso se lee
  en orden con el lector de pantalla;
- los créditos de las imágenes apuntados;
- axe sin problemas en claro y en oscuro, y sin errores de CSP.

### Versión 4 — Plan de fases (D-75)
Empieza el 2026-12-06, con la Versión 3 y la landing (fase 24) cerradas.
La primera fase es el rediseño de la app con el estilo de la landing; luego
podrán entrar otras ideas del autor. Siguen las reglas de la Versión 2
(D-60): paso 1 con las preguntas y su D-xx, paquetes solo preguntando, y
cada fase cierra con `sw.js`, desplegar, iPhone y axe en lo nuevo.
Fases: 25 rediseño v4 (D-75, cerrada), los arreglos del iPhone (D-76 y
D-77, aprobados), las correcciones antes del lanzamiento (D-79,
aprobadas el 2026-12-07) y 26 lanzamiento (D-78, desde el 2026-12-06;
sigue en su paso 2, que con D-80 trae un servidor propio).

### Fase 25 — Rediseño v4: el estilo retro de la landing en toda la app (D-75, sin IA)
- Pedida por el autor el 2026-12-06: que la app se parezca a la landing.
  Los colores ya son los de v4 (D-59, `docs/marca.md`); lo que solo tenía
  la landing es el **estilo**: borde grueso azul noche, sombra dura sin
  desenfoque, Fraunces en los títulos y los personajes.
- **Alcance: los componentes comunes.** Tokens nuevos en `tokens.css` y
  las reglas de `componentes.css` (listas, tarjetas, botones, chips,
  campos, cabecera, barra de pestañas, diálogos, avisos, burbujas del
  chat): todas las pantallas cambian a la vez, sin repasarlas una a una
  (solo se arregla lo que se rompa).
- **Intensidad "intermedia"** (cambiada el mismo día; antes "Como la
  landing", 2,5 y 4 px): borde de 3 px y sombra dura de 5 px (4 px en
  botones y chips elegidos), radios de 16 px (12 en los campos). La
  landing se queda con los 2,5 y 4 px con los que se aprobó (D-74).
- **Los colores de la landing** (también del cambio): la mostaza
  `#eab54a` en la pestaña activa (con un aro azul noche) y en una barra
  corta bajo los títulos de sección; los círculos de los dibujos de
  categoría, mostaza clara y cielo alternos con borde. Títulos de la
  cabecera a 24 px y de sección y de los vacíos a 22 px. **Fraunces se
  queda** (D-59): se probaron Young Serif y Lilita One.
- **Oscuro de verdad:** las superficies siguen azul noche; el borde y la
  sombra dura van en azul cielo `#8fb3c9` (no las tarjetas crema de la
  landing, que deslumbrarían en la app de uso diario).
- **El botón principal:** su sombra no puede ser de su color (no se vería):
  en claro, azul noche con sombra cielo; en oscuro, cielo con borde azul
  noche y sombra arena.
- **Al pulsar, se hunde en su sombra:** `translate()` hacia la sombra y la
  sombra se quita, sin animar la sombra. Excepción pequeña a D-56
  (`box-shadow` no es `transform` ni `opacity`), solo en esto.
- **Personajes:** el gorro saluda en los estados vacíos (inventario,
  lista…), **dentro de un círculo con los rayos mostaza detrás**, como en
  la landing (en oscuro, rayos azul noche), y es la **cara de cada respuesta** del Ayudante (unos 32 px,
  junto a cada mensaje suyo); la olla, en Bienvenida. Recortes pequeños en
  WebP de las ilustraciones de la landing, en la caché la primera vez que
  se ven, como en la landing.
- Pasos: 1 la decisión (D-75, con la maqueta); 2 los recortes del gorro y
  de la olla (`preparar.py`); 3 tokens y `componentes.css` (y el gesto de
  pulsar); 4 los personajes en los vacíos, el Ayudante y Bienvenida; 5
  repaso de las pantallas con estilos propios, axe en todas (claro y
  oscuro, 375 px) y `sw.js`; 6 desplegar e iPhone.
- **Paso 1, hecho el 2026-12-06:** preguntas contestadas viendo la maqueta
  (artefacto privado "Stockpot · Rediseño v4 de la app"): la app de verdad
  con la cuenta de Lucía a 375 px y un CSS de prueba encima, en tres
  versiones ("Ahora", "Suave" de 1,5 y 2 px, y "Como la landing") y en
  claro y oscuro, con 6 pantallas (Inicio, Inventario, Nuevo producto,
  Ayudante, el inventario vacío y el aviso de privacidad).
- **Paso 2, hecho el 2026-12-06** (lo escribió Claude a petición del
  autor): `ilustraciones-originales/personajes.py` (no se sube, como
  `preparar.py`) parte de las WebP de la landing, que ya están sin fondo, y
  deja en `web/img/personajes/` tres imágenes al triple de lo que medirán
  (el iPhone tiene 3 píxeles por punto): `gorro-saluda.webp` (330 px de
  ancho, para 110 en los vacíos), `gorro-cara.webp` (144 × 144, para 32 a
  48 px: el gorro sin las piernas en un cuadrado transparente, porque la
  cara sola no se lee a 32 px; el círculo de detrás lo pondrá el CSS, que
  cambia con el modo) y `olla.webp` (360 px, para 120 en Bienvenida, sin
  las motas del vapor que quedaban). Unos 67 KB las tres. Créditos en
  `docs/creditos-fotos.md`. **Para el paso 4:** en oscuro, las líneas azul
  noche y las piernas del gorro casi desaparecen sobre el fondo: hará falta
  un contorno claro (con `filter: drop-shadow()` en el CSS) o un círculo
  detrás.
- **Paso 3, escrito y probado en local el 2026-12-06** (lo escribió Claude
  a petición del autor; falta su "ok"):
  - `tokens.css`: `--color-linea` (azul noche; cielo en oscuro),
    `--color-borde-principal` y `--color-sombra-principal` (el botón
    principal), `--grosor-linea` (2,5 px), `--desplaza-sombra` (4 px) y
    `--desplaza-sombra-s` (3 px), y las sombras `--sombra-dura`,
    `--sombra-dura-s` y `--sombra-principal`. Las sombras van en el bloque
    de colores: un `var()` dentro de una variable se resuelve donde se
    declara (en `:root`), y ahí el oscuro ya cambió la línea. Radios:
    `--radio-s` 10 px y `--radio-m` 14 px;
  - `componentes.css`: la línea y la sombra dura en la cabecera (la línea
    abajo), el botón de Perfil, la barra de pestañas (y la lateral del
    ordenador), los botones principal y secundario, los chips (el elegido
    con sombra; los de caducidad, con el borde de su estado), el menú del
    filtro, las listas (entre filas, la línea al 25 %), los campos, el
    autocompletar, el diálogo, las tarjetas, la tarjeta con foto, los
    avisos (borde y sombra del color de su estado), las etiquetas de
    caducidad (borde de 1,5 px de su estado) y tu burbuja del chat (tinte
    con borde y sombra). Al pulsar, botones y tarjeta con foto se hunden
    en su sombra (`translate()` y `box-shadow: none`, sin transición);
  - `landing.css`: `.landing__retro` vuelve a escribir la línea y las
    sombras con el azul noche (las del `:root` ya traen las del modo), y
    `.landing__tarjeta`, que es "de la app", lleva su línea y su sombra
    dura;
  - `sw.js` en `app-v78`;
  - probado: 346 pruebas; Playwright a 375 px en claro y oscuro (Inicio,
    Inventario, Nuevo producto, Lista, Recetas, Semana, Perfil, Ayudante,
    Temporada y la landing), axe 0 en todas; a 320 px nada se sale.
  - **para el paso 5:** las reglas de pantallas sueltas (`invitar__tarjeta`,
    `inicio__cifra`, `cocinando__paso`, `raciones`, `linea-lista`,
    `tick-guardado__tarjeta`) siguen con el borde fino; y las capturas de
    la landing (Lucía) habrá que rehacerlas con el estilo nuevo.
- **Paso 3, ajuste al "intermedio", escrito y probado en local el
  2026-12-06** (lo escribió Claude a petición del autor; falta su "ok").
  El autor pidió una maqueta exagerada (borde de 4 px, trama de puntos,
  cabecera azul noche y otras letras) y luego una intermedia, con el gorro
  en el círculo de rayos, los colores de la landing y tres letras para los
  títulos (Fraunces, Young Serif y Lilita One): eligió la intermedia con
  Fraunces. En el mismo artefacto, tableros "Exagerado" e "Intermedio".
  - `tokens.css`: `--grosor-linea` 3 px, `--desplaza-sombra` 5 px,
    `--desplaza-sombra-s` 4 px; radios 12 y 16 px; `--color-mostaza` y
    `--color-sobre-mostaza`; `--color-dibujo`, `--color-dibujo-2` y
    `--color-sobre-dibujo` (mostaza clara y cielo; en oscuro, azul hondo y
    mostaza tostada con el dibujo arena); `--texto-titulo` 24 px y
    `--texto-titulo-seccion` 22 px;
  - `componentes.css`: la pestaña activa en mostaza con un aro azul noche
    (`box-shadow: inset`, para que no cambie su tamaño), la barra mostaza
    bajo `.titulo-seccion` (`::after`), `.vacio__titulo` más grande, los
    `.dibujo` con borde y colores alternos en las listas, el nombre de las
    filas y los botones en negrita (700), las etiquetas de caducidad con
    borde de 2 px y la foto de las tarjetas con la línea debajo;
  - `landing.css`: `.landing` vuelve a poner 2,5 y 4 px, sus radios y sus
    sombras, para que la landing se quede como se aprobó;
  - `sw.js` en `app-v79`;
  - probado: 346 pruebas; Playwright a 375 px en claro y oscuro en 11
    pantallas (las 10 de antes y el inventario vacío), axe 0 en todas; a
    320 px nada se sale y ningún título de la cabecera se corta.
- **Paso 3, el saludo y la trama, escrito y probado en local el
  2026-12-06** (lo escribió Claude a petición del autor; falta su "ok").
  Elegidos en la maqueta "Ajustes · saludo y puntos" (tres saludos y
  cuatro sitios para la trama): **S3** y **P4**.
  - el saludo de Inicio en dos líneas: `saludo()` de `inicio.js` devuelve
    dos `<span>` ("Hola," con la letra del texto a 18 px y el nombre a
    36 px, `--texto-saludo`) y `ponerTitulo()` los mete en el
    `aria-hidden` (el lector sigue leyendo "Inicio"). Sin nombre, "Hola"
    solo. Un nombre que no cabe acaba en "…" (`text-overflow`);
  - la trama de puntos de la landing en el fondo de la página:
    `--color-trama` (la línea al 16 %) y `--fondo-trama` (un
    `radial-gradient` de un punto cada 7 px encima de la arena) en
    `tokens.css`, en `body` y en lo que pinta el fondo encima (cabecera,
    pie, el hueco de la barra y la barra lateral). Las otras tramas
    (sombra de puntos, cabecera sola y dentro de los rellenos) se
    descartaron;
  - `sw.js` en `app-v80`;
  - probado: 346 pruebas; axe 0 en 11 pantallas, claro y oscuro; a 320 px
    nada se sale y "Maximiliano" acaba en "…".
- **Paso 4, escrito y probado en local el 2026-12-06** (lo escribió Claude
  a petición del autor; falta su "ok"). Dos preguntas contestadas al
  empezar: el gorro sale en **todos** los `crearVacio()` (también "Sin
  conexión", "ya no existe" y "no válido"), y los personajes se guardan
  **al instalar** (en `ARCHIVOS`), no al verse como decía el plan: "Sin
  conexión" también es un vacío, y sin red el gorro no llegaría.
  - `crearVacio()` (`componentes/ui/index.js`) pone encima el sol: un
    círculo de 180 px con la línea, la sombra dura y rayos
    (`repeating-conic-gradient` de `--color-rayo` y `--color-rayo-2`:
    mostaza clara y mostaza; en oscuro, dos azules noche), con
    `gorro-saluda.webp` a 106 px pegado abajo y bajado 24 px (el círculo le
    corta las piernas). `noExiste.js` pasa a usar `crearVacio()`;
  - `crearMensajeChat()` (`componentes/mensajeChat.js`): el mensaje del
    ayudante en dos columnas (`grid`, 40 px y `minmax(0, 1fr)`): su cara
    (`gorro-cara.webp` en un círculo cielo, `--color-cara`, con la línea)
    y el texto con las tarjetas en `.mensaje__cuerpo`;
  - Bienvenida: la olla (`olla.webp`, 84 px) a la izquierda del saludo
    (`.bienvenida__cabeza`);
  - las tres imágenes, con `alt=""` (decoración) y su `width` y `height`
    (la página no salta al llegar);
  - `sw.js`: los tres personajes en `ARCHIVOS` y `app-v81`;
  - probado: 346 pruebas; Playwright a 375 px en claro y oscuro (Inicio,
    Inventario, el Ayudante con mensajes y vacío, Bienvenida, los vacíos
    de Inventario, Lista y Recetas, "No existe" y la landing): axe 0, a
    320 px nada se sale y ninguna imagen rota. En oscuro, los rayos azules
    dejan ver las líneas y las piernas del gorro.
- **Paso 5, escrito y probado en local el 2026-12-06** (lo escribió Claude
  a petición del autor; falta su "ok"):
  - las reglas de pantallas sueltas que seguían con el borde fino, a la
    línea y la sombra dura: `.invitar__tarjeta`, `.inicio__cifra` (y al
    pulsar se hunde), `.cocinando__paso`, `.raciones`, `.pregunta` y
    `.tick-guardado__tarjeta`; los separadores de `.linea-lista`,
    `.producto__ticket` y el menú del filtro, la línea al 25 %, como las
    filas; el pie, con la línea arriba (como la cabecera abajo); la casilla
    de la lista, con el color de la línea;
  - lo que antes se distinguía por un borde más grueso, ahora con otra
    cosa (todo lleva ya 3 px): el día de hoy en Semana, con la sombra
    mostaza; lo que hay que revisar al cocinar, con la línea y la sombra
    rojas; el chip recomendado, con la sombra dura; el campo con error,
    con 1,5 px más de rojo por dentro (`box-shadow: inset`);
  - la cabecera: `.cabecera__titulo` con `padding-block` de 4 px, porque
    a 24 px un título largo ("Ensalada de tomate y queso") ocupa dos
    líneas y se pegaba a los bordes;
  - las capturas de la landing rehechas con el estilo nuevo (las 5, en
    claro y oscuro), con la cuenta de Lucía y el reloj del navegador en el
    2026-12-03 (`page.clock.setFixedTime`), el día de las de antes: así los
    datos dicen lo mismo ("Usar pronto · 3", la semana del 30 de
    noviembre) sin tocar la base de datos ni gastar IA (el Ayudante enseña
    la conversación guardada). `node herramientas/capturasLanding.js webp`
    las pasa a WebP;
  - `sw.js` en `app-v82`;
  - probado: 346 pruebas; axe 0 en **todas** las pantallas (33 con sesión
    y 7 sin ella, en claro y en oscuro: 80 pasadas), sin errores y sin
    salirse nada a 320 px. Las escrituras, cortadas con `ctx.route` (y la
    invitación, con un código inventado), para no tocar los datos.
- **Paso 6, desplegado el 2026-12-06** (`app-v82`, `24d2d9f` en `main`,
  sin migraciones) y probado por el autor en el iPhone. **Fase 25
  aprobada el 2026-12-06.**
- **Los avatares al estilo nuevo (D-76), aprobado el 2026-12-06** (lo
  escribió Claude a petición del autor; desplegado en `app-v83`, `7676da1`
  en `main`, y probado por el autor en el iPhone). Se miró cambiarlos por 12 dibujos de Gemini
  (comida con cara; se probaron el tomate, el huevo frito y la zanahoria),
  pero una imagen no parpadea ni pone caras: el autor se quedó con
  blobatar, vestido con CSS:
  - sin el círculo de blobatar (`background` fuera de las opciones; el blob
    y los ojos salen idénticos, con su prueba); el círculo lo pinta
    `.avatar` con `border-box`: la línea, la sombra dura y el fondo;
  - el fondo, **mostaza clara o cielo**, el que más se separe del TONO del
    blob (`compartido/fondoAvatar.js`, distancia en los ejes a y b de
    OKLab, sin la L: con la L, el oliva de Lucía salía "lejos" de la
    mostaza): un 39 % de los blobs (los cálidos) va sobre cielo;
  - en oscuro, todos sobre el azul, salvo los muy oscuros (L < 0,45, un
    6 %), sobre arena (`--color-avatar-oscuro`, que solo existe en oscuro;
    el cielo se fundía con la línea y la sombra);
  - a 24 y 32 px (`avatar--pequeno`), la línea de 1,5 px y sin sombra;
  - el hueco de la cabecera y la "?" de Bienvenida, a juego;
  - probado: 353 pruebas (6 nuevas) y axe 0 en Inicio, Perfil, Datos
    personales, Hogar y Bienvenida, en claro y en oscuro.

**Hecho cuando:**
- listas, tarjetas, botones, chips, campos, cabecera, barra y diálogos
  llevan el borde de 3 px y la sombra dura (azul noche en claro, cielo en
  oscuro) en todas las pantallas, sin tocar cada pantalla; la landing
  sigue con los 2,5 px con los que se aprobó;
- al pulsar, botones y tarjetas pulsables se hunden en su sombra; con
  "Reducir movimiento" también (no es una animación);
- el gorro sale en los vacíos (en su círculo de rayos) y junto a cada
  respuesta del Ayudante, y la olla en Bienvenida, decorativos (`alt=""`);
- los textos y los bordes que delimitan mantienen su contraste (texto
  4,5:1, bordes de control 3:1) y axe da 0 en todas las pantallas, en
  claro y en oscuro;
- nada se sale de la pantalla a 320 px por el grosor nuevo.

### Arreglos del iPhone tras la fase 25 (D-77)

El autor los encontró probando `app-v83` en el iPhone (2026-12-06). Los
escribió Claude a petición del autor (`app-v84`, `dab7fb0`, migración
`015`; el fundido del Ayudante, `app-v85`, `278f0cb`). **Aprobados el
2026-12-06** con el "ok" del autor en el iPhone.

- **El Ayudante abre en el último mensaje.** Al cambiar de pestaña, el
  router espera los datos (`esperarContenido()`) con la vista todavía
  fuera del documento, así que el `bajar()` del Ayudante no movía nada;
  luego `ponerVista()` subía a 0 y la cabecera del contexto y las
  tarjetas crecían después. Ahora:
  - la Vista puede pedir `abrirAbajo` y el router baja hasta
    `scrollHeight` en vez de a 0 (al volver atrás sigue sin tocar el
    scroll: el navegador lo recupera);
  - un `ResizeObserver` sobre la conversación la mantiene abajo mientras
    crece lo que carga tarde, hasta que la persona toca, usa la rueda o
    el teclado (`pointerdown`, `wheel`, `keydown`) o se va de la pantalla
    (`alSalir`);
  - probado: por enlace directo, desde la pestaña y con "Reducir
    movimiento", la conversación abre en su último mensaje; tras un toque
    deja de seguir.
  - **Arreglo del arreglo (`app-v85`):** en el iPhone, al entrar se veían
    Inicio y el Ayudante superpuestos un instante. Reproducido en WebKit
    (el motor de Safari, con Playwright y grabado fotograma a fotograma; en
    Chromium no pasa): si el scroll cambia dentro de la View Transition,
    WebKit descoloca sus fotos (se ve la conversación subida y el pie dos
    veces) y luego encaja de golpe. Se probaron cuatro arreglos sin tocar
    el repo; el autor eligió "corte y fundido": la pantalla con
    `abrirAbajo` entra **sin View Transition** y su contenido aparece con
    un fundido de 150 ms (`fundirDentro()`, Web Animations API, solo
    `opacity`, D-56; nada con "Reducir movimiento"). Al salir del Ayudante
    sigue la View Transition. Probado en WebKit (entrar y salir) y en
    Chromium (con y sin "Reducir movimiento"), sin errores.
- **Un tupper de casa en el cuadrante (D-77).** En Planificar hueco, una
  cuarta opción, "Un tupper de casa" (tras "Una receta guardada"):
  - migración `015_cuadrante_tupper.sql`: `tupper_id` en `cuadrante`
    con una clave ajena doble `(tupper_id, hogar_id)` → `tuppers (id,
    hogar_id)` (un hueco no puede apuntar al tupper de otra casa; por eso
    `tuppers` gana `UNIQUE (id, hogar_id)`) y `ON DELETE SET NULL
    (tupper_id)` (si se borra el tupper, el hueco se queda como plato
    escrito); un `CHECK` impide mezclarlo con receta o "fuera de casa";
  - el servidor copia el nombre del tupper en `texto_libre`: el aviso de
    la noche antes, el chat, el equilibrio y `nombrePlato()` funcionan sin
    cambios, y el nombre se queda aunque el tupper se consuma o se borre;
    solo se puede elegir uno sin consumir de la casa (si no, 404 "Este
    tupper ya no está en casa.");
  - `validarHueco()` acepta `tupperId` como cuarto tipo (uno y solo uno de
    los cuatro); el grupo de alimentos sigue siendo opcional;
  - el `<select>` lista los tuppers de todas las ubicaciones, primero los
    que caducan antes ("Lentejas · Nevera · caduca en 2 días"); sin
    tuppers, "No hay tuppers en casa." y el enlace para añadir uno;
  - si caduca antes del día del hueco, un aviso (`role="status"`): "Ojo:
    este tupper caduca el 08/12/2026, antes de este día." Avisa, no
    impide;
  - en Semana, "Tupper" bajo el plato (con el grupo); en el Plan del día,
    "Ver tupper" y su caducidad ("Tupper · caduca en 2 días") o "Tupper
    ya consumido"; en Inicio, "Hoy comes" dice lo mismo en vez de "qué me
    falta";
  - las herramientas del Ayudante no cambian: ve el tupper como un plato
    escrito (`texto_libre`);
  - probado: 356 pruebas (3 nuevas), de punta a punta con Ana (el aviso
    el miércoles con un tupper que caduca el martes, guardar, Semana,
    Plan del día, Inicio y volver a abrir el hueco), axe 0 en claro y en
    oscuro, y nada se sale a 320 px.

**Hecho cuando:** el Ayudante abre siempre en el último mensaje, y un
tupper de casa se puede poner en cualquier hueco y se ve como tupper en
Semana, en el Plan del día y en Inicio.

### Correcciones antes del lanzamiento (D-79) — aprobadas el 2026-12-07

Las pidió el autor el 2026-12-07, antes del paso 2 de la fase 26: cuatro
cosas que echó en falta usando la app. Las escribe Claude a petición del
autor ("Escríbelo tú y explícamelo"), una por paso.

- **1. Caducidad en el ticket.** En la revisión del ticket (P-08) cada
  línea no tenía fecha de caducidad, aunque `validarProducto()` y
  `POST /api/productos/lote` ya la aceptan. Al editar una línea
  (`lineaTicket.js`) sale "Caducidad (opcional)" (`type="date"`) y debajo
  tres atajos, "+3 días", "+1 semana" y "+1 mes" (un grupo "Caduca
  dentro de"), que la ponen contando desde hoy (se puede corregir
  después). La fila cerrada termina en "· caduca el 14/12/2026" si la
  tiene. La IA del ticket no la adivina: sigue sin fecha
  hasta que la persona la pone.
- **2. Buscador en Inventario.** Una lupa (botón de 44 px con
  `aria-label` "Buscar", `aria-expanded`) junto a los filtros abre un
  campo "Buscar en el inventario" (`type="search"`, con el foco puesto y
  un ✕ que lo vacía y lo cierra). Filtra al escribir, sin red, por
  nombre: sin mayúsculas ni tildes y por trozos ("lech" encuentra "Leche
  de avena"). Vale para productos y tuppers, en "Todo" y en "Usar
  pronto", y se suma a los filtros de ubicación y categoría. Va en la URL
  (`?buscar=`, con `replaceState` como los filtros) para que al volver de
  un producto siga puesto, pero no se recuerda al salir de Inventario
  (`recordarVistaInventario()` no lo guarda). Si no sale nada: "Nada se
  llama «…»" y el botón para quitar la búsqueda. El total de la cabecera
  cuenta lo que se ve.
- **3. Entrar y Registro con el gorro.** El formulario va en una tarjeta
  al estilo retro (borde de 3 px, sombra dura de 5 px, radio de 16 px)
  sobre la trama de puntos, con un título ("¡Hola otra vez!" en Entrar,
  "¡Hola! Crea tu cuenta" en Registro) y el lema. El autor descartó las
  maquetas con el gorro de pie, con bocadillo y con la olla: el gorro
  **asoma por detrás de la tarjeta, por la esquina de arriba a la
  izquierda, con las manos apoyadas en el borde**. La imagen es nueva,
  de Gemini (el autor, 2026-12-07; fondo magenta), y se prepara como los
  demás personajes (×4 con Upscayl, `personajes.py`): el gorro y las
  manos en una WebP sin fondo (`gorro-asoma.webp`); la tarjeta es la de
  la app, no la del dibujo. Es decorativa (`alt=""`). Recuperar y
  Contraseña nueva usan la misma tarjeta, sin el gorro.
- **4. Preferencias alimentarias (por persona).**
  - Cuatro: **vegetariana** (sin carne ni pescado), **vegana** (nada de
    origen animal: tampoco huevos, lácteos ni miel; incluye la
    vegetariana), **sin gluten** (celíaca) y **sin lactosa**. Se eligen
    en Perfil › "Alimentación" (P-37, `/perfil/alimentacion`) y, aparte,
    en su propia sección "Lo que no encaje", qué hacer con lo que no
    encaja: "Marcarlo al final" u "Ocultarlo" (dos radios, no una casilla
    más, para que no parezca otra dieta; lo pidió el autor tras probarlo
    en el iPhone).
  - Migración `016_dietas.sql`: en `usuarios`, `dietas TEXT[] NOT NULL
    DEFAULT '{}'` (un `CHECK` con las cuatro claves) y `ocultar_no_aptos
    BOOLEAN NOT NULL DEFAULT false`. `GET /api/yo` las devuelve y `PATCH
    /api/yo/alimentacion` las cambia (`validarAlimentacion()` en
    `compartido/validacion.js`). Son de cada persona: Carla puede ser
    vegana en la casa de Ana.
  - `compartido/dietas.js`: qué dieta rompe cada ingrediente de las
    recetas típicas y cada producto de temporada (una tabla escrita a
    mano, como `temporada.js`; una prueba comprueba que no falta ninguno).
    **Ante la duda, no encaja** (el chorizo y la morcilla pueden llevar
    gluten; el turrón, miel). Las pantallas con "sin gluten" o "sin
    lactosa" dicen "Mira siempre la etiqueta".
  - **Productos de temporada (P-34) y Recetario típico (P-35):** lo que no
    encaja sale al final de su grupo, atenuado, con lo que choca ("Lleva
    huevo y lácteos", "Lleva gluten"; en el pescado, "Es pescado"). Con
    "Ocultarlo", no sale; arriba, una línea dice "Según tu
    alimentación (vegana), se ocultan 3." con el enlace "Cambiar" a P-37
    (`componentes/alimentacion.js`). La receta típica abierta
    (`/temporada/recetas/:clave`) avisa arriba: "No encaja con tu
    alimentación (vegana): lleva huevos y mantequilla." Tu recetario no se toca: esas recetas son tuyas.
  - **Ayudante:** las preferencias van en el bloque de cada mensaje, junto
    a la fecha y la temporada (`bloqueFecha()`): "Come vegana y sin
    gluten: propón solo recetas que encajen y, si algo de su nevera no
    encaja, díselo." Las instrucciones y las herramientas no cambian (D-51), y
    si las cambias a mitad de conversación vale desde el mensaje
    siguiente. Sin preferencias, el bloque es como antes.
- Pasos: 1 documentación (D-79); 2 la caducidad del ticket; 3 el
  buscador; 4 Entrar y Registro (imagen en `ilustraciones-originales/`,
  recortada con `personajes.py`); 5 las preferencias (migración, API,
  Perfil, temporada y Ayudante): **del 1 al 5 hechos el 2026-12-07**
  (369 pruebas; axe 0 en claro y oscuro a 375 y 320 px, salvo la línea
  del ticket, que necesita un ticket leído por la IA); 6 `sw.js`
  (`app-v86`), desplegar e iPhone: desplegado el 2026-12-07 (`888f724`) y
  probado por el autor, que pidió separar "ocultar" de las dietas en P-37
  (`app-v87`, `c23fa6e`). **Aprobadas** por el autor en el iPhone el
  2026-12-07.

**Hecho cuando:** una línea del ticket se guarda con su caducidad;
Inventario encuentra un producto escribiendo un trozo de su nombre;
Entrar y Registro tienen la tarjeta retro con el gorro asomando; y con
"vegana" activada, la temporada y el recetario típico marcan (u ocultan)
lo que no encaja y el Ayudante solo propone recetas veganas.

### Fase 26 — Lanzamiento: abrir Stockpot a más gente (D-78)

La app ya es de registro abierto (D-01), pero está pensada para el autor:
la dirección es `vigia-despensa.onrender.com`, `/privacidad` no dice quién
es el responsable ni cómo ejercer los derechos, el registro no confirma el
email y el gasto de IA solo lo para el límite del workspace de Anthropic.
Esta fase la deja lista para gente de fuera, sin funciones nuevas.

- **Dominio propio, antes que nada:** la app instalada, la sesión, la caché
  sin conexión y las suscripciones de los avisos van atadas al origen; si
  cambia con gente usándola, cada uno tiene que reinstalar y reactivar los
  avisos. Cambian `APP_ORIGEN` en Render, el remitente de los enlaces de
  Resend y lo que nombre la dirección vieja (README, landing, capturas). Lo
  configura el autor en Cloudflare y Render, con guía.
- **Textos legales** (el autor es responsable del tratamiento, RGPD):
  `/privacidad` con quién es el responsable y un email de contacto, la base
  legal de cada uso, cuánto se guarda cada cosa, los derechos (acceso,
  rectificación, supresión, portabilidad, oposición), la reclamación ante
  la AEPD, la transferencia a Anthropic (EE. UU.) y la edad mínima (14 años
  en España, LOPDGDD art. 7); **condiciones de uso** (sin garantías: las
  caducidades y las recetas de la IA son orientativas y no tienen en cuenta
  alergias); quizá **aviso legal**; y una casilla al crear la cuenta.
- **Gasto y abuso de la IA:** confirmar el email al registrarse (Resend ya
  está) y un tope diario global en el servidor que pare la IA con un
  mensaje claro antes de llegar al límite de Anthropic.
- **Planes gratuitos:** Neon (100 CU-h al mes, R-11) es lo primero que se
  quedaría corto con más gente: si se agotan, la base de datos se para
  hasta el mes siguiente. Vigilar su consumo y decidir cuándo pasar a pago.
  Resend: 3.000 correos al mes.
- **Fiabilidad:** copias de seguridad (la ventana de restauración de Neon
  gratis), alertas de cron-job.org por email cuando falle, `npm audit` y un
  repaso de seguridad de lo cambiado desde §9.12 (Versiones 3 y 4).
- **Beta cerrada** con unas pocas personas de confianza (iPhone y algún
  Android) y un sitio donde contar fallos, antes de enseñarla.
- Preguntas para el paso 1: contestadas por el autor el 2026-12-06 (D-78):
  1. **Dominio comprado: `stockpot.app`** (cambiado por D-81: `stockpot.es`, sin Cloudflare), en Cloudflare (a precio de coste
     y con el DNS junto a `alvaroalme.dev`; si estuviera cogido, se decide
     otro en el paso 2). `.app` obliga a HTTPS. La dirección de Render
     lleva al dominio nuevo (301).
  2. **Beta solo con el enlace:** el registro sigue abierto, sin código; el
     autor pasa el enlace a 5 a 10 personas de confianza y no la anuncia
     hasta que vaya bien.
  3. **Confirmar el email antes de entrar:** crear la cuenta no abre sesión;
     llega un enlace (Resend, como D-53) y hasta pulsarlo no se puede
     entrar (con "Reenviar el enlace"). Las cuentas que ya existen quedan
     confirmadas en la migración.
  4. **Tope diario global de IA: 200 usos al día** (tickets y mensajes del
     Ayudante juntos, para toda la app), en la variable de entorno
     `TOPE_IA_DIARIO` (se cambia en Render sin desplegar; como toda
     variable nueva, se añade ANTES del push). Al llegar, el ticket y el
     Ayudante se paran con un aviso claro hasta el día siguiente y lo demás
     sigue. Las cuotas por persona (10 y 30) no cambian.
  5. **Contacto: `hola@stockpot.app`** (con D-81, `hola@stockpot.es`, con el Alojamiento Mini de DonDominio al lanzar; en la beta no hay `hola@`, decidido el 2026-12-11), con el enrutamiento de correo de
     Cloudflare hasta el buzón del autor. **Textos legales:** borrador de
     Claude con la forma de escribir del autor, revisado por él:
     `/privacidad` completa, condiciones de uso y aviso legal, y una
     casilla al crear la cuenta (acepto las condiciones y la privacidad, y
     tengo 14 años o más).
  6. **Copias: solo las de Neon**; se mira en su panel cuánto cubre el plan
     gratuito y se apunta aquí.
- Pasos: 1 documentación (D-78; hecho el 2026-12-06); 2 el autor compra
  `stockpot.app`, lo añade en Render y crea `hola@` (con guía; el
  remitente de los correos se decide aquí); 3 el dominio en el código
  (`APP_ORIGEN`, la redirección desde `onrender.com` y lo que nombra la
  dirección vieja); con D-80, los pasos 2 y 3 llevan además el servidor
  propio (ver su bloque); 4 textos legales y la casilla del registro
  (D-84, con la migración `017`); 5
  confirmar el email y el tope de IA (`018_…`, con pruebas; la `016` es de
  las dietas, D-79, y la `017` de la casilla, D-84); 6 alertas de
  cron-job.org, la ventana de Neon, `npm audit` y repaso de seguridad; 7
  `sw.js`, desplegar, iPhone y axe; 8 la beta.

- **Paso 4, preguntas contestadas por el autor el 2026-12-18 (D-84):**
  1. **Contacto: `hola@stockpot.es` ya, en la beta** (cambia lo decidido el
     2026-12-11): el autor contrata ahora el Alojamiento Mini de DonDominio
     y crea el alias hacia su buzón, con guía. Hacen falta los `MX` de
     DonDominio; el SPF `-all` y el DMARC `reject` se quedan (`hola@` solo
     recibe; se contesta desde el buzón del autor).
  2. **Responsable: Alvaro Almecija**, como persona, con `hola@stockpot.es`.
  3. **La casilla, obligatoria y con fecha:** "Acepto las condiciones y la
     privacidad, y tengo 14 años o más"; el servidor rechaza el registro
     sin ella y guarda cuándo se aceptó (`condiciones_aceptadas_en`,
     migración `017`; la de confirmar el email pasa a `018`). Las cuentas
     que ya existen cuentan como aceptadas en la migración.
  4. **Dos páginas:** `/privacidad` (completa) y `/condiciones` (las
     condiciones de uso, con el aviso legal arriba: quién es el
     responsable y cómo contactarle), enlazadas entre sí, desde el
     registro y desde Perfil.
- **Paso 4, escrito por Claude el 2026-12-18 (`app-v90`), sin desplegar:**
  la maqueta y los textos, aprobados por el autor el mismo día. La
  migración `017_condiciones.sql` (la columna, `now()` para las cuentas
  que ya había y luego `NOT NULL`); `validarRegistro()` exige
  `acepta === true` (error en `campos.acepta`) y `registrar()` guarda
  `now()`. La casilla en `registro.js` es un `.campo` más:
  `ponerErrorCampo()` ahora también encuentra `.casilla__entrada`. P-39
  en `pantallas/condiciones.js`, que reutiliza `apartado()` y el correo
  de `privacidad.js`; la fila "Condiciones" en Perfil. Probado: 376
  pruebas, la migración en desarrollo (las 5 cuentas con fecha), el 400
  sin casilla, el alta con ella (y la cuenta de prueba borrada) y axe 0 en
  `/registro`, `/condiciones` y `/privacidad` a 375 px, en claro y oscuro.
  `hola@` hecho el 2026-12-18: Alojamiento Mini en DonDominio y una
  redirección (sin buzón) al correo del autor; le llega el de prueba. `MX`
  a `mx01.dondominio.com`; A, `www`, CAA, SPF `-all` y DMARC `reject`
  siguen igual (se contesta desde el correo del autor, nunca como
  `hola@`). Desplegado el 2026-12-18 (`a0efbe6`, `app-v90`, migración
  `017` aplicada al arrancar) y **aprobado por el autor en el iPhone** el
  mismo día: paso 4 hecho.
- **Paso 5, preguntas contestadas por el autor el 2026-12-18 (D-85):**
  1. **El enlace confirma y pide entrar:** pulsarlo marca el email como
     confirmado y enseña "Ya puedes entrar", sin abrir sesión (el correo
     suele abrirse en Safari, que no comparte la sesión con la app
     instalada). Crear la cuenta tampoco abre sesión: enseña "Mira tu
     correo" con "Reenviar el enlace". Entrar sin haber confirmado da un
     aviso con el mismo botón (solo con la contraseña buena).
  2. **Las cuentas sin confirmar se borran a los 7 días** (limpieza
     diaria). Mientras tanto, registrarse otra vez con ese email reenvía el
     enlace sin cambiar nada de la cuenta, y restablecer la contraseña
     también confirma el email (demuestra que el buzón es suyo).
  3. **El tope global, con un contador propio:** una fila por día (hora de
     Madrid) que se suma y se compara con el tope en la misma sentencia,
     como las cuotas por persona. Cuenta tickets y mensajes juntos.
  4. **`TOPE_IA_DIARIO` vale 200 si no está** (cambia D-78, que la pedía
     obligatoria): no hace falta tocar `/etc/stockpot/env` antes del push;
     se pone ahí solo para cambiarla.
- **Paso 5, escrito por Claude el 2026-12-18 (`app-v91`), sin desplegar:**
  maqueta aprobada el mismo día. Migración `018_confirmar_email.sql`
  (`email_confirmado_en`, con `now()` para las cuentas de antes; el tipo de
  enlace `confirmar`; la tabla `uso_ia_global`). `registrar()` ya no abre
  sesión y devuelve la cuenta pendiente si el email está sin confirmar;
  `iniciarSesion()` da `'sin confirmar'` (403); `confirmarEmail()` sirve
  para los dos enlaces (`alta`); `restablecer()` también confirma;
  `borrarSinConfirmar()` en la limpieza. El tope, en `conCuota()`: la cuota
  de la persona y la de la app en una transacción (si falta en una, no se
  cuenta en ninguna; 429 `TOPE_IA`, aviso amarillo en el ticket y el
  Ayudante). Pantallas: "Mira tu correo" en `registro.js`, el aviso de
  Entrar y `componentes/reenviarEnlace.js`; arreglo de `.acceso
  a:not(.boton)`. Probado: 377 pruebas, la migración en desarrollo, el
  flujo entero con el buzón de la terminal (registro sin sesión, repetir
  el registro sin cambiar la contraseña, 401/403 al entrar, reenviar, el
  enlace viejo no vale y el último sí, Entrar → Bienvenida), restablecer
  confirma, el tope (429 sin gastar la cuota de la persona) y la limpieza
  (se va la cuenta vieja con su casa); axe 0 a 375 px en claro y oscuro.
  Cuentas de prueba borradas. Desplegado el mismo día (`e7e9248`, la
  `018` aplicada al arrancar) y **aprobado por el autor en el iPhone**,
  con un correo real de Resend: paso 5 hecho.
- **Paso 6, preguntas contestadas por el autor el 2026-12-18 (D-86):**
  1. **Alertas de cron-job.org:** en la tarea de los avisos, email cuando
     falla, cuando vuelve a funcionar y si se desactiva por fallar
     demasiado (lo configura el autor, con guía).
  2. **Fallo = lo que ya ve cron-job.org:** el VPS caído, un 5xx (Neon
     parado, un error de la app) o más de 30 s. Sin código nuevo: un móvil
     con la suscripción caducada no es un fallo del servidor.
  3. **Repaso de seguridad de la app e `infra/`** desde §9.12 (Versiones 3
     y 4, landing, D-79 a D-85, GA4, el VPS, Caddy, SSH y el despliegue),
     en §9.13; Claude enseña los hallazgos antes de arreglar nada.
  4. **Copias: lo que dé Neon** (sigue D-78): se mira la ventana en su
     panel y se apunta aquí y en `/privacidad`, sin copia propia.
- **Paso 6, repaso de seguridad hecho por Claude el 2026-12-18** (§9.13):
  nada grave. Arreglados, a elección del autor: el límite por email en
  Crear cuenta (`limiteReenviarEmail`, compartido con "Reenviar"),
  `helmet` 8.3.1 y las acciones de GitHub fijadas por commit. 377
  pruebas; el límite, probado en desarrollo (la 4.ª alta al mismo email,
  429). **Falta:** las alertas de cron-job.org y la ventana de Neon (el
  autor), y desplegarlo. Desplegado el mismo día (`7c3eb2f`): las acciones
  por commit funcionan y la 4.ª alta al mismo email da 429 en producción.
- **Paso 6, la ventana de Neon (2026-12-19):** el proyecto `vigia-produccion`
  guarda **6 horas** (Settings › Postgres › History window; el máximo del
  plan gratis, hasta 1 GB de cambios). Un error que estropee datos solo se
  deshace si se ve en esas 6 horas. `/privacidad` lo dice ("hasta 6
  horas"; antes, "en pocos días"; `app-v92`).
- **Paso 6, alertas de cron-job.org (2026-12-19):** puestas por el autor en
  la tarea de los avisos (falla, vuelve a funcionar y se desactiva), al
  email de su cuenta. Paso 6 hecho. Aún no ha llegado ningún aviso de
  verdad: el primero se comprueba en el paso 7.
- **Paso 7, comprobado por Claude el 2026-12-19:** `app-v92` publicada
  (`351507c`); `www`, Render y `http://` llevan a `https://stockpot.es` con
  la misma ruta; axe 0 en producción a 375 px, en claro y en oscuro, en
  `/`, `/entrar`, `/registro`, `/recuperar`, `/privacidad`, `/condiciones` y
  `/confirmar-email`. Del "Hecho cuando" falta ver llegar el email de un
  fallo (una tarea temporal de cron-job.org sin el secreto, que da 401).
  Probado por el autor el mismo día: la tarea temporal (POST sin
  `Authorization`, cada minuto) dio 401 y el email llegó; iba al correo
  antiguo de la cuenta de cron-job.org y el autor lo cambió por el
  actual. Tarea temporal borrada. Paso 7 hecho.
- **Paso 8, preguntas contestadas por el autor el 2026-12-19 (D-87):**
  1. **Los fallos, por email a `hola@stockpot.es`** (con capturas si
     hace falta); nada nuevo que mantener.
  2. **"Contar un fallo" en Perfil:** abre el correo a `hola@` con el
     asunto y la versión de la app ya puestos (maqueta antes).
  3. **El mensaje de invitación, borrador de Claude** con la forma de
     escribir del autor: qué es, instalarla antes de crear la cuenta,
     confirmar el email y dónde contar fallos; lo manda el autor.
  4. **La beta termina tras 2 semanas sin fallos graves** desde que entra
     la primera persona; un fallo grave (no se puede entrar, se pierden
     datos) vuelve a empezar la cuenta cuando se arregla.
- **Paso 8, escrito por Claude el 2026-12-19 (`app-v93`), sin desplegar:**
  maqueta aprobada el mismo día. "Contar un fallo" al final de Perfil
  (`correoFallo()` y `versionApp()` en `perfil.js`; la versión de abajo usa
  la misma función). Probado: el enlace lleva el asunto con `app-v93` y las
  tres preguntas; axe 0 a 375 px en claro y oscuro; 377 pruebas.
  **Invitación de la beta**, escrita por el autor sobre el borrador de
  Claude (la manda él cuando esto esté desplegado):

  > ¡Hola! He terminado Stockpot, una app que he hecho para ayudarte con la
  > cocina, llevar un control de lo que tienes en la nevera o la despensa,
  > organizar las comidas y cenas de la semana y crear recetas nuevas. Me
  > ayudarías mucho si la usas un par de semanas y me cuentas qué falla.
  > 1. Instálala primero (antes de crear la cuenta): abre https://stockpot.es
  >    - iPhone: en Safari, botón Compartir › «Añadir a pantalla de inicio».
  >    - Android: en Chrome, menú ⋮ › «Instalar app».
  > 2. Abre Stockpot desde el icono y crea tu cuenta.
  > 3. Confirma tu email: te llega un enlace (mira en Spam si no lo ves).
  >    Púlsalo, vuelve a la app y entra con tu email y tu contraseña.
  >
  > Si algo falla o no se entiende: en Perfil › «Contar un fallo», o
  > escríbeme a hola@stockpot.es. Una captura ayuda mucho.
  > La parte de IA (leer tickets y el Ayudante) tiene un límite diario.
  > ¡Gracias!

  Desplegado el mismo día (`38eaad7`) y **aprobado por el autor en el
  iPhone**: la fila abre Mail con el asunto y las preguntas puestos (el
  envío falló por la cuenta de Gmail de su Mail, no por la app). Paso 8
  hecho: la beta empieza cuando el autor mande la invitación.

**Hecho cuando:**
- la app se abre en el dominio nuevo y la dirección vieja lleva a él;
- `/privacidad` y las condiciones dicen quién es el responsable, cómo
  contactar y ejercer los derechos, y crear una cuenta pide aceptarlas;
- nadie entra sin haber confirmado su email, y al llegar al tope global
  (`TOPE_IA_DIARIO`) la IA se para con un aviso claro y lo demás sigue;
- un fallo de los avisos llega por email al autor;
- axe 0 en lo nuevo, en claro y en oscuro.

**Fase 26 cerrada el 2026-12-19** con el "ok" del autor (`app-v93`,
`38eaad7`; migraciones hasta la 018; 377 pruebas): se cumplen los cinco
puntos. Quedan fuera de la fase la beta en sí (empieza al mandar la
invitación y acaba tras 2 semanas sin fallos graves, D-87), el tope de IA
probado solo en desarrollo, lo que queda de D-80 (datos móviles en un
partido y `req.ip`) y el LCP de la landing en el iPhone (D-83).

### Servidor propio con IP exclusiva (D-80, dentro de la fase 26)

**Por qué.** Durante los partidos, las operadoras españolas bloquean IPs de
Cloudflare por orden de LaLiga, y Render nos sirve a través de Cloudflare
(comprobado el 2026-12-09: `Server: cloudflare` y `CF-RAY …-MAD` en
`vigia-despensa.onrender.com`). Mientras dura el bloqueo, la app no carga.
Un dominio propio en Render no lo arregla (sigue saliendo por Cloudflare):
hace falta un servidor con una IPv4 solo nuestra. El autor trajo un plan
pensado para una web estática; aquí está ajustado a Stockpot.

**Cuándo.** En el paso 2 de la fase 26, junto con el dominio: así el origen
cambia una sola vez (`onrender.com` → `stockpot.app` servido desde el VPS)
y nadie tiene que reinstalar la app ni reactivar los avisos dos veces.

**Qué cambia y qué no.**
- **Proveedor:** clouding.io (sugerido por el autor), Ubuntu 24.04 LTS, el
  plan más pequeño con 1 o 2 GB de RAM, en España. Cada gasto se pregunta.
- **La app:** Node 22 con Express, como servicio de systemd (`stockpot`,
  `Restart=on-failure`), escuchando solo en `127.0.0.1:3000`. Sin paso de
  build: cada release hace `npm ci --omit=dev`. Express sigue sirviendo
  `web/` con sus cabeceras (helmet y la CSP `'self'`, ya probadas).
- **Delante, Caddy:** HTTPS automático (Let's Encrypt), HTTP/2 y HTTP/3,
  compresión al vuelo (zstd y gzip), HSTS, la variante `www` con 301 y logs
  con rotación. La configuración se valida (`caddy validate`) antes de
  recargarla. El chat del Ayudante va en streaming (SSE): el proxy lleva
  `flush_interval -1`. `trust proxy 1` sigue valiendo (un solo salto), pero
  se comprueba que `req.ip` es la IP real (los límites cuentan por ella).
- **No aplica del plan original:** la precompresión y los recursos con hash
  inmutables (no hay build ni hashes; la caché la lleva el SW con
  `VERSION`) y el service worker y "cero dependencias remotas" (ya están).
  La 404: las rutas las resuelve la app; se comprueba qué devuelven una
  ruta de `/api` y un archivo que no existen.
- **Sigue igual:** la base de datos en Neon (Frankfurt), Resend
  (`correo.alvaroalme.dev`) y Anthropic. El servidor no guarda nada en
  disco: se puede rehacer sin copias.
- **Secretos:** el `.env` de producción (Bitwarden `vigia-produccion`) va
  a `/etc/stockpot/env` (root, grupo de la app, permisos 640) y lo carga
  systemd con `EnvironmentFile`; se pega con `sudoedit`, nunca en la línea
  de comandos ni en el historial. La clave SSH del despliegue se genera, va
  a los secretos de GitHub y a Bitwarden, y se borra del disco. Ningún
  secreto en `infra/`, en la terminal ni en los commits.
- **Despliegue:** hoy es empujar a `main` y Render despliega. Con D-80, un
  workflow de GitHub Actions (las 369 pruebas no usan base de datos: no hace
  falta Postgres en CI). El usuario de despliegue solo puede escribir
  releases (orden forzada, sin shell) y reiniciar la app (una línea de
  sudoers con `systemctl restart stockpot`, nada más).
- **Rollback y migraciones:** la app migra al arrancar y una migración no
  se deshace. El rollback solo vuelve a una release con las mismas
  migraciones; si no coinciden, para y lo explica.
- **Cron:** cron-job.org sigue llamando a `POST /api/tareas/avisos`, ahora
  en el VPS (o un timer de systemd; ver las preguntas). Nunca dos
  servidores con el cron a la vez: los avisos saldrían repetidos.
- **DNS (cambiado por D-81, 2026-12-11):** sin Cloudflare. `stockpot.es`
  en un registrador español con su propio DNS: A (y AAAA si hay IPv6) al
  VPS para `@` y `www`, y CAA solo para `letsencrypt.org`, puestos a mano
  en su panel; `hola@` con la redirección de correo del registrador.
  ~~El dominio comprado en Cloudflare obliga a usar sus nameservers; vale,
  con los registros en "solo DNS".~~
- **Sin dominio todavía:** `<ip>.sslip.io` da HTTPS de verdad y con él
  funcionan el SW y los avisos. Sirve para probar el servidor, no para la
  gente: cada cambio de origen obliga a reinstalar.

**Trampas** (las del plan original que nos tocan, más las nuestras):
saltos de línea de Windows (el repo tiene archivos con CRLF:
`.gitattributes` con `infra/*.sh eol=lf`); los workflows manuales solo se
lanzan desde `main`; el primer certificado tarda (la comprobación reintenta
un par de minutos); el CAA que añade Cloudflare; los tokens mal pegados (se
mira su forma sin enseñar su valor); `pipefail` con bucles o `head` (la
lógica de releases se prueba antes en local); y el streaming del chat
detrás del proxy.

**Preguntas para el paso 1** (contestadas por el autor el 2026-12-09):
1. ¿`stockpot.app` es suyo? **No** (el autor, 2026-12-09). Como ya
   resuelve a IPs de Cloudflare, está registrado por otra persona: el
   dominio se decide de nuevo en el paso 2 de la fase 26, como preveía
   D-78.
2. Cron: **sigue cron-job.org**, solo cambia la URL (avisa por email si
   falla, y así también vigila que el servidor esté vivo).
3. **"Escríbelo tú y explícamelo"**: Claude escribe `infra/` y lo explica
   línea a línea; el autor lo revisa y lo lanza en el servidor.
4. **5 releases**, y Render **30 días** suspendido antes de borrarlo
   (cambiado en el paso 7: encendido y redirigiendo, no suspendido).
5. Mientras se elige el dominio, **se empieza con `<ip>.sslip.io`**: los
   pasos 1 a 4 no lo necesitan, y el DNS y el cambio de origen se hacen de
   una vez cuando esté (2026-12-09).

**Pasos:** 0 reconocimiento (hecho el 2026-12-09: lo de arriba); 1 altas
(clouding.io con guía, la clave SSH pública y el servidor; el dominio si
falta); 2 `infra/provisionar.sh` (usuario administrador con sudo y solo
clave, usuario de despliegue limitado, SSH sin root ni contraseñas,
cortafuegos con 22, 80, 443/tcp y 443/udp, parches automáticos, swap si
hay poca RAM y NTP); 3 Node, el servicio, el `env` y Caddy, probado con
`<ip>.sslip.io`; 4 el workflow de despliegue y el rollback; 5 el dominio
y su DNS (con D-81: el autor compra `stockpot.es` y pone a mano, con guía,
A con TTL bajo, AAAA si hay IPv6 y CAA solo para `letsencrypt.org`; sin
`infra/dns.sh` ni token); 6 el cambio de origen de la
fase 26 (`APP_ORIGEN`, el 301 desde Render, el cron al VPS), la
verificación (`infra/comprobar.sh` reutilizable) e iPhone; 7 Render
suspendido, sin autodeploy, y borrado más tarde con permiso; 8 el runbook
(`docs/servidor.md`: recrear el servidor en menos de 30 min, cambiar la
configuración, rotar claves, rollback con migraciones, qué hacer si
bloquean la IP del VPS y costes).

- **Paso 1, hecho el 2026-12-09:** cuenta en clouding.io y servidor con
  Ubuntu 24.04 en `187.33.147.73`. Clouding solo acepta claves `ssh-rsa`,
  así que root entró con una RSA de un solo uso (con frase de paso en
  Bitwarden), borrada al acabar el paso 2; la del administrador es la
  ed25519 del agente SSH de Bitwarden (`infra/claves/admin.pub`).
- **Paso 2, hecho el 2026-12-09:** `infra/provisionar.sh` (lo escribió
  Claude) y `.gitattributes` con `infra/** text eol=lf`. Usuario `gestor`
  con sudo sin contraseña y solo clave; `despliegue` sin clave hasta el
  paso 4; `sshd_config.d/00-stockpot.conf` (el primer valor gana a
  `50-cloud-init.conf`) probado con `sshd -t` y vuelta atrás si falla;
  ufw, parches con reinicio a las 04:30 UTC, swap de 1 GB y UTC con NTP.
  Trampa: `DEBIAN_FRONTEND=noninteractive` no basta, dpkg preguntó por
  `sources.list.debian.tmpl` de cloud-init; ahora `apt-get` lleva
  `--force-confdef --force-confold`. Comprobado: dos ejecuciones (la
  segunda como `gestor`), y root y las contraseñas dan `Permission denied`.
- **Paso 3, hecho el 2026-12-10:** `infra/instalar-app.sh` (lo escribió
  Claude), `infra/stockpot.service` e `infra/Caddyfile`, y `HOST` opcional
  en `server/config.js` (127.0.0.1 o 0.0.0.0; si falta, lo de antes, así
  que Render no cambia). Preguntas contestadas por el autor: la prueba con
  los datos y claves de producción (las cuentas de prueba tienen la clave
  en este repo público: no se exponen), Node 22 de NodeSource y Caddy de
  su repositorio, los dos comprobando la huella de su clave y con parches
  automáticos (`site=` en unattended-upgrades), y la app solo en
  127.0.0.1. La app corre como `stockpot` (sin shell, systemd endurecido);
  el código es de `despliegue` en `/srv/stockpot/releases/<commit>` con
  `current`; el env en `/etc/stockpot/env` (640), pegado con `sudoedit`
  (a la nota de Bitwarden le faltaba `APP_ORIGEN`). Caddy no comprime
  `application/x-ndjson` y lleva `flush_interval -1`; HSTS lo pone helmet.
  Comprobado en `https://187-33-147-73.sslip.io`: Let's Encrypt, HTTP/2 y
  HTTP/3, zstd, 308 a https, CSP y HSTS, 404 en `/api` y en archivos, el
  3000 cerrado desde fuera, y el autor creó su cuenta real (correo de
  confirmación de Resend) y el chat llega a trozos. Sin medir: que
  `req.ip` sea la IP real (Caddy pone `X-Forwarded-For` y descarta la que
  trae la petición).
- **Paso 4, hecho el 2026-12-10:** despliegue con GitHub Actions (lo
  escribió Claude). `.github/workflows/desplegar.yml`: en cada push a
  `main`, `npm test` y luego `git archive HEAD | ssh servidor publicar
  <commit>`; a mano, "Run workflow" con `volver`. En el servidor,
  `despliegue` solo puede lanzar `infra/desplegar.sh` (instalado como
  `/usr/local/bin/stockpot-desplegar`, con `restrict,command=` en su
  `authorized_keys` y sudo solo para `systemctl restart stockpot`):
  `publicar`, `volver [<commit>]` y `estado`, con `flock`, enlace
  `current` atómico, `/api/salud` y vuelta sola a la anterior si la nueva
  no responde, 5 releases, y `volver` no va a una release a la que le
  falte una migración. `infra/probar-desplegar.sh` lo prueba en una
  carpeta temporal (pasado en el servidor). La clave ed25519 se creó en
  Bitwarden: la pública en `infra/claves/despliegue.pub`, la privada en el
  secreto `CLAVE_DESPLIEGUE`, y la huella del servidor en
  `infra/claves/servidor.known_hosts`. Trampa: el secreto, pegado en la
  web de GitHub, perdió los saltos de línea, y con `Get-Clipboard -Raw |
  gh secret set` PowerShell 5.1 le pone una BOM delante; se guarda con
  `gh secret set CLAVE_DESPLIEGUE --body (Get-Clipboard -Raw)`.
  `preparar-ssh.sh` quita los `\r` y comprueba que la privada es la
  pareja de `despliegue.pub`. Comprobado: `d1f9d74` publicado por Actions
  (salud 200), `volver` a `a1bfdf420879` y otro `volver` de vuelta, y
  `ssh despliegue@… bash` no da terminal. Render sigue desplegando de
  `main` a la vez hasta el paso 6.
- **Paso 5, hecho el 2026-12-11:** el autor compró `stockpot.es` en
  DonDominio (con su plan gratis "Redirección y Parking", que trae la zona
  DNS) y puso a mano: `A` en `@` y en `www` a `187.33.147.73` con TTL de
  10 min (el mínimo del panel) y `CAA 0 issue "letsencrypt.org"` en `@`
  (`www` la hereda). Se borraron el `ANAME` y el comodín del parking y los
  `CNAME` de `www`, `bbdd` y `ftp`. Sin `AAAA`: el VPS no tiene IPv6. Se
  `hola@` necesita el Alojamiento Mini (lo confirmó DonDominio, que también
  confirmó la CAA en el plan gratis): el autor decidió el 2026-12-11 que en
  la beta no hay `hola@` y se contrata al lanzar. Así que se borran los
  `CNAME` de correo de DonDominio, el SPF pasa a `v=spf1 -all` y se añade
  `_dmarc` con `v=DMARC1; p=reject` (nadie envía correo como
  `stockpot.es`). Al contratar el Mini, mirar que `@` y `www` siguen en el
  VPS. Trampa: el panel lo dio por activo antes
  de que Red.es publicara la delegación en `.es`, y hubo unas horas de
  "no existe". Comprobado: Google, Cloudflare y Quad9 dan la IP para los
  dos nombres y la CAA. `Resolve-DnsName` no pregunta CAA: se miró con
  `dns.Resolver.resolveCaa` de Node.
- **Paso 6, hecho el 2026-12-11:** la app en `https://stockpot.es` (lo
  escribió Claude). Preguntas contestadas por el autor: Render redirige
  todo con 301 (la app instalada desde allí se borra y se instala de
  nuevo), sslip.io deja de responder (solo era para probar) y "Escríbelo
  tú". `REDIRIGIR_A`, opcional en `server/config.js` (solo `https://`) y
  `middlewares/redireccion.js`: si está, el servidor no sirve nada y
  manda cada petición a la misma ruta del origen nuevo (si la ruta no
  empieza por `/`, a la portada); solo está en Render. `infra/Caddyfile`
  con `www` → 301. `infra/comprobar.sh <dominio> [dirección vieja]`: solo
  lee y vale desde Git Bash (el protocolo y el emisor del certificado los
  mira `openssl`, porque el curl de Git Bash no sabe HTTP/2). Orden
  seguido: push (sin efecto), `APP_ORIGEN` y `VAPID_SUJETO` a
  `https://stockpot.es` con `sudoedit` e `instalar-app.sh stockpot.es`,
  `comprobar.sh`, cron-job.org al VPS (Test run 200) y después
  `REDIRIGIR_A` en Render, para que no hubiera dos crons a la vez ni un
  rato sin avisos; luego Bitwarden y el iPhone. Comprobado: las 13
  pruebas de `comprobar.sh` (con `vigia-despensa.onrender.com` → 301) y el
  autor reinstaló la app en el iPhone, entró y los avisos y el chat van.
  Sin medir todavía: Lighthouse en móvil y que `req.ip` sea la IP real.
- **Paso 7, hecho el 2026-12-11:** Render sin Auto-Deploy (se queda en
  `b1a8aa2`) y, en vez de suspendido, **encendido y redirigiendo hasta el
  2027-01-10** (lo eligió el autor): suspendido no respondería y
  `onrender.com` dejaría de llevar a `stockpot.es`. Es el plan gratis, así
  que no cuesta nada; sin el cron se duerme y la primera visita tarda en
  dar el 301. Volver atrás si fallara el VPS: quitar `REDIRIGIR_A` en
  Render y devolverle el cron. El 2027-01-10 se borra el servicio (con
  permiso del autor), y con él la copia de los secretos de producción que
  guarda Render.
- **Paso 8, hecho el 2026-12-11:** el runbook `docs/servidor.md` (lo
  escribió Claude): qué hay y dónde, el día a día, cambiar la
  configuración, volver atrás (con migraciones), rehacer el servidor en
  menos de 30 minutos, rotar claves, qué hacer si bloquean la IP y costes
  (los precios del VPS y del dominio, por apuntar). Criterios de abajo,
  comprobados ese día: el provisionado, el despliegue y el rollback (pasos
  2 y 4); el dominio, el certificado y los 301 y HTTP/2, HTTP/3,
  compresión y cabeceras (`comprobar.sh`, paso 6); el chat y un aviso en
  el iPhone (el autor, paso 6); la landing sin errores de consola salvo el
  401 esperado de `/api/yo` sin sesión, y el SW activo en Chromium (en el
  navegador de Claude no se registra: es cosa de ese navegador).
  Lighthouse en móvil sobre la landing: rendimiento 75, accesibilidad 100,
  buenas prácticas 96 y SEO 100; el servidor responde en unos 100 ms, pero
  el LCP sale en 7,9 s con la red lenta simulada (es el contenido de la
  landing, no el servidor). **Quedan:** que cargue con datos móviles
  durante un partido (el próximo de LaLiga) y medir que `req.ip` es la IP
  real.

**Hecho cuando:**
- el provisionado aguanta dos ejecuciones; se entra con el usuario nuevo y
  root y las contraseñas quedan rechazados;
- un push a `main` publica en minutos, y el rollback va y vuelve;
- `stockpot.es` (D-81) resuelve a la IP del VPS, con el certificado de Let's
  Encrypt, y las direcciones viejas responden 200 o 301;
- HTTP/2, HTTP/3, compresión y cabeceras correctas; Lighthouse en móvil;
  un recorrido sin errores de consola; el chat llega en streaming y un
  aviso push llega al iPhone;
- la app carga en el iPhone con datos móviles durante un partido.

### Analítica con Google Analytics 4 (D-82) — hecha el 2026-12-12

**Por qué.** El autor quiere ver cuánta gente hay en la app en tiempo real,
cuánto tiempo pasa de media y en qué pantallas. En la sesión de D-80 se
compararon unas métricas propias, Umami (sin cookies) y GA4, y el autor
eligió **GA4** porque saber usarlo le ayudará a encontrar trabajo. Se mide
**por pantalla y en agregado**: no se sigue a cada persona (sin `user_id`,
sin Google Signals, sin publicidad).

**Consentimiento (Consent Mode v2, modo básico).** La AEPD (guía de
cookies, 2025) trata las cookies de GA como no esenciales: hace falta
consentimiento antes. **No se carga nada de Google hasta "Aceptar"**: ni
`gtag.js` ni una petición. "Rechazar" se ve igual que "Aceptar". La
decisión se guarda en el dispositivo (`localStorage`, con su fecha) y no en
la cuenta: vale también sin sesión (la landing) y no cambia al cerrar
sesión. A los **24 meses** se vuelve a preguntar (lo que recomienda la
AEPD).

- Preguntas para el paso 1: contestadas por el autor el 2026-12-11 (D-82),
  viendo la maqueta en claro y oscuro a 375 px:
  1. **El aviso es una ventana** (`<dialog>` con velo, como los avisos de
     la IA, D-57) **con la cara del gorro** (`gorro-cara.webp`) a la
     izquierda del título. Se eligió entre una tarjeta abajo que no
     bloquea, la ventana sin gorro y la ventana con el gorro asomando por
     arriba (como Entrar, D-79). Título "¿Me dejas contar las visitas?";
     "Rechazar" y "Aceptar" con el mismo estilo y tamaño
     (`boton--secundario` los dos) y "Más información" a `/privacidad`.
     Sale la primera vez que se abre la app, en cualquier pantalla, hasta
     que se conteste; en `/privacidad` no (ahí está el interruptor).
  2. **Se cambia arriba de `/privacidad`** (P-18), con un interruptor
     "Estadísticas de uso"; se llega desde Perfil › Privacidad y también
     sin sesión.
  3. **La landing también se mide**, con el mismo aviso: así se ve cuánta
     gente llega y cuántos crean la cuenta.
  4. **Eventos, además de `page_view`:** `sign_up` y `login` (los
     recomendados de GA4, con `method: 'email'`), `ticket_escaneado`,
     `mensaje_ayudante` y `receta_cocinada` (solo que pasó: nunca el texto,
     los productos ni la receta), y el parámetro `modo_app` (`instalada` o
     `navegador`) en todos.
  5. **El ID de medición (`G-…`) es una constante en el código**: es
     público (el navegador lo ve igual), así que no va en `config.js`.
  6. **Solo se mide en `stockpot.es`:** en `localhost` el aviso sale y la
     decisión se guarda, pero no se carga Google; las pruebas no ensucian
     los datos.
  7. **La cuenta y la propiedad de GA4 las crea el autor** con guía,
     después de esta documentación.
- **Qué se manda en cada pantalla:** `page_view` a mano (`send_page_view:
  false` en el `config`) cada vez que el router pinta una pantalla
  (`pintar()`: cubre `navegar()`, Atrás y la primera carga; repintar al
  volver la conexión no cuenta). Como dirección va **el patrón de la ruta**
  (`/producto/:id`, sin `?buscar=` ni otros parámetros) y como título **el
  nombre fijo de la pantalla**, nunca el de una receta o un producto: si
  la ruta tiene parámetros (`/receta/:id`, `/plan/:fecha`), el título es
  también el patrón; la que no existe va como `/no-existe`. La landing se
  distingue de Inicio por el título (las dos son `/`). Con `set`, esa
  dirección y ese título valen también para lo que GA envía solo
  (`user_engagement`). Si acepta en mitad de una pantalla, esa cuenta.
  La decisión vive en `compartido/analitica.js` (`decisionVigente()`,
  probada con `node:test`) y se guarda en `localStorage` como
  `vigia:analitica`.
- **Cómo se carga:** un archivo propio (`web/js/analitica.js`) crea
  `dataLayer` y `gtag()`, pone el consentimiento por defecto denegado
  (`ad_storage`, `ad_user_data`, `ad_personalization` y
  `analytics_storage`) y, solo con "Aceptar" y en `stockpot.es`, añade el
  `<script async>` de `gtag.js` y concede `analytics_storage` (lo de
  publicidad sigue denegado), con `allow_google_signals: false` y
  `allow_ad_personalization_signals: false`. **Nada en línea:** la CSP
  sigue sin `'unsafe-inline'`.
- **Cambiar a "no" después:** `gtag('consent', 'update', …)` denegado, la
  bandera `ga-disable-G-…` y se borran las cookies `_ga` y `_ga_…`.
- **CSP** (`server/app.js`): se abre solo lo que pide GA sin publicidad
  según la guía oficial de Google ("Google Analytics without any Ads
  features"): `script-src` a `https://www.googletagmanager.com`; `img-src`
  a `https://www.googletagmanager.com` y `https://*.google-analytics.com`;
  `connect-src` a esos dos y, según la guía, `https://*.google.com`. En su
  paso se deja **solo lo que pida de verdad** (pestaña Red, con "Aceptar")
  y se apunta aquí. El Service Worker no toca peticiones de otro origen
  (`sw.js` las deja pasar), así que no cambia.
- **Privacidad** (P-18): un apartado "Estadísticas de uso" con el
  interruptor, qué se mide y qué no, que Google está en EE. UU. (Marco de
  Privacidad de Datos UE-EE. UU.), cuánto se guardan los datos y cómo
  cambiarlo; y se corrige "Uso una sola cookie… ni estadísticas de uso".
  Entra también en los textos legales de la fase 26 (paso 4).
- **La propiedad de GA4** (paso 2, hecho el 2026-12-12): ID de medición
  **`G-YYJY0SYER6`**, flujo web de `stockpot.es` con la medición mejorada
  apagada (las páginas las mando yo), Google Signals y datos compartidos
  desactivados, conservación de datos de eventos de **2 meses** y la
  dimensión personalizada "Modo de la app" (ámbito Evento, parámetro
  `modo_app`). La adenda de tratamiento de datos no hace falta: Google la
  da por incluida en las cuentas del EEE. El contenedor `GTM-…` que creó
  el asistente no se usa (Tag Manager pide código en línea).
- Pasos: 1 documentación (D-82; hecho el 2026-12-11); 2 el autor crea la
  cuenta y la propiedad (guía) y saca el ID (hecho el 2026-12-12); 3 `analitica.js`, la decisión
  guardada con su caducidad (con pruebas) y `page_view` en `pintar()` (hecho el
  2026-12-12); 4
  la ventana del aviso (`componentes/avisoAnalitica.js`) y el interruptor
  y el apartado en `/privacidad` (hecho el 2026-12-12: el aviso de la IA espera
  a que se cierre este con `avisoAnaliticaCerrado()`; el interruptor es
  una casilla con `role="switch"` y el atributo `switch`, que Safari
  pinta como los de iOS); 5 la CSP y los eventos (hecho el 2026-12-12: la CSP con la lista de la guía,
  pendiente de recortarla en el paso 6 mirando la pestaña Red en
  `stockpot.es`; `contarEvento()` en Registro, Entrar, Ticket, Ayudante y
  La he cocinado); 6 `sw.js`
  (`VERSION` y `ARCHIVOS`), `npm test`, axe, 375 px en claro y oscuro,
  desplegar e iPhone (desplegado el 2026-12-12 en `app-v89`; en
  `stockpot.es`, "Rechazar" no pide nada fuera y "Aceptar" solo pide
  `gtag/js` a `www.googletagmanager.com` y `g/collect` a
  `region1.google-analytics.com`, sin avisos de la CSP, así que se quita
  `https://*.google.com` de `connect-src`; `*.google-analytics.com` sigue
  con comodín porque la región la elige Google, y `img-src` con los dos
  porque es el plan B si el navegador no puede usar `fetch`). **Cerrada
  el 2026-12-12:** Tiempo real de GA4 muestra las visitas (el PC y el
  iPhone del autor) y el autor lo aprueba en el iPhone (los dos avisos en
  orden, `modo_app` y el interruptor).

**Hecho cuando:**
- con "Aceptar", el informe de Tiempo real de GA4 muestra la visita y los
  cambios de pantalla;
- con "Rechazar" (o sin contestar), no sale ninguna petición a Google
  (comprobado en la pestaña Red);
- la CSP no tiene más excepciones que las de GA, y ninguna en línea;
- `npm test` en verde, axe 0 y la ventana a 375 px en claro y oscuro;
- el autor lo aprueba en el iPhone (`https://stockpot.es`).

### LCP de la landing (D-83) — escrito el 2026-12-12, sin aprobar todavía

Al cerrar D-80, Lighthouse en móvil daba a la landing un LCP de 8,4 s
(rendimiento 75). El LCP era la cocina (`cocina.webp`, debajo de la
portada) y lo retrasaban dos cosas: las 8 capas de la cocina (unos 1,2 MB,
2048 px a calidad 90) se pedían a la vez y se repartían la red lenta, y no
se pintaba nada hasta cargar los unos 95 módulos que `app.js` importaba de
golpe (5 o 6 niveles seguidos) y después `/api/yo`. Medido con un proxy
HTTP/2 que da lo mismo que producción (8,3 s), y probado por separado: un
`preload` de la imagen no ayuda (llega antes, pero el `<img>` lo crea el JS).
Lo escribe Claude ("Escríbelo tú y explícamelo"); la landing se ve igual.

- **A. Las capas, después de la portada** (`landing.js`): `crearImagen()`
  deja la dirección en `data-src` y `pedirCapas()` la pone cuando la
  portada ya está decodificada y pintada (dos fotogramas) o ha fallado.
  Debajo de la portada no se ven.
- **B. Pantallas al abrirlas** (`app.js`): las 38 pantallas pasan de
  `import` a `perezosa(() => import(…), 'pantallaX')`; la landing baja 21
  archivos de JS (unos 77 KB) en vez de 95 (265 KB). El Service Worker las
  sigue precacheando todas (`ARCHIVOS`), así que sin red abren igual.
- **C. Portada del móvil de 1536 px a calidad 80** (`cocina-portada-1536.webp`,
  183 KB frente a 360): `srcset` con la de 2048 y `sizes="105vw"`. En el
  iPhone se ve a unos 1140 px; en el ordenador sigue la de 2048. Con
  "100vw", Chrome la contaba como ampliada (la cocina sale un poco más
  ancha que la pantalla) y el LCP volvía a la cocina de debajo. Sale de
  `ilustraciones-originales/preparar.py` (una línea más, la del autor) y
  va en `ILUSTRACIONES` de `sw.js`.

Medido: 2,4 s con el proxy HTTP/2 (rendimiento 97; el LCP ya es la
portada), 371 pruebas en verde y todas las pestañas abren. En local
(HTTP/1.1, sin compresión) sale más alto y no se compara.

En producción (`app-v88`, 2026-12-12): LCP de 2,6 s en tres pasadas de
Lighthouse móvil (antes 7,9 s), rendimiento 97, FCP 0,9 s y Speed Index
1,4 s. Se queda 0,08 s por encima de 2,5 s y el autor lo acepta: bajarlo
pedía la portada a calidad 75 (unos 110 ms menos), y eso ya se nota.

**Hecho cuando:** Lighthouse en móvil en `https://stockpot.es` da el LCP
por debajo de 2,5 s (o el autor acepta el motivo), y el autor lo aprueba
en el iPhone.

---

## 11. Registro de decisiones

| # | Fecha | Decisión | Opción elegida | Motivo |
|---|---|---|---|---|
| D-01 | 2026-10-18 | Quién usa la app | **Abierta a cualquiera**: registro e inicio de sesión | Proyecto de portfolio que se pueda enseñar y usar por otras personas. Implica autenticación completa, aislamiento de datos entre usuarios, RGPD (SEC-04) y control del gasto de Claude. |
| D-02 | 2026-10-18 | Qué datos van al servidor | **Todo**: las 6 tablas del esquema original | "La he cocinado" y "guardar receta" son una transacción SQL real; el programador de avisos lee tuppers, plan y hora del aviso de la propia base de datos; mismos datos en todos los dispositivos. |
| D-03 | 2026-10-18 | De quién es cada dato | **Por hogar compartido**: tablas `hogares` y `miembros`; los datos llevan `hogar_id`; se invita con un código | Refleja el uso real (una casa, `PERSONAS = 2`): una nevera compartida y avisos para cada miembro. Implica invitaciones, salir del hogar y qué pasa al borrar una cuenta. |
| D-04 | 2026-10-18 | Identificación de usuarios | **Email + contraseña propios**: hash con `crypto.scrypt` (incluido en Node), sesión en tabla `sesiones` con cookie `HttpOnly`, `Secure` y `SameSite`; recuperación por email en una fase posterior | Sin dependencias para la parte crítica y entendible de punta a punta, así que se puede defender en una entrevista. |
| D-05 | 2026-10-18 | Quién paga las llamadas a Claude | **Key del servidor + cuota por usuario**: key en variable de entorno, workspace con límite de gasto en la consola y cuota diaria por usuario en la base de datos | Resuelve SEC-02 tal como recomienda la auditoría; gasto con techo; la key nunca llega al navegador. |
| D-06 | 2026-10-18 | Motor de base de datos y alojamiento | **PostgreSQL en Neon** (plan gratuito) | Postgres real con transacciones, CHECK, FK, UNIQUE y ON DELETE CASCADE / SET NULL, igual que el esquema original. El plan gratuito no caduca (el de Render caduca a los 30 días). Se suspende tras 5 min sin uso, lo que se acepta. |
| D-07 | 2026-10-18 | Hosting del backend y del frontend; programador de avisos | **Un servicio Node en Render** (gratuito) que sirve la API y el frontend **en el mismo origen**, más **cron-job.org** llamando a `POST /api/tareas/avisos` con un secreto cada 5 min | 0 €; sin CORS; esas llamadas evitan que Render se duerma (se duerme a los 15 min); los avisos llegan como mucho 5 min tarde. *Se sustituirá por D-80 (un VPS propio) al pasar al dominio.* |
| D-08 | 2026-10-18 | Acceso a la base de datos | **SQL directo con `pg`**: consultas parametrizadas, transacciones `BEGIN`/`COMMIT`/`ROLLBACK` explícitas y migraciones `.sql` numeradas con tabla `schema_migrations` | Todo el SQL es visible y se puede explicar línea a línea; un solo paquete. |
| D-09 | 2026-10-18 | Funcionamiento sin conexión | **Solo lectura con caché**: el Service Worker guarda la estructura de la app y la última copia de los datos consultados; sin red, las escrituras se deshabilitan explicando por qué | Nunca hay datos a medias ni conflictos entre miembros del hogar; "La he cocinado" sigue siendo atómico. |
| D-10 | 2026-10-18 | Servidor HTTP | **Express 5** | Estándar de facto y muy documentado; trae el límite de tamaño del cuerpo y los archivos estáticos; captura los errores de las funciones `async`. |
| D-11 | 2026-10-18 | Envío de Web Push | **Paquete `web-push`** (VAPID + cifrado RFC 8291) | La criptografía no es el núcleo de la app; la librería de referencia devuelve 404/410 para borrar las suscripciones caducadas. |
| D-12 | 2026-10-18 | Utilidades de seguridad | **`helmet`** para las cabeceras HTTP (con una CSP propia); **código propio** para leer la cookie de sesión y para el límite de peticiones; variables de entorno con `node --env-file` (sin `dotenv`) | Cabeceras probadas en producción; el resto son pocas líneas que se pueden explicar. |
| D-13 | 2026-10-18 | Formato de los avisos push | **Declarative Web Push** (`web_push: 8030`, `notification`, `navigate`) **+ Service Worker que lee el mismo JSON** | En iOS 18.4+ el aviso se ve aunque falle el Service Worker; en el resto de navegadores lo muestra el Service Worker. Un solo formato para todos. |
| D-14 | 2026-10-19 | Evitar agotar las horas de cómputo de Neon | **Próximo aviso en memoria** (§7.3): el ping solo consulta la base de datos cuando toca avisar | Consultar la base de datos cada 5 min la mantendría despierta 744 h/mes (≈ 186 CU-h > 100 gratis). Así Neon duerme casi todo el día y se mantiene la precisión de 5 min. |
| D-15 | 2026-10-19 | Cuota diaria de IA | **10 llamadas por persona y día** (`CUOTA_IA_DIARIA`), además del límite de gasto mensual en la consola | Sobra para un uso normal (un ticket y algunas tandas de recetas) y pone techo al gasto aunque alguien abuse. **Cambiada por D-48:** queda para el ticket; el chat tiene su propia cuota. |
| D-16 | 2026-10-19 | Hogares por persona | P-01 aceptada: **un solo hogar**; al unirse a otro, el hogar anterior se borra si se queda vacío (con confirmación) | Ver P-01 |
| D-17 | 2026-10-19 | Contraseña y sesión | P-02 aceptada: **10–128 caracteres**, sesión de **30 días** | Ver P-02 |
| D-18 | 2026-10-19 | Envío del ticket | P-03 aceptada: **base64 en JSON**, foto reducida con `<canvas>` | Ver P-03 |
| D-19 | 2026-10-19 | Código compartido | P-04 aceptada: carpeta **`compartido/`** con módulos ES | Ver P-04 |
| D-20 | 2026-10-19 | Pruebas | P-05 aceptada: **`node:test`** | Ver P-05 |
| D-21 | 2026-10-19 | Idempotencia | P-06 aceptada: **`clave` UUID** en lote y cocinar | Ver P-06 |
| D-22 | 2026-10-19 | Descuento mayor que lo disponible | P-07 aceptada: **409** y revisión | Ver P-07 |
| D-23 | 2026-10-19 | A quién avisar | P-08 aceptada: **todos los dispositivos de todos los miembros** | Ver P-08 |
| D-24 | 2026-10-19 | Pruebas en el iPhone | P-09 aceptada: **contra Render (HTTPS)** | Ver P-09 |
| D-25 | 2026-10-19 | Recuperar contraseña | P-10 aceptada: **fase 8** | Ver P-10 |
| D-26 | 2026-10-19 | Tareas de cron-job.org | P-11 aceptada: **una sola tarea cada 5 min** | Ver P-11 |
| D-27 | 2026-10-19 | Navegación entre pestañas (fase B) | **Barra inferior en el móvil; barra lateral desde 768 px** | Patrón de iOS en el móvil; en tablet y PC aprovecha el ancho sin barra abajo. |
| D-28 | 2026-10-19 | Pantallas que eran modales (fase B) | **Páginas con URL propia y "‹ Atrás"**; solo las confirmaciones (los `Alert` de Expo) usan `<dialog>` con `showModal()` | Funcionan el gesto atrás y el botón del navegador, se abren desde un aviso y el navegador gestiona el foco, `Esc` y el fondo inerte. |
| D-29 | 2026-10-19 | Tipografía (fase B) | **Fuente del sistema** (`system-ui`, San Francisco en iPhone) con los tamaños de `tema.ts` y el tamaño de texto de iOS | 0 KB, funciona sin red y no envía datos a terceros. *Ampliada por D-45: los títulos y la marca usan Bricolage Grotesque; el texto sigue con la del sistema.* |
| D-30 | 2026-10-19 | Iconos (fase B) | **SVG propios en línea** con `currentColor`, siempre con texto y `aria-hidden` (salvo en la cabecera: solo el icono, D-55) | Toman el color del tema y no hay dependencias. |
| D-31 | 2026-10-19 | Recetas sugeridas sin guardar (fase B, era P-12) | **En el servidor**: tabla `sugerencias` (JSONB) por hogar; cada generación sustituye a la anterior; caducan a los 7 días | Cada generación gasta cuota de IA: no se pierden al recargar, se ven en todos los dispositivos y las comparte el hogar. **Cambiada por D-48:** las propuestas de la IA son tarjetas del chat (guardadas con la conversación, por persona); la tabla `sugerencias` se revisa en la fase 8. **Cerrada por D-51:** la tabla no se crea. |
| D-32 | 2026-10-19 | Fecha de caducidad (fase B, era P-12) | **`<input type="date">` nativo** + botón "Quitar fecha"; validación igual en el servidor | Rueda nativa en iOS, sin errores de formato ni librerías; el motivo de Expo (no añadir dependencias de calendario) desaparece en la web. |
| D-33 | 2026-10-22 | Nombre de la carpeta del backend (fase 0) | **`server/`** en lugar de `servidor/`; las subcarpetas y los archivos siguen en español | Preferencia del autor. Se actualizan los scripts de `package.json` y las rutas de esta documentación. |
| D-34 | 2026-10-22 | Dónde guardar los secretos de desarrollo para usarlos en varios ordenadores | **Bitwarden** (plan gratuito), nota segura con el `.env`, contraseña maestra única y verificación en dos pasos con app de autenticación | Gestor probado y auditado en lugar de uno propio; sincroniza entre los PC y el iPhone; los secretos nunca pasan por git, el email ni la mensajería. |
| D-35 | 2026-10-27 | Estilo de comillas en JavaScript | **Comillas simples** (`'texto'`) en todo el proyecto; *template literals* (`` `…${x}…` ``) solo cuando hay variables dentro. JSON sigue con dobles porque su formato lo exige | Un solo estilo en todo el código; es el que ya usaban la app Expo y `server/config.js`. |
| D-36 | 2026-10-27 | Región de Neon (fase 1) | **Frankfurt** (`aws-eu-central-1`) | Dentro de la UE (RGPD) y la más cercana a España que ofrece Neon. No se puede cambiar después sin migrar. El servicio de Render también está en **Frankfurt** (comprobado el 2026-11-11 en su panel; la región de Render tampoco se cambia después), así que la base de datos y el servidor están en la UE, como dice `/privacidad` (P-18). |
| D-37 | 2026-10-27 | Versión de PostgreSQL (fase 1) | **PostgreSQL 18** | La más reciente que admite Neon, con más años de soporte. Cumple el mínimo de PostgreSQL 15 que exige `ON DELETE SET NULL (receta_id)`. |
| D-38 | 2026-10-27 | Conexión a Neon: *pooled* o directa (fase 1) | **Directa para todo**: una sola `DATABASE_URL`, sin `-pooler` | La conexión *pooled* de Neon usa PgBouncer en modo transacción, donde no funcionan los bloqueos consultivos de sesión (`migrar.js`) ni `SET` ([Neon: connection pooling](https://neon.com/docs/connect/connection-pooling)). Un solo servidor con su `pg.Pool` usa muy pocas de las 97 conexiones directas disponibles a 0,25 CU. |
| D-39 | 2026-10-27 | Hogar de desarrollo de la fase 1 | **Script de semilla aparte** (`npm run semilla`) que crea el hogar de prueba si no existe y se niega a ejecutarse con `NODE_ENV=production`; la migración 001 solo crea tablas | Separa el esquema (que va a todas las bases de datos) de los datos de prueba (solo en desarrollo): una migración aplicada no se puede editar, y un hogar falso se quedaría para siempre en producción. |
| D-40 | 2026-10-29 | Dónde se validan los datos de entrada (fase 1) | **`compartido/validacion.js`**: las mismas funciones (`validarProducto`…) para la API y el formulario; el servidor valida SIEMPRE aunque el navegador ya lo haya hecho | Mismas reglas y mismos mensajes en los dos lados, imposibles de desincronizar (idea de D-19). `server/validacion/` queda solo para lo que no usa el formulario (ids, parámetros de URL). |
| D-41 | 2026-10-30 | Identidad visual propia (sustituye `DISENO_UI.md` §2.1 y los radios de §2.2) | **Base crema + botones salvia**: fondo `#faf6ee` / `#18130e`, primario salvia `#488063` (claro, paso 55) / `#71b591` (oscuro, paso 34); escalas de color en pasos de **Fibonacci** (1–89) calculadas en OKLCH; radios de Fibonacci (8, 13, **21 px en los botones**, píldora). Dos tokens nuevos: `--color-primario-texto` (el salvia de 55 no llega a 4,5:1 como texto sobre crema) y `--color-borde-control` (bordes de campos ≥ 3:1, WCAG 1.4.11). Éxito usa la familia salvia. Peligro y aviso, sin cambios | Proyecto de portfolio: identidad propia en vez de copiar Expo. Todos los pares de texto medidos ≥ 4,5:1 en los dos modos (tabla en `DISENO_UI.md` §2.1). La letra del sistema (D-29) no cambia. *Sustituida por D-45 el 2026-11-07.* |
| D-42 | 2026-10-30 | Autocompletado del nombre del producto | **Historial del hogar + lista fija**: primero los nombres que el hogar ya ha tenido (`GET /api/productos/nombres`, con su unidad y ubicación de la última vez, que se proponen al elegir); después, alimentos comunes de `compartido/sugerencias.js`. **Desplegable propio** con el patrón *combobox* de ARIA (no `<datalist>`) | Aprende de lo que compra cada casa y ahorra escribir la unidad y el sitio. La lista fija sirve desde el primer día y sin red. El `<datalist>` no se puede adaptar a la identidad (D-41) y en iOS se ve en la barra del teclado. Sin tildes en la búsqueda del servidor de momento ("platano" no encuentra "Plátano"): haría falta la extensión `unaccent`, que es un cambio en la base de datos. |
| D-43 | 2026-11-02 | Parámetros de scrypt (fase 2) | **N = 2¹⁴, r = 8, p = 5** (16 MiB y unos 280 ms por hash en el PC de desarrollo), sal de 16 bytes, hash de 64 bytes, guardado como `scrypt$N$r$p$sal$hash` en base64 | OWASP da cinco configuraciones con la misma seguridad mínima (de 128 MiB con p = 1 a 8 MiB con p = 10). Con 512 MB en Render, 128 MiB por login permitiría 3 o 4 a la vez; con 16 MiB caben de sobra. Al guardar los parámetros con el hash, se pueden endurecer sin romper las cuentas existentes. |
| D-44 | 2026-11-05 | Base de datos de producción (fase 3) | **Un proyecto NUEVO de Neon**, también en Frankfurt y con PostgreSQL 18, solo para producción. Render recibe su cadena de conexión en `DATABASE_URL`; la de desarrollo se queda en el `.env` del PC | Separa por completo los datos reales de los de prueba (las cuentas de prueba tienen sus contraseñas en `CLAUDE.md`, que es público). Cada proyecto tiene su propio 1 GB y sus 100 CU-h. Una rama del mismo proyecto copiaría los datos de prueba y compartiría las horas de cómputo. |
| D-45 | 2026-11-07 | Nombre comercial e identidad visual (fase 3; sustituye a D-41 y amplía D-29) | **"Vigía"**, con el icono "ojo-hoja" (almendra crema con pupila azafrán sobre verde pino). Paleta: fondo papel `#f6f5f0` / `#121614`, superficie blanca `#ffffff` / `#1b201d`, primario **verde pino** `#1d5e47` / `#6fcf9f`, acento **azafrán** `#a87108` / `#f2c14e` (solo gráficos). Tokens nuevos de caducidad `ok` / `pronto` / `caducado` (peligro, aviso y éxito pasan a ser sus alias) y `--color-superficie-2`. Radios 6 / 10 / 14 px y píldora. Títulos y marca con **Bricolage Grotesque** (OFL, variable, 41 KB) alojada en `web/fuentes/` por la CSP `'self'`; el texto sigue con la fuente del sistema. La caducidad se muestra como etiqueta con texto e icono distinto (aspa, reloj, punto) | La app sirve para **controlar lo que hay en casa y no tirar comida**, no para improvisar recetas: "Vigía" es quien vigila la despensa y avisa a tiempo. Diseño plano y sobrio de herramienta (recomendación de ui-ux-pro-max para inventario y lista de la compra). El verde pino da 7,65:1 con el texto del botón (el salvia daba 4,62). Todos los pares medidos ≥ 4,5:1 en texto y ≥ 3:1 en bordes, en los dos modos (`DISENO_UI.md` §2.1). Una sola fuente web, solo en títulos: conserva el tamaño de letra de iOS y pesa poco. La carpeta y el repositorio siguen llamándose `recetas-nevera-pwa`. *Sustituida por D-59 el 2026-11-25.* |
| D-46 | 2026-11-08 | Bienvenida P-03 (decidida al cerrar la fase 3) | **Se hace entera en la fase 4**, con sus 3 pasos (tu casa con el nombre editable, instalar la app y activar los avisos). Hasta entonces, el registro lleva al inventario | Su sentido es llevar a instalar la app y activar los avisos; sin avisos (fase 4) el paso de instalar pierde el porqué. El paso 1 necesita `PATCH /api/hogar`, que también está pendiente. Hacerla a trozos obligaría a rehacerla. Desde D-56 (2026-11-18), 4 pasos: primero "Este eres tú". |
| D-47 | 2026-11-09 | Límite de los PDF del ticket y versión de la API de Claude (fase 5) | **PDF ≤ 20 MB** (no 25 como en `ticket.ts`): en base64 ocupa un tercio más y 25 MB serían ~33 MB, por encima del máximo de 32 MB por petición de la API. **`anthropic-version: 2023-06-01`**, como en Expo; la `2026-10-21` no cambia nada de esta petición | La API rechaza las peticiones de más de 32 MB; con 20 MB queda margen para el prompt y el JSON. Cambiar de versión no aporta nada ahora y rompería el «tal cual». Tiempo máximo con Claude, 60 s (Expo: 120), por debajo de los 75 s de api.js. La cuota se devuelve con cualquier error reintentable (no solo red y 5xx): ninguno es culpa de quien escanea |
| D-48 | 2026-11-13 | La IA como ayudante de cocina: chat, recetas y cuadrante (replantea las fases 6 a 9; cambia D-15 y D-31; adelanta V2-01) | **Chat ayudante con acciones**: resuelve dudas y, con herramientas (*tool use*), propone recetas y huecos del cuadrante como **tarjetas que se confirman** ("Guardar receta", "Añadir al cuadrante"); nunca guarda nada sin confirmar. Conversaciones **en el servidor, por persona**, borradas solas a los N días (propuesta: 30). **Cuota propia del chat** (propuesta: 30 mensajes/día/persona); el ticket sigue con `CUOTA_IA_DIARIA`. **Cuadrante por fechas**: semanas de lunes a domingo que empiezan vacías ("Semana del 23 al 29 de noviembre"); cada hueco (fecha + comida/cena) lleva receta, texto libre o **"fuera de casa"**, y un **grupo de alimentos** (lista cerrada en `compartido/`). El navegador calcula sin IA los avisos de caducidad y el **equilibrio semanal** frente a frecuencias de una fuente española verificada (AESAN). Al sugerir, la IA elige un grupo distinto cada día, cubre los que faltan y usa primero lo que caduca. Orden: recetario (6) y cuadrante (7) sin IA, chat (8), cierre (9). Importar el calendario queda como V2-03 | El autor quiere la IA como **ayudante para planificar**, no como botones sueltos. Lo que se puede calcular (caducidad, equilibrio) no gasta IA y funciona sin red. Con 10 llamadas al día no da para conversar. Una semana fija que se repite no sirve: cada semana se planifica de cero y hay eventos de un día. El chat va al final porque sus acciones necesitan el recetario y el cuadrante; así, si la IA falla o se acaba la cuota, la app sigue sirviendo. Las cifras (cuota, días, frecuencias) se fijan en su fase |
| D-49 | 2026-11-13 | Recetas escritas a mano (fase 6) | **Crear, editar y borrar** (`PUT /api/recetas/:id`: actualiza la receta y sustituye sus ingredientes en una TX). **Ingredientes en filas** (nombre, cantidad y unidad, con "Añadir ingrediente" y "Quitar"), **pasos en un área de texto** (un paso por línea, guardados juntos en `instrucciones`) y **raciones opcionales** (1 a 20, solo informan). Formulario de receta como pantalla nueva | Corregir una cantidad no debe obligar a rehacer la receta. "Qué me falta" y "La he cocinado" necesitan nombre, cantidad y unidad por separado: las filas evitan errores de formato. Los pasos como texto se escriben y se pegan cómodamente en el móvil. Las raciones las usará también el chat (fase 8) |
| D-50 | 2026-11-16 | Cuadrante por fechas: grupos, equilibrio y rutas (fase 7) | Tabla **`cuadrante`** (sustituye a `planificador_semanal`, que nunca llegó a crearse): una fila por hogar + **fecha** + comida/cena con receta, texto libre o "fuera de casa". **8 grupos** en una lista cerrada (`GRUPOS_ALIMENTOS`): legumbres, pescado, huevos, carne blanca, carne roja, verduras, pasta o arroz, otro; **opcional** en cada hueco y nunca en "fuera de casa". **Equilibrio** frente al informe de AESAN 2022 (comprobado en aesan.gob.es el 2026-11-16): por semana, **legumbres ≥ 4**, **pescado ≥ 3**, **huevos ≤ 4** y **carne ≤ 3** (la blanca y la roja suman juntas; se recomienda priorizar aves y conejo). Los demás grupos se cuentan sin objetivo. **Avisos junto al día** (`avisosDia()`): el mismo grupo en la comida y en la cena ("mejor variar"; "otro" no avisa) y el día en que se pasa de un máximo ("Cuarta vez de carne esta semana"); el bloque del equilibrio se queda abajo como resumen (lo que falta no es de ningún día). **"Fuera de casa" con nota opcional** en `texto_libre` ("Comida aniversario": una cita no es un plato). **Rutas con la fecha en la ruta**: `/semana` (la actual), `/semana/2026-11-23` (lunes), `/plan/2026-11-24` y `/plan/2026-11-24/cena`. **Margen**: un año atrás y uno adelante (400 fuera de él); las filas de hace más de un año se borran en la tarea de avisos | Separar la carne blanca y la roja permite el matiz de AESAN sin cambiar el máximo. Un grupo obligatorio no encaja con "Comida aniversario". Las cifras diarias de AESAN (hortalizas, fruta, cereales) no se pueden contar con un hueco por comida, así que no se usan. Contar huecos no es contar raciones: por eso es "orientativo". La fecha en la ruta se lee bien y cabe en el router actual. Sin margen, la tabla crecería sin control |
| D-51 | 2026-11-17 | Chat ayudante con IA (fase 8; fija las cifras de D-48 y cierra D-31) | **Modelo** `claude-sonnet-5-5` (el del ticket) con razonamiento adaptativo y esfuerzo `low`, con **`@anthropic-ai/sdk`** (versión fija; el ticket sigue con su `fetch`, D-47). **Una conversación activa por persona**, privada, con "Nueva conversación" (borra la anterior); se borra sola **30 días** después de su último mensaje; como mucho **40 preguntas**. **Cuota: 30 mensajes al día por persona** (`mensajes_chat` en `uso_ia`), contada antes y devuelta si Claude falla con un error reintentable; mensajes de 1 a 2000 caracteres; **5 vueltas** de herramientas por mensaje; una petición de IA a la vez. **Historial guardado tal cual** (los bloques de la API en JSONB, solo se añade) y **reenviado sin cambios**; las instrucciones y las herramientas **no cambian nunca** y la fecha de hoy va en cada mensaje de la persona. **5 herramientas** con `strict` y `eager_input_streaming`: `leer_inventario`, `leer_recetas`, `leer_semana`, `proponer_receta` y `proponer_huecos`; las propuestas se validan con `validarReceta()` y `validarHueco()` y nunca tocan un hueco "fuera de casa". **Tarjetas**: se guardan con `POST /api/chat/tarjetas/:id/guardar`, que lee la propuesta del historial (no del navegador) y la reclama en `tarjetas_chat` en una TX, así no se guarda dos veces; en "Añadir al cuadrante" se eligen los huecos y la tarjeta avisa de lo que sustituye. **Streaming** NDJSON hasta el navegador (`api.flujo()`); si se corta, no se guarda nada del turno. Rechazo del modelo (`refusal`) → "No puedo ayudarte con eso." **Aviso de privacidad propio** (`aviso_chat_aceptado_en`). Pestaña nueva **Ayudante** (5 pestañas, P-21). **Limpieza diaria** a las 04:00 UTC en la agenda. La tabla `sugerencias` (D-31) no se crea | Con Sonnet 5.5, el razonamiento de cada respuesta va ligado a la conversación exacta: si se edita el historial, o cambian las instrucciones o las herramientas, se pierde (y la caché también). Por eso se guarda todo tal cual y la fecha no va en las instrucciones. Sonnet 5.5 no deja obligar a usar una herramienta (`tool_choice` forzado da 400): las instrucciones la piden y el servidor valida. El esfuerzo `low` es el recomendado para un chat: responde antes y gasta menos. Una sola conversación es más simple de entender y de borrar (RGPD) que una lista. Leer la propuesta del historial y no del navegador impide guardar algo que la IA no propuso. Las 40 preguntas acotan el coste de reenviar el historial y lo que se guarda. La limpieza dependía de que tocara un aviso: una casa sin tuppers ni plan no limpiaba nunca |
| D-52 | 2026-11-18 | Perfil con avatar aleatorio (fase 9; añade las fases 9 y 10, y el cierre pasa a la 11) | **Avatar:** lo dibuja **blobatar** (MIT, sin dependencias, versión fija 2.7.0) desde `avatar_semilla` (32 cifras hexadecimales al azar, en `usuarios`): un "blob" con ojos, con fondo redondo. **Quieto** (cabecera, hogar): `<img>` con el SVG en una URL `data:`. **Vivo** (el grande de Perfil): `<svg>` con la animación de `motion.css` (respira, parpadea, alguna mirada; quieto con "Reducir movimiento") y **mira hacia donde tocas** con código propio (`mirarAlToque()`), porque el seguimiento de blobatar (`gaze`) solo funciona con ratón. "Otro avatar" pide una semilla nueva al servidor. **Perfil** sustituye a Ajustes: sale de la barra de pestañas (deja el hueco a la Lista de la compra, D-54) y se abre con un **botón con tu avatar arriba a la derecha** de la cabecera. Apartados en pantallas propias: Datos personales, Seguridad, Hogar, Avisos, Inteligencia artificial y Privacidad. **Se puede cambiar** el nombre, el avatar y la contraseña (con la actual; borra las demás sesiones) y cerrar las demás sesiones. El email se ve y se cambia en la fase 10, con el correo (D-53). `/ajustes` sigue existiendo y lleva a `/perfil` | El autor quiere una pestaña de perfil con apartados y un avatar sin tener que subir una foto. El autor eligió el estilo de blobatar (2026-11-18) frente a unas caritas dibujadas a mano. Generarlo desde una semilla no usa servicios externos (privacidad, la CSP `'self'` no cambia y funciona sin red), no guarda imágenes y se ve igual en todos los dispositivos. Guardar la semilla y no el SVG deja cambiar el dibujo sin migrar datos. Se sirve desde `node_modules` (sin copiarlo a `web/` ni bundler). La animación del avatar pequeño apenas se vería en el móvil: solo vive el de Perfil. Con 5 pestañas ya no cabe una sexta en un iPhone de 375 px (62 px cada una): el perfil se va a la cabecera, como en la mayoría de apps. El SVG vivo no se mete con `innerHTML` (SEC-07): se lee con `DOMParser` y sus `style="…"` se aplican por el CSSOM, porque la CSP (`style-src 'self'`) bloquea los atributos `style`. Cambiar la contraseña cierra las demás sesiones porque, si alguien la conocía, es lo que se espera. Cambiar el email sin confirmarlo dejaría quedarse con la cuenta a quien robe una sesión |
| D-53 | 2026-11-18 | Recuperar la contraseña y cambiar el email (fase 10; adelanta P-10; la lista de la compra pasa a la 11 como D-54 y el cierre a la 12) | **Resend** con **dominio propio** del autor (SPF y DKIM), por su API HTTPS con `fetch` (Render gratis bloquea el SMTP). Variables `RESEND_API_KEY` (obligatoria en producción) y `CORREO_REMITENTE`. En desarrollo, sin key, **buzón en la terminal**. Las direcciones **`.test`** (reservadas, RFC 2606: las cuentas de prueba) **nunca se envían**: un rebote empeora la reputación del dominio. Los errores de Resend van al log con su estado y su nombre (`daily_quota_exceeded`…), nunca con la dirección ni el enlace (SEC-09). Tabla **`enlaces_correo`** (hash SHA-256 del token, tipo `recuperar` o `email`, un solo uso, 30 min / 24 h). Enlace con **`APP_ORIGEN`** y el token **tras `#`**. **Recuperar:** `POST /api/auth/olvide` envía el enlace o, si el email no tiene cuenta, lo dice (404); `POST /api/auth/restablecer` cambia la contraseña, cierra **todas** las sesiones y **no** abre una nueva: se vuelve a Entrar (cambiado por el autor el mismo día, ver motivo). **Cambiar el email:** `POST /api/yo/email` con la contraseña; enlace al nuevo y aviso al actual; `POST /api/auth/confirmar-email` sin sesión. Correos en texto y HTML sencillo, en español, sin imágenes ni seguimiento de aperturas | El autor no podía entrar si olvidaba la contraseña: no puede esperar al cierre. Con un dominio propio los correos llegan (SPF y DKIM) y no salen de un Gmail, y el dominio sirve para el portfolio. Resend da 3.000 correos al mes gratis y su API es una sola petición. **Cambio del autor (2026-11-18), frente a la primera versión de esta decisión:** decir "no hay ninguna cuenta con ese email" es más claro y Crear cuenta ya lo revelaba (OWASP recomienda la respuesta única; los límites acotan el riesgo); volver a entrar tras cambiar la contraseña comprueba que la recuerdas. Con `APP_ORIGEN` nadie puede cambiar a dónde lleva el enlace, y tras `#` el token no queda en logs ni en `Referer`. Cerrar todas las sesiones al recuperar es lo esperado: si alguien te quitó la cuenta, lo echa. El email no cambia sin confirmarlo, para que una sesión robada no pueda quedarse con la cuenta, y el aviso al email viejo permite reaccionar |
| D-55 | 2026-11-18 | Títulos más pequeños e iconos en la cabecera (cambia D-30 en la cabecera) | `--texto-titulo` de 26 a **20 px** y `--texto-subtitulo` de 19 a **18 px**; el código de invitación sigue a 26 (`--texto-codigo`). En la cabecera, **solo el icono**: la flecha Atrás (sin la palabra), "Nueva conversación" en el Ayudante y "Editar" en Receta, en `.boton-icono` de 44 × 44 con `aria-label` y `title`. El resto de botones sigue con texto (D-30). | Con 26 px, en un móvil de 375 px "Ayudante" necesitaba 121 px y solo tenía 107: se solapaba con "Nueva conversación" (pedido por el autor). Los iconos de la cabecera son los de siempre en iOS (flecha, lápiz, nuevo) y se entienden sin texto; VoiceOver lee el `aria-label`. |
| D-57 | 2026-11-23 | Los avisos de privacidad de la IA, en una ventana (cambia cómo se ven SEC-04 y D-51, no lo que dicen) | Ticket y Ayudante abren **al entrar**, si no se ha aceptado, una ventana (`<dialog>`, `componentes/avisoPrivacidad.js`) con el mismo texto de antes y tres salidas: **Aceptar** (el mismo `POST …/aviso-aceptado`), **Leer la política de privacidad** (abre `/privacidad`, P-18, dentro de la app; con Atrás vuelve y la ventana sale otra vez) y **Ahora no** (o Escape: me quedo en la pantalla, sin poder usar la IA, con `[Ver el aviso]` en el pie). | Pedido por el autor: el aviso como tarjeta se confundía con el contenido de la pantalla. El servidor sigue exigiéndolo (403 `AVISO_IA_PENDIENTE` / `AVISO_CHAT_PENDIENTE`). |
| D-58 | 2026-11-23 | El tick de guardado en Inventario (cambia la banda de éxito en Inventario; excepción a D-56) | Al volver a Inventario tras **añadir, editar, mover o borrar un producto, guardar un ticket, guardar un tupper con aviso o marcarlo como consumido**, en vez de la banda `.aviso--exito` sale en el centro, por encima de todo (`position: fixed`, `pointer-events: none`), un **aro verde que se dibuja y después el tick** (SVG de 80 px en `--color-exito`), que se desvanece solo (unos 1,5 s) y se quita del DOM. Tras guardar un ticket, debajo del aro, un texto corto ("12 productos") que se va con él. El mensaje completo sigue en un `role="status"` solo para el lector (VoiceOver lo lee). Con "Reducir movimiento", el tick sale ya dibujado, sin desvanecerse, y se quita a los 1,5 s. Los demás mensajes que llegan a Inventario ("Ya vives en…", el tupper guardado sin aviso, en amarillo) siguen como banda. En Ticket, "✓ Confirmar" solo pliega la línea, sin animación: todo se guarda de una vez con `POST /api/productos/lote` y el tick sale al volver. **Excepción a D-56:** el trazo anima `stroke-dashoffset`. | Pedido por el autor: la banda se quedaba fija y empujaba la lista hacia abajo. `stroke-dashoffset` solo repinta un SVG pequeño que flota por encima y no ocupa sitio en la página, así que no mueve el layout, que es lo que D-56 quería evitar. |
| D-54 | 2026-11-24 | Lista de la compra (fase 12; fija el detalle que quedó pendiente) | **Tabla `lista_compra`** (migración `010_lista`): `hogar_id` (se borra con el hogar), `nombre` (1 a 80), `nombre_normalizado` (con `claveNombre()` de `compartido/texto.js`, hecho en el servidor: `normalizar()` y sin palabras vacías; ver el cambio del 2026-11-25), `cantidad` y `unidad` **opcionales** (las dos o ninguna; las mismas unidades que los productos), `origen` (`manual` o `auto`), `creada_por` (usuario, `SET NULL`), `creada_en` y `comprada_en` (NULL = sin tachar). Índice único parcial `(hogar_id, nombre_normalizado) WHERE comprada_en IS NULL`: lo que está sin tachar no se repite (`INSERT … ON CONFLICT DO NOTHING`); 200 líneas sin tachar como mucho por hogar. **Cantidad de referencia:** columna nueva `productos.cantidad_inicial`, la cantidad al darlo de alta (a mano o con el ticket); si al editarlo pones más, sube, y si cambias la unidad empieza de nuevo (500 g no se comparan con 1 kg); los productos que ya existen la toman de su cantidad actual. **Se añade sola** cuando un producto **cruza** el umbral, de más del 10 % de `cantidad_inicial` a 10 % o menos (al gastarlo, editarlo o con "La he cocinado", en la misma transacción), con su nombre, `origen = 'auto'` y la cantidad y unidad de `cantidad_inicial` (lo que compraste la última vez). Solo al cruzarlo: si lo tachas o lo borras y el producto sigue bajo, no vuelve. **Se tacha sola** cuando entra un producto (alta a mano o lote del ticket) con la **misma clave de nombre** ("Leche entera" tacha "leche entera", y "Turrón de chocolate" tacha "turrón chocolate", pero no "Leche"), en la misma transacción; también a mano. Las tachadas se quedan al final hasta "Borrar comprados", y la tarea de avisos borra las de más de 7 días. **API:** `GET /api/lista`, `POST /api/lista`, `PATCH /api/lista/:id` (`comprada` sí o no), `DELETE /api/lista/:id` y `DELETE /api/lista/comprados`. **Pantalla** P-30 Lista (`/lista`), quinta pestaña detrás de Inventario, añadir con el autocompletado de D-42. El Ayudante no ve la lista | El autor quiere apuntar lo que falta sin pensarlo y que la lista se mantenga sola. La cantidad de cuando entró no pide nada a la persona (un mínimo puesto a mano casi nunca se rellenaría y entonces no avisaría nunca). Comparar el nombre normalizado entero no da falsos positivos ("Pan" no se tacha con "Pan rallado"); las líneas automáticas ya llevan el nombre exacto del producto. La cantidad es opcional porque al escribir a mano casi nunca hace falta, pero en el súper ayuda saber cuánto (elección del autor, 2026-11-24). Añadir solo al cruzar el umbral evita que vuelva una línea que ya has decidido quitar. Guardar el nombre normalizado deja que la base de datos impida los repetidos, también con dos personas a la vez. Las tachadas se quedan un tiempo por si te equivocaste. **Cambios del autor (2026-11-25), tras probarla en el iPhone:** (1) **clave de nombre** = `normalizar()` sin las palabras vacías `de, del, la, el, los, las, con, y, en, al, a` (si solo quedan esas, el nombre normalizado entero), porque "turrón de chocolate" no tachaba "turrón chocolate"; la migración `011_lista_clave` recalcula las líneas que ya había; (2) **en `unidades`** el umbral no es el 10 % (con 4 yogures habría que llegar a 0,4): si entraron más de 1, se apunta al quedar 1 o menos; si entró 1, al llegar a 0 (`cruzaUmbral(antes, despues, referencia, unidad)`); en g, kg, ml y l sigue el 10 % |
| D-56 | 2026-11-18 | Animaciones (fase 11; la lista de la compra pasa a la 12 y el cierre a la 13; Bienvenida pasa de 3 a 4 pasos, cambia D-46) | **Reglas:** solo `transform` y `opacity` (y las variables `--mo-*` de blobatar); tokens `--duracion-rapida` 150 ms, `--duracion-media` 250 ms y `--duracion-lenta` 400 ms, y las curvas `--curva-salida` y `--curva-suave`; con `prefers-reduced-motion: reduce`, nada se desplaza ni rebota (las expresiones se ponen sin transición: lo hace `motion.css`). **Nacimiento** en el paso nuevo "Este eres tú" de Bienvenida (P-03, el primero): 7 avatares al azar (semillas hechas en el navegador con `crypto.getRandomValues`, que no se guardan) cada vez más despacio (de 90 a 260 ms), cada uno con un "pop" de escala, y el último es el tuyo, con `happy` 1,2 s; "Otro avatar" hace `POST /api/yo/avatar` y una ruleta más corta (4). El botón Siguiente funciona desde el primer momento: la animación no hace esperar. **Expresiones:** servir `expression.js` de blobatar 2.7.0 (no importa nada más) junto a los otros tres archivos; `ponerExpresion(avatar, pose)` en `componentes/avatar.js` pone las variables de la pose con `style.setProperty` (la CSP lo permite) y la clase `mo-expr`; `thinking` en el avatar de la cabecera mientras el Ayudante responde, y en la pantalla Ticket, un avatar grande que piensa en vez del círculo que gira mientras Claude lo lee; `happy` 1,2 s cuando una escritura sale bien y `sad` 1,5 s cuando falla (no con un error de validación de un campo: ese ya se ve en el campo). `api.js` avisa de cada escritura con un evento; si en ese momento no hay avatar en la cabecera (pantalla secundaria), reacciona el de la pantalla a la que se vuelve (hasta 1 s después). **Transiciones:** `document.startViewTransition` en `router.js` solo para lo que navego yo (un enlace de la app, `navegar()` o la flecha Atrás), nunca con el gesto de iOS ni con el Atrás del navegador (`popstate` sin aviso mío), que ya animan solos; hacia delante entra desde la derecha (24 px y fundido, 250 ms), hacia atrás desde la izquierda, y entre pestañas solo fundido (150 ms); la cabecera y la barra llevan su `view-transition-name` y no se mueven. **Listas y botones:** filas nuevas (`opacity` y 8 px hacia arriba, 200 ms), filas que se borran (fundido y 16 px a un lado, y después se quitan), `.boton:active` con `scale(0.97)` y el "✓" de los avisos de éxito con un "pop". | Pedido por el autor el 2026-11-18, al ver que el avatar de blobatar podía moverse. Solo `transform` y `opacity` porque son las propiedades que el navegador anima sin recalcular la página (van fluidas en el iPhone). blobatar no puede transformar un avatar en otro (la forma es un trazo distinto y no la interpola, para no calcular geometría en cada fotograma): por eso el nacimiento es una ruleta de avatares y no una transformación. Las View Transitions están en Safari desde la 18; sin ellas no pasa nada. El gesto de "atrás" de iOS ya desliza la pantalla: animarlo otra vez se vería doble. |
| D-59 | 2026-11-25 | Nombre comercial e identidad visual (fase 13; sustituye a D-45, cambia el aspecto de la barra del móvil de D-27) | **"Stockpot"**, con el icono de la olla con vapor: olla arena `#f6ead2` sobre marino `#0f2f45` a sangre, franja azul polvo `#8fb3c9` y pomo coral `#e8877b`, todo dentro del 80 % central (maskable). Paleta "versión 4" (`docs/marca.md`): fondo arena `#f6ead2` / `#0b1822`, superficie `#fffbf3` / `#132330`, primario **marino** `#0f2f45` / `#8fb3c9` y acento **vino** `#8c1c13` / `#e8877b` (solo marca y gráficos). Dos tokens nuevos: `--color-tinte` y `--color-sobre-tinte` (azul polvo solo como relleno, con texto marino encima). Los colores de caducidad no cambian, pero sus avisos llevan un borde del color de su estado. Títulos y marca con **Fraunces** 700 (OFL, confirmada por el autor el 2026-11-25): un `.woff2` de 32 KB con el eje de tamaño óptico, solo caracteres latinos, en `web/fuentes/` por la CSP; sustituye a Bricolage Grotesque, que se borra. **Barra de pestañas flotante en el móvil** (superficie, píldora de 60 px, `--alto-barra`) con Inventario, Lista, Recetas y Semana: la activa (`a[aria-current="page"]`, que ya pone `router.js`) es una pastilla marino con su nombre; las demás solo el icono, con el nombre recortado a 0 de ancho pero en la página (el lector lo lee). El Ayudante sale de la barra (un `<a class="navegacion__ayudante">` dentro del mismo `<nav>`, así el router lo sigue marcando): botón redondo de 60 px, tinte con el icono marino y un aro de 3 px cuando es la página actual. Por debajo de 22em (352 px) el nombre de la activa tampoco se ve. Desde 48em sigue la barra lateral de D-27, con el estilo nuevo. **Excepción a D-56:** la pastilla crece animando `grid-template-columns` de `auto 0fr` a `auto 1fr` (250 ms, `--curva-salida`) y el nombre entra con `opacity` y `translateX(-4px)`; entre pestañas, la barra no hace el fundido de la View Transition (se vería doble). Con "Reducir movimiento", al momento (la regla de `base.css`). **No cambian** los identificadores internos (`'vigia:escritura'`, `CACHE_API`, la cookie `sesion`, `start_url` y `scope`) ni el nombre de la carpeta y del repositorio. **Excepción a D-51:** en `INSTRUCCIONES` del chat solo cambia "Vigía" por "Stockpot" (si no, el Ayudante nombraría la app con el nombre viejo); las conversaciones abiertas pierden la caché una vez. Los correos cambian el nombre y sus colores escritos a mano (botón marino, fondo arena); `CORREO_REMITENTE` lo cambia el autor en `.env` y en Render. | Pedido por el autor: "stock" es el inventario y también el caldo, y un *stockpot* es la olla de caldo. Con 8 caracteres cabe bajo el icono. El principal deja de ser verde para no confundirse con los colores de caducidad (verde, ámbar y rojo). La excepción a D-56 la eligió el autor entre tres formas (`grid-template-columns`, `max-width` o solo `transform` y `opacity`): el ancho de la pastilla tiene que cambiar, y con `grid` las otras pestañas se apartan suavemente y la pastilla llega justo al ancho de su nombre; recalcula solo el layout de una barra de 4 elementos. Contraste medido en los dos modos: texto 12,9:1 / 15,1:1, tenue 5,5:1 / 8,5:1, botón 13,9:1 / 6,3:1, bordes de campos 3,7:1 / 5,3:1 y estados entre 5,6:1 y 8:1. |
| D-60 | 2026-11-25 | Plan de la Versión 2 (añade las fases 14 a 20, que D-62 deja en 14 a 21; cierra las ideas de §10) | **Entran todas las ideas**: las de §10 (V2-02 productos de temporada y V2-03 importar el calendario) y las de la fila "Ideas v2" del lienzo (V2-04 usar pronto, V2-05 categorías y dibujos, V2-06 Ayudante con contexto, V2-07 recetario con datos y filtros y V2-08 raciones y modo cocina). **Orden, sin IA primero:** 14 usar pronto y modo cocina, 15 recetario, 16 Ayudante, 17 categorías, 18 temporada, 19 calendario y 20 cierre (desde D-62, el 2026-11-26: 15 portada "Hoy", 16 recetario, 17 Ayudante, 18 categorías, 19 temporada, 20 calendario y 21 cierre). **Reglas:** cada fase fija su detalle en su paso 1 con una decisión propia; las herramientas y las instrucciones del chat cambian una sola vez, en la fase del Ayudante (la 16; la 17 desde D-62; excepción a D-51); nada nuevo despierta Neon en la tarea de cada 5 minutos (D-14); paquetes nuevos solo preguntando y con versión fija | Elección del autor (2026-11-25). Como en D-48, lo que se calcula sin IA va antes: funciona sin red y no gasta cuota. El recetario (15) va antes que el Ayudante (16) para que `proponer_receta` gane el tiempo y la dificultad de una vez, y así las conversaciones abiertas pierden la caché una sola vez. El calendario va al final porque es lo que más riesgo añade: guarda un secreto, pide una URL externa (SSRF) y puede necesitar una librería. |
| D-61 | 2026-11-25 | Usar pronto y modo cocina (fase 14; contesta sus preguntas del paso 1) | **Inventario** (cambiado por el autor el 2026-11-26; la primera versión tenía dos filas, la ubicación arriba con "Todo" y los chips debajo): dos chips, **"Todo · N"** y **"Usar pronto · N"** (`?filtro=pronto`). **"Todo"** enseña lo último que ha entrado arriba (`fechaAlta` y, a igualdad, el id), con los tuppers en su sección arriba, como antes. A su derecha, un **icono de filtrar** (solo en "Todo") abre un menú bajo el icono (`componentes/menuFiltro.js`, patrón *disclosure*: botón con `aria-expanded` y casillas; se cierra con Escape, al tocar fuera o al sacar el foco) con Nevera, Despensa y Congelador: **se pueden marcar varias** (`?ubicacion=nevera&ubicacion=congelador`); ninguna = toda la casa. Lo filtrado sale debajo como chips con tinte y un aspa ("Nevera ✗", `aria-label` "Quitar el filtro Nevera") y el icono se rellena; "Todo · N" cuenta lo que se ve. Cada fila lleva su ubicación en gris bajo el nombre, salvo con una sola ubicación en el filtro, y entonces "+ Producto" y "+ Tupper" llegan con ella elegida (si no, el formulario la pregunta). Al guardar, mover o borrar un producto o un tupper **se vuelve a la misma vista** (`vistaInventario.js`, en memoria): si el filtro ya no deja ver el producto (lo has movido), se le añade su ubicación; tras recargar, a "Todo". El inventario se pide una vez (`cargarInventarioCompleto()`, sin cambios en la API) y cambiar de vista o de filtro solo vuelve a pintar. **Usar pronto** = productos **y tuppers** de **toda la casa** (no le afecta el filtro) con el tono `peligro` o `aviso` de `avisoCaducidad()` (caducados, hoy o en 1 a 3 días), en una sola lista por urgencia (lo que antes caduca, primero), con la ubicación de cada uno y "Tupper" en los tuppers (`usarPronto()` en `compartido/`). **Tarjeta** "Hay N cosas que caducan pronto · Cocina con lo que tengo →" debajo de la lista siempre que N > 0: `navegar('/ayudante', { pregunta })` con "Tengo que gastar pronto: espinacas, tomates cherry y pechuga de pollo. ¿Qué puedo cocinar?" (hasta 5 nombres, por fecha); el Ayudante la escribe en el área de texto y **no la envía** (antes, si hace falta, la ventana del aviso, D-57). **Raciones** en Receta (P-11), solo si la receta las tiene: "− N raciones +" (1 a 20); `escalarIngredientes()` multiplica por elegidas / raciones (con `redondear()`, a 3 decimales como la base de datos y nunca menos de 0,001; cambiado por el autor el 2026-11-26, antes decía 2); los estados, el resumen y "La he cocinado" usan las cantidades escaladas (`/cocinar?receta=:id&raciones=N`); no se guardan. **Caducidad de cada ingrediente** junto a su estado, solo si el producto que se usaría (el primero de `buscarProductos()`) o el tupper caduca pronto. **Básicos de despensa**: lista fija `BASICOS_DESPENSA` (agua, sal, pimienta, pimienta negra, aceite, aceite de oliva, aceite de oliva virgen extra, aceite de girasol, vinagre y azúcar), comparada con `normalizar()`: un básico que **no está** en el inventario no cuenta en "Te faltan" y sale aparte, en tenue y sin ✗ ("Despensa: aceite de oliva, sal y pimienta"); si está, se ve como siempre. Vale también en el Plan del día y en las tarjetas del Ayudante (las tres usan `crearVistaReceta()`). **Modo cocina** P-31 (`/receta/:id/cocinando?raciones=N`): el pie de Receta pasa a "Empezar a cocinar" (principal) y "La he cocinado" (secundario); un paso cada vez ("Paso 2 de 5"), en letra grande, con "Ingredientes" plegable y Anterior / Siguiente; en el último, "La he cocinado". El paso no va en la URL: Atrás vuelve a la receta. **Screen Wake Lock** (`navigator.wakeLock.request('screen')`) al mostrarla, otra vez al volver a verse (`visibilitychange`: iOS la suelta al salir) y suelta al salir de la pantalla; sin la API, no pasa nada | Elección del autor (2026-11-25). Abrir en Todo enseña la casa entera, que es lo que el lienzo propone. Cambio del autor (2026-11-26), tras verlo en el navegador: con solo "Todo" y "Usar pronto" arriba la pantalla queda más limpia, el filtro por ubicación pasa a un icono (como en las apps de compras) y lo último que ha entrado arriba es lo que buscas al volver de la compra; las casillas dejan ver, por ejemplo, nevera y congelador juntos. Las categorías (fase 18 desde D-62) pueden ir en ese mismo menú. La tarjeta "Cocina con lo que tengo" la quita D-62 (pasa a Inicio). Los tuppers son lo que más se tira, así que entran en "Usar pronto". Una lista fija de básicos no necesita migración y funciona sin red; nadie apunta la sal en el inventario, y que salga "✗ Te falta" en casi todas las recetas hacía que el resumen no sirviera. Descontar lo escalado hace que lo que ves sea lo que se gasta. La pregunta se escribe y no se envía para que gastar cuota sea siempre decisión de la persona, y no cambia nada de D-51 (es un mensaje normal). Wake Lock funciona en las web apps de la pantalla de inicio desde iOS 18.4 ([WebKit 254545](https://bugs.webkit.org/show_bug.cgi?id=254545), [firt.dev](https://firt.dev/notes/pwa-ios/), consultado el 2026-11-25) |
| D-62 | 2026-11-26 | Portada "Hoy" y barra de seis pestañas (fase 15; cambia D-59 y D-61; las fases 15 a 20 de D-60 pasan a ser 16 a 21) | **Inicio** (`/`, P-32) es la pantalla principal: saludo, **Hoy comes** (la comida y la cena de hoy, con lo que falta, o "Elegir"), **Usar pronto** (las 3 más urgentes, o "Nada caduca pronto"), **Inventario** compacto (cuántas cosas hay en cada ubicación, y cada cifra abre el inventario con ese filtro; "Ver todo el inventario" y un "+" que abre Nuevo producto) y **Lista de la compra** ("N cosas por comprar"), en ese orden. **Botón grande** "Cocina con lo que caduca · N", flotando sobre la barra, solo en Inicio y solo si N > 0, que abre el Ayudante con la pregunta escrita sin enviarla; **se quita la tarjeta** del final del Inventario (D-61). El **inventario completo** pasa a `/inventario`, con los mismos filtros, y tiene su pestaña. **Barra:** seis pestañas dentro de la píldora flotante de D-59 (Inicio, Inventario, Lista, Recetas, Semana y **Ayudante**, que deja de ser un botón redondo aparte); la activa enseña su nombre solo desde 390 px (24.375em); por debajo, las seis son iconos iguales (unos 53 px) y la activa se distingue por la pastilla marino, con el nombre en la página para el lector. Desde 48em, la barra lateral de D-27 con las seis. Sin cambios en la API | Pedido por el autor (2026-11-26): con la compra del mes, la tarjeta del final del Inventario quedaba muy abajo, y el inventario no tiene por qué ser la portada. Eligió la portada "Hoy" entre cuatro (Hoy, Usar pronto primero, Cocina y Semana) porque junta aquello para lo que existe la app (no tirar comida, planificar y comprar) sin IA y con datos que ya se piden; el botón grande flotante, frente a un aviso arriba o a dejar la tarjeta solo en "Usar pronto". Eligió cinco pestañas (Inicio e Inventario por separado) y meter al Ayudante en la píldora: con el botón redondo aparte, a 375 px los iconos se quedaban en unos 42 px, menos de los 44 de `--tactil`. Con el nombre de la activa visible, "Inventario" o "Ayudante" dejaban a las demás en unos 41 a 43 px a 375 px; sin él, 53. |
| D-63 | 2026-11-28 | Recetario con datos y filtros (fase 16; contesta sus preguntas del paso 1) | **Migración** `012_recetas_datos.sql` en `recetas`: `minutos SMALLINT` (opcional, **1 a 600**), `dificultad TEXT` (opcional, `facil`, `media` o `dificil`), `origen TEXT NOT NULL DEFAULT 'manual'` (`manual` o `ayudante`; rellena `ayudante` en las recetas que `tarjetas_chat` guardó, por su `resultado.recetaId`) y `favorita BOOLEAN NOT NULL DEFAULT false`. **"Guardadas" son las favoritas de la casa** y el chip se llama **"Favoritas"**: una estrella en Receta (`PATCH /api/recetas/:id/favorita`), la misma para todos los miembros, como el resto del recetario. **Sin etiquetas** (vegetariana, sin gluten…) por ahora. **Recetas (P-09):** chips en una fila que se desliza de lado, "Todas", "Favoritas", "Puedo hacerla ya" y "Del Ayudante", con su número, y a la derecha, fijo, el **icono de ordenar** (Recientes, como hasta ahora y por defecto; Más rápidas, con las que no tienen tiempo al final; y A-Z). Filtro y orden van en la URL. "Puedo hacerla ya" = sin nada en `ingredientesQueFaltan()` (fase 15: sin básicos ni "otra unidad"); cada fila dice "Tienes todo" o "Falta: cebolla y ajo" (hasta 2 nombres; si son más, "Faltan N ingredientes"). `GET /api/recetas` devuelve ya los ingredientes y los datos nuevos (una consulta con `json_agg`, como `leer_recetas`); el inventario, con `cargarInventarioCompleto()`. **Formulario (P-20):** tiempo en minutos (número, opcional) y dificultad (lista con "Sin indicar"). Guardar una tarjeta del Ayudante pone `origen = 'ayudante'` sin cambiar las herramientas (D-51); el tiempo y la dificultad de la IA, en la fase 17 | Elección del autor (2026-11-28). Las recetas son de la casa (D-49): una estrella compartida es una columna y no una tabla, y "Favoritas" va con la estrella (todo el recetario ya está guardado). Las etiquetas calculadas fallarían sin las categorías de los productos (fase 18). 600 minutos cubren un cocido largo o una olla lenta. El orden, en un menú como el filtro del Inventario (D-61), para no añadir otra fila. Con cuatro chips y su número, a 375 px no cabían en una fila: el scroll lateral ocupa poco alto, como en las apps de compras. |
| D-64 | 2026-11-28 | Ayudante con contexto (fase 17; contesta sus preguntas del paso 1; excepción a D-51) | **Cabecera de contexto** sin IA en P-21: "Cocinando con lo que tienes · N ingredientes" y chips con lo que caduca antes (`usarPronto()`, hasta 5) que, al tocarlos, **escriben** "¿Qué puedo cocinar con …?" sin enviarla. **Preguntas rápidas**, en una fila que se desliza **encima del cuadro de texto** (siempre a mano): "¿Qué hago en 20 minutos?", "Cocina con lo que caduca", "Una cena ligera" y "Planifica mi semana"; se **envían** como un mensaje normal y gastan cuota. Se quitan los 3 ejemplos del estado vacío. **Herramientas:** `proponer_receta` con `minutos` (1 a 600 o null) y `dificultad` (o null), validados con `validarReceta()` (D-63); `leer_recetas` con minutos, dificultad y favorita. Las **instrucciones no cambian**. **Tarjeta de receta:** "40 min · Fácil · Para 2", "Tienes los N ingredientes" o lo que falta, y **"Cocinar esta →"**: la guarda (`origen = 'ayudante'`, como "Guardar receta") y abre el modo cocina `/receta/:id/cocinando` (P-31); ya guardada, "Cocinar esta" abre el modo cocina sin volver a guardar. **Conversaciones abiertas: siguen**, y pierden la caché una vez. **Cambio del 2026-11-28 (paso 4):** perder la caché no era lo único: cada bloque de razonamiento queda atado a las instrucciones, las herramientas y los mensajes que tenía delante, y si cambian Claude rechaza la conversación con un 400 ("Invalid `signature` in `thinking` block… bound to a different conversation"). Ya pasaba en producción desde D-59 (cambiaron las instrucciones) con las conversaciones de antes. El autor eligió **`drop_block` siempre**: `llamarClaude()` usa `anthropic.beta.messages.stream` con la beta `thinking-binding-controls-2026-08-01` y `thinking: { type: 'adaptive', block_binding: { prefix_mismatch_behavior: 'drop_block' } }`; Claude tira el razonamiento que ya no vale (y el de después) y vuelve a pensar una vez, y la conversación sigue. Si el historial no ha cambiado, no tira nada | Elección del autor (2026-11-28), tras ver las tres posiciones de los botones (encima del cuadro, solo con la conversación vacía o bajo la cabecera) en el Ayudante de Ana: encima del cuadro están siempre a mano, también en una conversación larga. Las preguntas rápidas se envían porque son preguntas cerradas (para eso son rápidas); los chips de lo que caduca solo escriben, porque son un punto de partida que la persona termina. "Cocinar esta" lleva al modo cocina, que es para lo que se elige una receta en el momento. Borrar las conversaciones al desplegar perdería el historial sin necesidad: perder la caché una vez cuesta unos céntimos. Dejar las instrucciones igual hace que solo cambien las herramientas (D-51). |
| D-65 | 2026-11-28 | Categorías de producto y dibujos (fase 18; contesta sus preguntas del paso 1) | **Lista propia de 10** (`CATEGORIAS_PRODUCTO`, claves sin tilde, `ETIQUETAS_CATEGORIA`): `verduras`, `fruta`, `carne`, `pescado`, `lacteos`, `huevos`, `legumbres`, `pasta_arroz`, `despensa` (conservas, aceite, especias, harina…) y `otros`; **no** se une con los 8 grupos del cuadrante (D-50). **Siempre hay una:** columna `categoria TEXT NOT NULL DEFAULT 'otros'` en `productos` y en `lista_compra` (migración `013_categorias`, que rellena lo que hay por el nombre; cambio del autor del 2026-11-29: es una **migración en JS**, `013_categorias.js`, que usa la misma `categoriaPorNombre()` que la app en vez de una copia de sus palabras en SQL, y `migrar.js` acepta desde entonces archivos `.js`). **Propuesta:** el historial del hogar (el último producto con esa clave de nombre) y, si no, `categoriaPorNombre()` (`ALIMENTOS_COMUNES` con su categoría y palabras clave); se elige sola al escribir el nombre mientras la persona no la toque. **Ticket:** la misma propuesta en cada línea y un `<select>` para cambiarla; el prompt y el esquema del ticket **no cambian** (R-17, D-47). **Inventario:** el filtro por categoría va **en el mismo menú** que la ubicación (otro grupo de casillas, `?categoria=carne&categoria=pescado`, y "Carne ✗" debajo), se combina con la ubicación y también vale en "Usar pronto"; los tuppers no tienen categoría (salen sin filtro de categoría). **Dibujos:** 10 SVG propios de trazo (24 × 24, como los iconos de D-55), más uno de tupper, en un círculo de 44 px con `--color-superficie-2` y el trazo `--color-primario-texto`, `aria-hidden`, en cada fila del Inventario, de Inicio y de la Lista. **Lista de la compra:** lo que falta, agrupado por categoría en el orden de la lista (título y dibujo por grupo); lo comprado, abajo sin agrupar. Las herramientas del chat no cambian | Elección del autor (2026-11-28). Las categorías sirven para comprar y ordenar la casa; los grupos del cuadrante, para el equilibrio del menú (carne blanca y roja no ayudan en el súper, y ahí faltan fruta y lácteos). Que siempre haya una hace que el filtro y el dibujo funcionen siempre ("Otros" cuando no se sabe). En el menú del filtro no se añade otra fila a una pantalla ya llena, como dejó previsto D-61. Proponerla por el nombre no gasta IA ni toca el prompt del ticket. Los dibujos, aprobados en una muestra a 375 px en claro y oscuro. |
| D-66 | 2026-11-30 | Productos de temporada (fase 19; contesta sus preguntas del paso 1) | **Fuente:** fruta y verdura del calendario del Ministerio de Agricultura (MAPA); pescado de dos calendarios de divulgación contrastados, porque no hay uno oficial. Todo en una lista fija en `compartido/temporada.js`, sin IA ni red. **Momentos:** Navidad y Reyes, Semana Santa (Pascua calculada) y Todos los Santos, que salen **21 días antes** del día de la fiesta (Navidad hasta Reyes); el resto del año, la estación por meses. Cada momento con sus productos, sus dulces y de 2 a 4 **recetas típicas** escritas en la app. **Dónde:** una tarjeta "Productos de temporada" en Inicio con la foto del momento, que lleva a Temporada (P-33) con dos banners: productos (P-34, con "+ Lista" sin repetir) y recetario típico (P-35, con "Guardar en mi recetario" y "Adaptarla con el Ayudante"). **Fotos reales** de Unsplash y Pexels (unas 29, también una por receta), en WebP de 600 y 1200 px hechas con un script con **sharp** (dependencia de desarrollo, versión fija), con sus créditos en `docs/creditos-fotos.md`; las de los momentos y los banners, en la caché del SW. **Ayudante:** "De temporada: …" va dentro del bloque de la fecha de cada mensaje (`bloqueFecha()`), sin tocar las instrucciones ni las herramientas (D-51). | Elección del autor (2026-11-30), que vio en una maqueta tres tarjetas (dibujo de línea, horizontal e ilustración en color) y eligió la de color, y luego pidió **fotos reales** en vez de ilustraciones; también pidió que la sección tuviera dos banners en vez de una sola página o dos pestañas. Unsplash y Pexels no obligan a citar (Wikimedia sí, con un aviso visible), y las fotos van dentro de la app: pedirlas a su API necesitaría key y red, y avisaría a un tercero con cada foto. La fecha de la fiesta menos 21 días da tiempo a comprar. Las recetas típicas se guardan con origen `manual` para no cambiar el `CHECK` de `origen` (D-63). |
| D-67 | 2026-12-02 | Importar el calendario (fase 20; contesta sus preguntas del paso 1) | **De la casa**: una dirección iCal privada de Google Calendar por hogar, en Perfil › Hogar; la pone o la quita cualquiera de la casa. **Cifrada** con AES-256-GCM (`node:crypto`) y `CLAVE_CALENDARIO` en las variables de entorno; nunca vuelve al navegador ni a los logs. **ical.js** (Mozilla, sin dependencias, versión fija) para leer también los eventos que se repiten. **Franjas de comida y cena elegidas en Perfil** (por defecto 13–16 h y 20–23 h): un evento que pisa la franja llena el hueco; los de día entero, no. **"Fuera de casa" con el título como nota**, sin pisar lo que ya hay y marcado como importado (`evento_uid`). **Se actualiza solo**: lo que se borra o cambia en Google se quita o se mueve, salvo lo que se ha tocado en la app. **Al abrir Semana, como mucho cada 30 minutos, 8 semanas adelante**, y "Sincronizar ahora". **Se comprueba al pegarla** (una lectura). Quitar el calendario borra los importados futuros sin tocar | Elección del autor (2026-12-02). De la casa porque el cuadrante lo es: un calendario por persona llenaría el hueco de todos con la cita de uno. La dirección privada da acceso a todo el calendario, como una contraseña: cifrada, una copia de la base de datos no la enseña. Las reglas de repetición (RRULE, EXDATE, zonas horarias) son fáciles de leer mal a mano; ical.js es la librería de Thunderbird. "Fuera de casa" reutiliza D-50 (no avisa ni cuenta en el equilibrio) y una cita no es un plato. Lo que se toca a mano manda sobre lo importado, para no deshacer lo que decide la persona. |
| D-68 | 2026-12-03 | Plan de la Versión 3 (fases 22 y 23) | **Dos ideas del autor, dos fases sin IA:** 22, **añadir varios productos de golpe** (V3-01): el formulario de siempre con "+ Añadir otro", que apila el producto en una lista corta encima, y "Añadir N al inventario", que los guarda todos con `POST /api/productos/lote`; 23, **"Hoy comes" deslizante** (V3-02): una tarjeta por día en Inicio, de hoy a 6 días después, con flechas en su cabecera, deslizar con el dedo y puntos. Las reglas de D-60 siguen (paso 1 con su D-xx, paquetes preguntando, `sw.js`, iPhone y axe al cerrar cada fase); las herramientas y las instrucciones del chat no cambian | Elección del autor (2026-12-03), viendo maquetas de tres formas de añadir varios (el mismo formulario apilando, filas cortas como el ticket o la revisión del ticket vacía) y dos de pasar de día (flechas y puntos, o una tira de días). Apilando en el mismo formulario cada producto conserva todo (categoría, caducidad, la pregunta de dónde guardarlo) y el lote ya existe (idempotente). Siete días hacia delante es lo que se puede planificar con sentido sin abrir Semana. |
| D-69 | 2026-12-03 | Añadir varios productos de golpe (fase 22; contesta sus preguntas del paso 1) | **✎ vuelve al formulario:** el producto sale de la lista y se carga en el formulario para cambiarlo; se vuelve a apilar con "+ Añadir otro". Si el formulario tenía algo a medias, primero se pide apilarlo o vaciarlo. **Tras "+ Añadir otro" se queda la ubicación**; el nombre, la cantidad y la caducidad se vacían, y la unidad y la categoría vuelven a elegirse solas con el nombre. **Aviso antes de salir** con productos apilados ("Tienes 3 productos sin añadir. ¿Salir sin guardarlos?"); no se guardan en el móvil. Para eso la Vista del router gana `antesDeSalir()` (una promesa: true deja salir): la flecha Atrás, los enlaces y las pestañas preguntan antes de cambiar; con el gesto o el Atrás del sistema (`popstate`), si se cancela se vuelve a poner la URL; al recargar o cerrar, el aviso del navegador (`beforeunload`) | Elección del autor (2026-12-03). Editar en el formulario evita dos formularios a la vez en la pantalla del móvil y reutiliza la validación de siempre. La ubicación se repite casi siempre al guardar la compra (toda la nevera de golpe). Perder tres productos escritos por tocar Atrás sin querer sería frustrante; guardarlos en el móvil añadiría estado que podría quedarse viejo. |
| D-70 | 2026-12-03 | "Hoy comes" deslizante (fase 23; contesta sus preguntas del paso 1) | **API nueva:** `GET /api/plan/dias?desde=AAAA-MM-DD` (sin `desde`, el hoy de la casa) devuelve los huecos con algo de los 7 días que empiezan en `desde`, cada receta completa, como `GET /api/plan/:fecha`; el servicio pide los huecos y luego los ingredientes de todas sus recetas de una vez (no una consulta por receta). Inicio la pide en vez de `GET /api/plan/:fecha`, que sigue para P-15. **Al volver a Inicio:** al abrir la app o tocar la pestaña, Hoy; al volver con Atrás de un día (por ejemplo, tras "Elegir" el jueves), ese día: Inicio guarda el día en su entrada del historial (`history.replaceState({ ...history.state, dia })`), y una entrada nueva no lo tiene. **Día sin nada:** igual que hoy, "Comida · Sin planificar · Elegir" y lo mismo con la cena, cada una a `/plan/:fecha/:tipo` | Elección del autor (2026-12-03). Una petición con todo hace que deslizar sea inmediato y que los 7 días queden en la caché de la API del SW para verlos sin conexión; 7 peticiones al abrir Inicio despertarían Neon con más consultas, y pedirlos al deslizar enseñaría "Cargando…" en cada día. Volver al día de donde vienes respeta lo que estabas haciendo; abrir la app en Hoy es lo que dice el nombre de la portada. Dejar el día vacío igual que hoy deja planificarlo de un toque. |
| D-71 | 2026-12-03 | Landing (fase 24; contesta sus preguntas del paso 1) | **En `/` sin sesión** y sin la app instalada: Inicio pregunta `GET /api/yo` y, con 401, pinta la landing (P-36) en la misma URL, como pantalla pública; con sesión, Inicio; instalada y sin sesión, Entrar como hasta ahora. **Para quien la usaría**, sin parte técnica. **Composición A:** cabecera con titular, "Crear cuenta" y "Entrar" y un iPhone con Inicio; "Cómo funciona" en **4 pasos** (apuntar lo que compras, el aviso de lo que caduca, cocinar con lo que tienes, planificar y la lista), cada uno con su **captura real en un iPhone** y un **dibujo nuevo en color**; "Instálala en tu smartphone" con iPhone (iOS) y Android, tres pasos dibujados en cada uno y el sistema del móvil ya marcado; "Crear cuenta" al final. Titular **"Tu cocina, bajo control"** y textos cercanos, con ejemplos de casa. Capturas a 375 px en claro y oscuro de una cuenta de demostración de desarrollo, en WebP con sharp; dibujos SVG propios con la paleta de D-59; nada externo. **Estilo animado: doodle + narrativa con scroll:** dibujos de trazo que se dibujan solos al entrar (una vez) y, desde 48em, el iPhone fijo (`sticky`) **en el centro**, con los pasos alternando de lado y el dibujo al otro, que cambia de captura en cada paso; en el móvil, el paso 2 hace **zoom a la parte de arriba del iPhone** y cae la notificación; el paso 3 tiene **un ayudante** (blob con gorro, como los avatares de D-52) que dice que con lo que tienes sale un plato; el paso 4 es **"Planifica la semana"** (calendario y captura de Semana; la lista, pequeña). CSS `view()` con un IntersectionObserver de respaldo, sin paquetes. **Excepción a D-56 solo en la landing:** el trazo dura unos 800 ms y anima `stroke-dashoffset`; el zoom, unos 3,4 s, solo `transform`; todo una vez, sin bucles; nada con "Reducir movimiento" | Elección del autor (2026-12-03), viendo dos maquetas (un iPhone grande por paso, o recortes que asoman en tarjetas): la A enseña la app de verdad, paso a paso. El estilo, entre cuatro muestras animadas (doodle, mascota olla, capas con parallax y narrativa con scroll): el trazo a mano encaja con los iconos de línea de la app y pesa poco, y el iPhone fijo explica los pasos sin saltos. La excepción a D-56 es solo para una página que se ve una vez: dentro de la app sigue igual. El vídeo hecho con IA (Higgsfield, opcional) queda aparcado: pide una cuenta de pago y deforma el texto de las pantallas. En `/` la ve quien llega por un enlace sin cuenta, y la app instalada no la necesita (ya sabe qué es). Las capturas reales no se quedan viejas sin darse cuenta: se rehacen con el mismo guion. Los dibujos en color dan a la portada un tono propio, distinto de los iconos de línea de la app. |
| D-72 | 2026-12-03 | El Ayudante no escribe el id de las recetas (arreglo; sin cambiar D-51) | **Lo que pasaba:** en desarrollo, a "¿Qué hago para cenar con lo que tengo?" contestó "…la crema de calabaza y espinacas, que ya tienes guardada (receta 39)…": el `id` le llegaba en el resultado de `leer_recetas` (y `leer_semana` pasaba igual las recetas del cuadrante como `{ id, nombre }`), y como nada decía que era interno, lo citaba. **Arreglo (opción A, elegida por el autor):** solo cambia **lo que devuelven** las herramientas, no las instrucciones ni las definiciones. `resumirRecetas()` da el id como **`recetaId`** (el mismo nombre que en `proponer_huecos`) y añade delante `nota: NOTA_RECETA_ID` ("recetaId es un dato interno: úsalo solo en proponer_huecos y no lo escribas nunca en tu respuesta."); `resumirSemana()` da la receta de un hueco como `{ recetaId, nombre }` y la misma nota, solo si alguna comida es una receta guardada. Los resultados viejos del historial no se tocan (se reenvían tal cual) | Cambiar las instrucciones o la descripción de una herramienta contradecía D-51 y costaba la caché de las conversaciones abiertas (con `drop_block`, D-64, no se rompían). Cambiar lo que devuelve una herramienta no cambia el prefijo de lo ya guardado: no hay excepción a D-51 ni se pierde nada. Ya había un texto del servidor en ese resultado (`aviso`, "solo ves las N más recientes"). Borrar "(receta 39)" del texto al pintarlo se descartó: el streaming llega a trozos, se puede escribir de muchas formas y el historial seguiría llevándolo. No es seguro al 100 %: si vuelve a salir, la siguiente opción es la descripción de `leer_recetas` (otra excepción a D-51, como D-64) |
| D-73 | 2026-12-04 | La portada de la landing es una nevera con scroll (fase 24; cambia la composición A de D-71) | **La nevera es la portada y la explicación:** sustituye a la cabecera con el iPhone y a la sección "Cómo funciona" (no se repite nada). Cerrada, con "Tu cocina, bajo control" y los botones; al bajar, **la puerta se abre girando sobre la bisagra** (`rotateY` con perspectiva, dos caras: por fuera azul con el tirador y los imanes, por dentro sus baldas y el menú de la semana) y **la cámara va de producto en producto** (zoom con `transform`), cada uno con su texto y la captura real de esa parte en un iPhone pequeño. **5 productos:** 1 huevos y ticket, "Apunta lo que compras" (Nuevo producto); 2 espinacas con la campana, "Te avisa de lo que caduca" (Usar pronto y el aviso); 3 calabaza y tomate en el cajón, "Cocina con lo que tienes" (Ayudante); 4 el menú por dentro de la puerta, "Planifica la semana" (Semana); 5 **la nevera se cierra** y la cámara va a la lista pegada en la puerta, "Lo que falta, a la lista" (Lista, captura nueva). Al final se aleja: "¿Empezamos?". Ordenador: la nevera fija (`sticky`) a un lado y los textos pasan al otro; móvil: la nevera fija arriba y el texto sube por debajo. Movimiento: la puerta 1 s y la cámara 0,8 s, solo `transform`; si la puerta se abre o se cierra, la cámara espera a que acabe; el paso activo lo dice el IntersectionObserver de la franja central (como en el paso 3); con "Reducir movimiento", sin animar: la nevera abierta (cerrada en la lista), sin zoom y el producto del paso resaltado. Se quedan "Instálala en tu smartphone", el final, las capturas y el trazo (`marcarVisto()`); se quitan los 4 dibujos `paso-*`. | Maquetas animadas vistas por el autor (2026-12-04): la primera puerta (un panel plano al lado) no le gustó; pidió que se viera abrirse y que la lista cerrara el recorrido en la puerta. Enseña la app como una cocina de verdad, sin repetir los pasos. La excepción a D-56 crece (1 s y 0,8 s), pero solo en la landing y con "Reducir movimiento" quieta. |
| D-74 | 2026-12-04 | La portada de la landing es una cocina ilustrada con el Ayudante andando (fase 24; sustituye a la nevera de D-73) | **Una cocina isométrica sin paredes, estilo ilustración retro:** colores planos, líneas gruesas y finas y sombras de puntos, con la paleta del rediseño v4 (azul noche, arena, cielo, rojo, coral, mostaza). **Imágenes del autor hechas con IA** (Recraft y otras), ampliadas a 2000 px y con el fondo blanco quitado, en capas: la cocina vacía, la portada (la misma cocina con el gorro sentado en la mesa), la mesa recortada (tapa al gorro cuando pasa por detrás), el gorro en 4 posturas (`saluda`, `anda1`, `anda2`, `espinacas`) y la olla. **Personajes:** el Ayudante es **un gorro de cocinero** que te acompaña andando; la olla es Stockpot. **Recorrido con scroll:** la portada se funde con la cocina vacía y la cámara (`translate` y `scale` sobre la imagen, en píxeles de la imagen) va por 5 paradas con el gorro andando hasta cada una y un bocadillo: 1 la encimera, "Apunta lo que compras" ("¡Apuntado!"); 2 la nevera, "Te avisa de lo que caduca" (con las espinacas, "¡Caducan hoy!"); 3 los fogones, "Cocina con lo que tienes" (la olla sale de un salto en el fuego); 4 la mesa, "Planifica la semana"; 5 la vitrina, "Lo que falta, a la lista". Al final, el círculo de las películas antiguas se cierra sobre la olla: "¿Empezamos?". Cada parada, una pantalla de scroll con su tarjeta encima de la escena (abajo en el móvil, a la derecha en el ordenador). El bocadillo va fuera de la cámara (se lee igual con cualquier zoom) y no se sale de la pantalla. Con "Reducir movimiento", la cámara va a cada parada sin recorrido y el gorro no anda. Sigue la excepción a D-56 solo en la landing. **Paso 2 (2026-12-05):** las imágenes se rehacen con Gemini (las de Recraft gratis son de Recraft), con una segunda postura de andar y la portada igual a la cocina salvo el gorro; movimiento "Encaja" (`scroll-snap` solo en el recorrido); cada paso con su captura; las imágenes, en la caché la primera vez que se ven (fuera de `ARCHIVOS`). | El autor quería un estilo propio y reconocible ("colores planos, mezcla de líneas gruesas y finas, sombras a base de puntos"). Tres maquetas en SVG hechas a mano y una con sus imágenes (2026-12-04): la buena es la suya. El vídeo con IA (Higgsfield) no salió en el plan gratuito, y el scroll va al ritmo de quien lee, pesa menos y se puede parar. Un personaje que anda contigo enseña la app como una visita por la cocina, y la nevera de D-73 cabe dentro como una parada. El rediseño de toda la app con el estilo v4 es otra decisión. **Cerrada el 2026-12-06** (`app-v77`), con la fase 24. |
| D-75 | 2026-12-06 | Rediseño v4 de la app: el estilo retro de la landing (Versión 4, fase 25) | **Componentes comunes** (tokens y `componentes.css`; las pantallas cambian solas). **Intensidad "Como la landing":** borde de 2,5 px y sombra dura de 4 px (3 px en botones y chips elegidos), sin desenfoque. **Oscuro de verdad:** superficies azul noche con el borde y la sombra en azul cielo `#8fb3c9`. **Botón principal:** sombra cielo en claro; en oscuro, borde azul noche y sombra arena. **Al pulsar** se hunde en su sombra (`translate()` y la sombra se quita), excepción pequeña a D-56. **Personajes:** el gorro en los estados vacíos y como cara de cada respuesta del Ayudante; la olla en Bienvenida, recortados de las ilustraciones de la landing. Se abre la Versión 4 con esta fase. **Cambio (el mismo día, maqueta "Intermedio"):** borde de 3 px y sombra de 5 px (4 en botones), radios de 16 px, la mostaza de la landing en la pestaña activa y bajo los títulos de sección, los dibujos de categoría en círculos mostaza clara y cielo, y el gorro de los vacíos en un círculo de rayos; la landing se queda con 2,5 y 4 px. Fraunces se queda (D-59). Después, el saludo de Inicio en dos líneas ("Hola," pequeño y el nombre a 36 px) y la trama de puntos de la landing, muy suave, en el fondo de la página. En el paso 4: el gorro en todos los vacíos (también los de error) y los personajes en la caché al instalar, no al verse. | Elección del autor viendo una maqueta con la app de verdad en tres intensidades y en los dos modos. La app y la landing se ven como lo mismo, y el estilo es reconocible. Cambiar solo los componentes comunes lo deja en una fase. El oscuro sigue siendo oscuro: las tarjetas crema deslumbrarían de noche. La sombra del botón principal no puede ser de su color, porque no se vería. El gesto de hundirse es el del estilo retro y no anima nada caro. |
| D-76 | 2026-12-06 | Los avatares al estilo nuevo (fase 25; cambia el aspecto de D-52 sin tocar D-56) | **Blobatar se queda**, sin su círculo: el círculo lo pinta el CSS de `.avatar` con la línea, la sombra dura y un fondo **mostaza clara o cielo** según el tono del blob (`compartido/fondoAvatar.js`, OKLab sin la L); en oscuro, el azul, y arena para los blobs muy oscuros. A 24 y 32 px, línea de 1,5 px y sin sombra. La semilla, "Otro avatar", la ruleta, las caras y el parpadeo no cambian. | Se probó a cambiarlos por 12 dibujos de Gemini (comida con cara), pero una imagen fija pierde el parpadeo, la mirada y las caras (D-56) y cada dibujo pedía repetirse varias veces. Con CSS no se pierde nada, encaja con la fase 25 y los blobs ya no se pierden sobre su fondo (el oliva de Lucía sobre la mostaza). |
| D-77 | 2026-12-06 | Un tupper de casa en el cuadrante (arreglo tras la fase 25; amplía D-50) | **Cuarto tipo de hueco**, "Un tupper de casa": columna `tupper_id` en `cuadrante` (migración `015`) con clave ajena doble `(tupper_id, hogar_id)` y `ON DELETE SET NULL (tupper_id)`; un `CHECK` la deja solo sin receta ni "fuera de casa". **El nombre se copia en `texto_libre`**, así que aviso, chat, equilibrio y `nombrePlato()` no cambian y el nombre se queda si el tupper se consume o se borra. Solo tuppers sin consumir de la casa; **avisa** (no impide) si caduca antes del día. Semana, Plan del día e Inicio lo marcan como tupper con su caducidad o "ya consumido". Las herramientas del Ayudante no cambian | Elección del autor (2026-12-06), entre escribir el nombre a mano (sin enlace) y enlazarlo. Enlazado, el plan sabe cuándo caduca y lo dice; copiar el nombre evita tocar todo lo que ya lee `texto_libre`. La clave doble impide apuntar al tupper de otra casa sin una comprobación más en el servicio. Un aviso y no un error: comerse el tupper un día después de la fecha es decisión de la persona |
| D-78 | 2026-12-06 | Lanzamiento: abrir Stockpot a más gente (fase 26; amplía D-01, D-53 y SEC-04) | **Dominio `stockpot.app`** comprado en Cloudflare; `onrender.com` lleva a él (301). **Beta solo con el enlace** (registro abierto, 5 a 10 personas, sin anunciarla). **El email se confirma antes de entrar** (enlace de Resend; las cuentas de antes quedan confirmadas). **Tope diario global de IA de 200 usos** (tickets + mensajes) en `TOPE_IA_DIARIO`; al llegar, la IA se para con un aviso y lo demás sigue. **Contacto `hola@stockpot.app`** (enrutamiento de Cloudflare). **Textos legales**: borrador de Claude revisado por el autor (privacidad completa, condiciones de uso, aviso legal) y una casilla al registrarse (condiciones, privacidad y 14 años o más). **Copias: las de Neon** | Elección del autor (2026-12-06). El dominio va antes que la gente porque la instalación, la sesión y los avisos van atados al origen. Sin confirmar el email, cualquiera podía crear cuentas y gastar su cuota de IA hasta el límite de Anthropic, que la pararía para todos; el tope propio falla antes y con un mensaje claro, y en una variable se ajusta sin desplegar. Al ser abierta, el autor es responsable del tratamiento (RGPD): la privacidad tiene que decir quién es, cómo contactar y los derechos. Una beta pequeña deja arreglar fallos antes de enseñarla |
| D-79 | 2026-12-07 | Correcciones antes del lanzamiento: caducidad en el ticket, buscador en Inventario, Entrar y Registro con el gorro y preferencias alimentarias (antes del paso 2 de la fase 26; amplía D-48, D-52, D-64 y D-75) | **Ticket:** "Caducidad (opcional)" al editar cada línea, con los atajos "+3 días", "+1 semana" y "+1 mes"; la IA no la adivina. **Inventario:** una lupa junto a los filtros abre "Buscar en el inventario"; filtra al escribir, sin red, por trozos del nombre sin tildes, productos y tuppers, en las dos vistas, sumado a los filtros; va en la URL (`?buscar=`) pero no se recuerda. **Entrar y Registro:** el formulario en una tarjeta retro y el gorro asomando por detrás, por la esquina de arriba a la izquierda, con las manos en el borde (imagen nueva de Gemini, `gorro-asoma.webp`). **Preferencias por persona** en Perfil › Alimentación: vegetariana, vegana, sin gluten y sin lactosa, y, aparte, "Lo que no encaje": marcarlo al final u ocultarlo (migración `016`, columnas en `usuarios`; la confirmación del email de la fase 26 pasa a la `017`). Lo que no encaja en Productos de temporada y el Recetario típico sale al final, atenuado y con su motivo, u oculto con una línea que lo dice; tu recetario no se toca. Qué rompe cada dieta, en una tabla a mano (`compartido/dietas.js`), y ante la duda, no encaja. El Ayudante las recibe en el bloque de cada mensaje (`bloqueFecha()`), no en las instrucciones (D-51). | El autor las echó en falta usando la app (2026-12-07). Las preferencias son de cada persona porque en una casa se come distinto; marcar en vez de ocultar enseña lo que hay sin esconderlo, y ocultar queda para quien lo prefiera. Una tabla a mano, como la temporada, se puede probar y no gasta IA; ante la duda, mejor dejar fuera algo apto que proponer gluten a una persona celíaca. Las maquetas de Entrar (gorro de pie, bocadillo, olla) no convencieron al autor: pidió el gorro asomando y apoyado, y generó la imagen en Gemini. |
| D-80 | 2026-12-09 | Servidor propio con IP exclusiva (dentro de la fase 26; sustituye a D-07 en el alojamiento y amplía D-78) | **Un VPS en clouding.io** (Ubuntu 24.04, España) con la app como servicio de systemd detrás de **Caddy** (HTTPS automático, HTTP/3, HSTS, streaming del chat). Todo como código en `infra/` (provisionado, DNS y comprobación, idempotentes); despliegue con **GitHub Actions** a `releases/<sha>` y enlace `current`, con rollback que no cruza migraciones; DNS de Cloudflare en "solo DNS" con CAA para Let's Encrypt. Neon, Resend y Anthropic no cambian. Secretos solo en Bitwarden, `/etc/stockpot/env` y los secretos de GitHub. Se hace junto con el dominio para cambiar de origen una vez. Quedan 4 preguntas para el paso 1 (§10) | Durante los partidos, las operadoras españolas bloquean IPs de Cloudflare por orden de LaLiga, y Render sale por Cloudflare (comprobado el 2026-12-09): la app no carga. Un dominio en Render no lo evita. Plan traído por el autor (pensado para una web estática) y ajustado por Claude a una app Node con base de datos externa, avisos y cron. |
| D-81 | 2026-12-11 | Dominio y DNS sin Cloudflare (cambia D-78 en el dominio y `hola@`, y el paso 5 de D-80) | **`stockpot.es`** (`stockpot.app` es de otra persona) en un **registrador español con su propio DNS**: los registros (A/AAAA a `187.33.147.73`, `www`, CAA para Let's Encrypt) a mano en su panel, sin `infra/dns.sh` ni token; `hola@stockpot.es` con la redirección de correo del registrador. `alvaroalme.dev` y `correo.alvaroalme.dev` (Resend) siguen en Cloudflare | Con Cloudflare solo como DNS, la web ya no pasa por su proxy, pero un bloqueo amplio de LaLiga podría pillar también sus servidores DNS. Sin Cloudflare desaparece ese riesgo y sobra un script (son 3 o 4 registros que no cambian). Cloudflare no vende `.es`. Elegido por el autor entre `stockpot.es` y `getstockpot.app`. |
| D-82 | 2026-12-11 | Analítica con Google Analytics 4 (propia; amplía SEC-04 y P-18) | **GA4 con Consent Mode v2 básico:** no se carga nada de Google hasta "Aceptar"; **ventana con velo** (como D-57) con la cara del gorro, "Rechazar" igual de visible y "Más información"; la decisión, en el dispositivo (24 meses). Se cambia con un **interruptor arriba de `/privacidad`**. **También la landing.** `page_view` a mano en cada pantalla con el patrón de la ruta y el nombre fijo de la pantalla; eventos `sign_up`, `login`, `ticket_escaneado`, `mensaje_ayudante` y `receta_cocinada`, y `modo_app` (instalada o navegador). Sin `user_id`, Signals ni publicidad. **ID de medición en el código** (es público). **Solo en `stockpot.es`.** La CSP se abre solo a lo que pide GA sin publicidad, sin nada en línea | El autor quiere ver usuarios en tiempo real, el tiempo medio y las pantallas en las que más tiempo se pasa, y eligió GA4 frente a métricas propias y Umami porque saberlo usar le ayudará a encontrar trabajo (sesión de D-80). La AEPD trata las cookies de GA como no esenciales: sin consentimiento previo no se carga. Elegido por el autor viendo la maqueta (2026-12-11): la ventana con el gorro entre una tarjeta abajo y el gorro asomando. La landing da el embudo de quien llega a quien crea la cuenta. Medir por patrón de ruta y no por la URL no manda a Google ni ids ni lo que se busca. |
| D-87 | 2026-12-19 | La beta (fase 26, paso 8; concreta D-78) | **Fallos por email a `hola@stockpot.es`**; **"Contar un fallo" en Perfil** abre el correo con el asunto y la versión puestos; **mensaje de invitación** en borrador de Claude que manda el autor; **termina tras 2 semanas sin fallos graves** (no poder entrar o perder datos reinicia la cuenta) | Elección del autor (2026-12-19). `hola@` ya funciona y llega a su buzón: un formulario propio sería una tabla más de datos personales. La versión en el asunto dice si a esa persona le ha llegado lo último. Un plazo con criterio evita alargar la beta sin fin |
| D-86 | 2026-12-18 | Fiabilidad antes de la beta (fase 26, paso 6; concreta D-78) | **Alertas por email de cron-job.org** en la tarea de los avisos: falla, vuelve a funcionar y se desactiva. **Fallo es lo que ve cron-job.org** (sin caer, sin 5xx, menos de 30 s), sin código nuevo. **Repaso de seguridad de la app y de `infra/`** desde §9.12, en §9.13, con los hallazgos enseñados antes de arreglarlos. **Copias: solo la ventana de Neon**: 6 horas en el plan gratis (2026-12-19) | Elección del autor (2026-12-18). La llamada de cada 5 min ya prueba que el VPS, la app y Neon responden: su alerta cubre la caída que más importa sin vigilancia nueva. Desde §9.12 cambió también dónde corre la app (VPS, Caddy, Actions), así que el repaso lo incluye. Para una beta de 5 a 10 personas, la ventana de Neon basta |
| D-85 | 2026-12-18 | Confirmar el email y el tope global de IA (fase 26, paso 5; concreta D-78) | **Crear la cuenta no abre sesión**: "Mira tu correo" con "Reenviar el enlace"; **el enlace confirma y pide entrar** (no abre sesión); entrar sin confirmar da un aviso con "Reenviar el enlace". **Las cuentas sin confirmar se borran a los 7 días**; registrarse otra vez con ese email solo reenvía el enlace, y restablecer la contraseña también confirma. **Tope global con un contador propio** (una fila por día, hora de Madrid, tickets y mensajes juntos). **`TOPE_IA_DIARIO` vale 200 si falta** | Elección del autor (2026-12-18). El correo se abre a menudo en Safari, que no comparte la sesión con la app instalada: abrir sesión ahí la dejaría en el sitio equivocado. Sin borrar las cuentas sin confirmar, cualquiera podría dejar ocupado el email de otra persona; reenviar sin cambiar nada evita que alguien cambie la contraseña de una cuenta ajena pendiente. El contador propio no se pasa del tope con dos peticiones a la vez y no depende de la zona horaria de cada hogar. El valor por defecto evita tener que tocar el servidor antes del push |
| D-84 | 2026-12-18 | Textos legales y la casilla del registro (fase 26, paso 4; amplía D-78 y cambia lo decidido el 2026-12-11 sobre `hola@`) | **`hola@stockpot.es` desde la beta** (Alojamiento Mini de DonDominio, alias al buzón del autor; con sus `MX`, el SPF `-all` y el DMARC `reject` se quedan). **Responsable: Alvaro Almecija.** **Dos páginas:** `/privacidad` completa (responsable y contacto, base legal de cada uso, cuánto se guarda, derechos y reclamación ante la AEPD, transferencias a EE. UU., 14 años) y `/condiciones` (aviso legal arriba y condiciones de uso: sin garantías, caducidades y recetas de la IA orientativas y sin tener en cuenta alergias). **Casilla obligatoria** al crear la cuenta, comprobada en el servidor y con su fecha en `condiciones_aceptadas_en` (migración `017`); las cuentas de antes, aceptadas | Elección del autor (2026-12-18). Un perfil de GitHub no vale como canal para ejercer los derechos: hace falta un email. Guardar la fecha prueba que se aceptó y deja volver a preguntar si cambian los textos. El aviso legal es corto (quién y cómo contactar) y cabe arriba de las condiciones. |
| D-83 | 2026-12-12 | LCP de la landing por debajo de 2,5 s sin cambiar cómo se ve (§10, "LCP de la landing") | **A.** Las capas de la cocina se piden cuando la portada ya está pintada (`data-src` y `pedirCapas()` en `landing.js`). **B.** Las 38 pantallas se descargan al abrirlas (`perezosa()` e `import()` en `app.js`); el SW las sigue precacheando todas. **C.** Portada del móvil de 1536 px a calidad 80 (`srcset` con la de 2048 y `sizes="105vw"`) | El LCP era de 8,4 s: 1,2 MB de imágenes pedidas a la vez y unos 95 módulos de JS antes de pintar nada. Con las tres, 2,4 s medidos (solo A, 4,2 s; A y B, 3,3 s). Un `preload` no servía: el `<img>` lo crea el JS. Sin bundler (D-52): `import()` es del navegador. "105vw" porque la cocina sale algo más ancha que la pantalla y con "100vw" Chrome tomaba la portada por ampliada y el LCP pasaba a la capa de debajo |

### 11.2 Propuestas (aceptadas el 2026-10-19 como D-16 a D-26; P-12 pasa a la fase B)

| # | Propuesta | Por qué la recomiendo | Alternativa principal |
|---|---|---|---|
| P-01 | Cada persona está en **un solo hogar**. Al unirse a otro, si estaba sola en el suyo y tiene datos, se le pide confirmar y **su hogar anterior se borra** | Modelo simple (`PRIMARY KEY (usuario_id)` en `miembros`) y sin datos huérfanos | Varios hogares por persona, con un selector de hogar (complejidad alta) |
| P-02 | Contraseña de 10 a 128 caracteres, sin reglas de "mayúscula + símbolo"; sesión de 30 días | Longitud > complejidad; no obliga a entrar a cada rato en el iPhone | Sesión de 7 días (más segura, más incómoda) |
| P-03 | El ticket viaja como **base64 dentro de JSON** (sin paquetes de *multipart*), con los mismos límites de 5 MB y 25 MB. La foto se reduce en el navegador con `<canvas>` antes de enviarla | Igual que Expo (`quality: 0.5` y base64), sin dependencias | `multipart/form-data` con `multer` (+1 paquete, menos memoria) |
| P-04 | Una carpeta `compartido/` con módulos ES que ejecutan **a la vez** el navegador y Node | Las reglas (unidades, límites, "qué me falta") existen una sola vez: paridad garantizada | Duplicar el código en frontend y backend |
| P-05 | Pruebas con `node:test` (incluido en Node) | Sin paquetes; suficiente para la lógica pura y los validadores | Jest o Vitest (+ paquetes y configuración) |
| P-06 | **Idempotencia** con `clave` UUID en "Guardar ticket" y "La he cocinado" (tabla `operaciones`) | Un corte de red tras guardar no duplica el ticket ni descuenta dos veces | Aceptar el riesgo de duplicados |
| P-07 | El servidor **rechaza (409)** un descuento mayor que lo disponible en ese momento, en lugar de recortarlo en silencio | Con un hogar compartido, otra persona puede haber gastado el producto; decide el usuario, no la app | Recortar a lo disponible, como hacía `Math.min` en el cliente de Expo |
| P-08 | Los avisos de tuppers y del plan llegan a **todos los dispositivos de todos los miembros** del hogar | Es la nevera de los dos | Avisar solo a quien creó el tupper |
| P-09 | Desarrollo en `http://localhost`; **las pruebas del iPhone se hacen contra Render** (HTTPS) | Web Push exige HTTPS; evita abrir el firewall (SEC-01) | Túnel HTTPS al PC (exige instalar algo y exponerlo) |
| P-10 | Recuperación de contraseña en la **fase 8** (pasó a la 9 con D-48, a la 11 con D-52 y a la **10** con D-53); el proveedor de correo se decide entonces | No bloquea nada anterior y añade una cuenta externa más | Hacerla en la fase 2 |
| P-11 | Una sola tarea de cron-job.org cada 5 min (despierta Render y revisa la agenda) | Una sola pieza externa | Dos tareas (una para mantener despierto y otra para avisar) |
| P-12 | *(Para la fase B)* Dónde guardar las recetas sugeridas sin guardar (memoria o `sessionStorage`) y el campo de fecha (texto DD/MM/AAAA como en Expo, o `<input type="date">`) | Son decisiones de UX: te las plantearé con opciones en `DISENO_UI.md` | — |
