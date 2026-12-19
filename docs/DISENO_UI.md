# Diseño de la interfaz — Stockpot (antes Vigía y Recetas Nevera PWA)

| | |
|---|---|
| **Estado** | Fase B **aprobada** el 19 de octubre de 2026 |
| **Fecha** | 19 de octubre de 2026 |
| **Basado en** | `docs/COMPONENTES.md`, `constants/tema.ts` y `app/**/*.tsx` de la app Expo; `docs/ARQUITECTURA.md` (decisiones D-01 a D-32) |
| **Decisiones de diseño** | D-27 navegación · D-28 páginas y `<dialog>` · D-29 tipografía · D-30 iconos · D-31 sugerencias en el servidor · D-32 fecha nativa · D-41 identidad crema y salvia (30-10-2026, sustituida) · D-45 identidad Vigía (07-11-2026, sustituida) · D-59 identidad Stockpot (25-11-2026) · D-50 cuadrante por fechas · D-51 chat ayudante (registro en `ARQUITECTURA.md` §11) |

**[sin verificar]** marca lo que se comprueba en el iPhone en la fase indicada antes de darlo por bueno.

---

## 1. Principios de UX

| # | Principio | Cómo se nota en la interfaz |
|---|---|---|
| 1 | **La IA propone, el usuario decide** | Nada de lo que devuelve Claude se guarda sin revisar: el ticket se confirma línea a línea y una receta solo descuenta tras "La he cocinado". La pantalla lo dice: "No se guarda nada hasta que pulses «Guardar»" |
| 2 | **Nunca datos a medias** | Guardar un ticket, cocinar o guardar una receta es todo o nada. Si falla, el mensaje dice **"No se ha guardado nada"**, nunca "algunos productos…" |
| 3 | **Preguntar en vez de suponer** | Si un alimento puede ir en varios sitios, se pregunta "¿Dónde lo guardas?". Si las unidades no cuadran, "¿Cuánto has gastado?". La app nunca se inventa una conversión ni una ubicación |
| 4 | **Lo urgente, primero** | Las listas se ordenan por caducidad. "Caduca hoy" y "Caducado" van en rojo, de 1 a 3 días en naranja, **siempre con texto** además del color |
| 5 | **Una acción principal por pantalla** | Solo un botón `primario` por pantalla, fijo en el pie, al alcance del pulgar |
| 6 | **Saber siempre qué está pasando** | Cada pantalla tiene los estados cargando, vacío, error, sin conexión y con datos; cada guardado tiene estado "Guardando…". Nunca hay una pantalla en blanco |
| 7 | **La casa es compartida** | Los mensajes lo tienen en cuenta: "Alguien de tu casa ha cambiado el inventario. Revisa las cantidades." Los avisos llegan a todos los miembros |
| 8 | **Ser sincero con los límites** | Si los avisos no pueden funcionar (PWA sin instalar, permiso denegado), se explica por qué y cómo arreglarlo, en lugar de fallar en silencio. Antes de gastar una llamada de IA se ve cuántas quedan hoy |
| 9 | **Lenguaje de cocina, no de informática** | "Guardar 5 productos", "Te falta", "Que aproveche". Nada de "error 500" ni "sincronizar" |
| 10 | **Accesible por defecto** | Contraste AA, 44 px, foco visible, lectores de pantalla y tamaño de letra del sistema desde el primer componente, no como un añadido final |

---

## 2. Tokens de diseño (variables CSS)

Archivo: `web/css/tokens.css`. Es la **única** fuente de colores, espacios, radios y tamaños. Ningún otro CSS escribe un color a mano (como en `tema.ts`).

### 2.1 Colores: Stockpot, arena, marino y azul polvo (D-59)

Identidad de **Stockpot** (D-59, sustituye a Vigía, D-45; detalle en `docs/marca.md`). Se eligió así:
- **Base:** **arena** (`#f6ead2`, el caldo) y encima las listas, los campos y los diálogos en `superficie` (`#fffbf3`). En oscuro, un marino casi negro (`#0b1822`) con la letra arena.
- **Primario:** **marino** (`#0f2f45`): el texto blanco del botón da 13,9:1 y el mismo color sirve como texto. En oscuro, el botón es azul polvo (`#8fb3c9`) con el texto marino.
- **Tinte** (nuevo): **azul polvo**, solo como **relleno** con `--color-sobre-tinte` encima (el chip elegido y el botón del Ayudante). Como texto sobre la arena da 1,9:1: nunca así.
- **Acento:** **vino** (`#8c1c13`; coral `#e8877b` en oscuro), solo para la marca y los gráficos, nunca en botones ni texto pequeño.
- **Caducidad:** los tres estados `ok`, `pronto` y `caducado` con su color, su fondo y, desde D-59, su **borde** (`--color-borde-ok/pronto/caducado`): sobre la arena el fondo solo no basta. `peligro`, `aviso` y `exito` son sus alias. El principal no puede ser verde, ámbar ni rojo, para no confundirse con ellos.
- **Estilo:** plano y sobrio, de herramienta: sin degradados, sombras mínimas (con el tono marino).

Los valores están en `web/css/tokens.css` (claro en `:root`, oscuro en `@media (prefers-color-scheme: dark)`); aquí no se repiten para que no se desfasen.

**Contraste medido** (WCAG; texto ≥ 4,5:1, bordes de controles, botón sobre el fondo y gráficos ≥ 3:1):

| Par | Claro | Oscuro |
|---|---|---|
| texto / fondo · superficie | 12,89 · 14,89 | 15,08 · 13,44 |
| texto-secundario / fondo · superficie | 7,84 · 9,05 | 11,63 · 10,37 |
| texto-tenue / fondo · superficie | 5,48 · 6,32 | 8,53 · 7,60 |
| placeholder / fondo · superficie | 4,71 · 5,44 | 6,89 · 6,14 |
| primario-texto / fondo · superficie | 11,65 · 13,45 | 8,10 · 7,22 |
| sobre-primario / primario (texto del botón) | 13,88 | 6,25 |
| primario / fondo (botón y anillo de foco) | 11,65 | 8,10 |
| borde-control / fondo · superficie | 3,68 · 4,25 | 5,28 · 4,70 |
| acento / fondo (solo marca y gráficos) | 7,69 | 7,01 |
| sobre-tinte / tinte (chip elegido, Ayudante) | 6,25 | 8,34 |
| ok / fondo-ok · superficie | 5,61 · 6,38 | 7,99 · 9,23 |
| pronto / fondo-pronto · superficie | 4,77 · 6,65 | 7,86 · 9,09 |
| caducado / fondo-caducado · superficie | 5,15 · 7,65 | 6,78 · 6,99 |
| sobre-peligro / peligro (botón Borrar) | 7,90 | 6,78 |

**Reglas:**
- `--color-primario` es para **rellenos** (botón, pestaña activa); para texto marino se usa `--color-primario-texto` (en los dos modos es el mismo color que el primario).
- `--color-tinte` solo como relleno y siempre con `--color-sobre-tinte` encima.
- `--color-acento` nunca va en botones ni en texto pequeño: solo en la marca y en gráficos.
- `--color-borde` es solo decorativo (separadores). El borde que **delimita** un campo o un chip es `--color-borde-control`. Los `--color-borde-ok/pronto/caducado` también son decorativos: la etiqueta ya lleva texto e icono.
- La caducidad se muestra como **etiqueta** con texto e icono distinto (aspa = caducado o caduca hoy, reloj = de 1 a 3 días, punto = aún le queda), nunca solo con el color.
- Solo se combinan los pares de la tabla. Si hace falta uno nuevo, se mide antes de usarlo.

En `index.html` también van dos `<meta name="theme-color">` (uno por modo con `media="(prefers-color-scheme: …)"`) con `#f6ead2` y `#0b1822`, para el color de la barra del navegador **[sin verificar]** en la PWA de iOS.

### 2.2 Espacio, radios, tamaños

```css
:root {
  /* ESPACIO: múltiplos de 4, en px (no crecen con la letra: crecen los textos) */
  --espacio-xs: 4px;
  --espacio-s: 8px;
  --espacio-m: 12px;
  --espacio-l: 16px;
  --espacio-xl: 24px;
  --espacio-xxl: 32px;
  --espacio-xxxl: 48px;

  /* RADIO: más contenidos que antes; es una herramienta, no un juguete. */
  --radio-s: 6px;          /* campos de texto */
  --radio-m: 10px;         /* tarjetas, filas y <dialog> */
  --radio-l: 14px;         /* botones */
  --radio-pildora: 999px;  /* chips y etiquetas de caducidad */

  --tactil: 44px;          /* mínimo de cualquier zona pulsable */
  --ancho-maximo: 640px;   /* el contenido no se estira */
  --ancho-barra-lateral: 88px;
  --alto-navegacion: 64px;  /* barra inferior del móvil, sin la zona segura */
}
```

Las sombras y el velo del `<dialog>` están en el bloque de colores de §2.1, **antes** del modo oscuro: si fueran después, pisarían los valores del oscuro.

### 2.3 Tipografía: tamaños de `tema.ts` y tamaño de letra del sistema (D-29)

**El problema:** en iOS, Safari no aplica el tamaño de texto del sistema a una web normal. Solo lo hace si la raíz usa `font: -apple-system-body` ([Vispero](https://vispero.com/resources/text-resizing-web-pages-ios-using-dynamic-type/), [WebKit bug 260880](https://bugs.webkit.org/show_bug.cgi?id=260880)). Ese valor vale 17 px con el tamaño por defecto (**[sin verificar]**, fase 1), no 16.

**La solución:** se toma **17 px como unidad** (`1rem`) en todas partes, y cada tamaño de `tema.ts` se escribe como `px / 17` en `rem`:
- **En el iPhone**, `1rem` es el tamaño de letra del usuario: todo crece o decrece con él.
- **En los demás navegadores**, `html { font-size: 106.25% }` (16 × 1,0625 = 17 px) respeta el tamaño de letra que el usuario haya configurado en su navegador.
- Con el tamaño por defecto, los tamaños son **exactamente los de `tema.ts`**. Si en el iPhone no fuera 17 px, solo hay que cambiar ese número.

**Dos letras (D-29 ampliada por D-59, antes D-45):**
- **Texto:** la del sistema (`--fuente-texto`), para conservar el tamaño de letra de iOS y no descargar nada.
- **Títulos y marca** (`h1`–`h3`, el nombre "Stockpot", el código de invitación): **Fraunces** 700 (`--fuente-titulos`), licencia OFL, un solo archivo de 32 KB con el eje de tamaño óptico (`opsz`, solo los caracteres latinos, de Google Fonts) en `web/fuentes/` (la CSP solo permite `'self'`), con `font-display: swap` y `preload` en `index.html`. Está en `ARCHIVOS` de `sw.js`, así que también funciona sin red. Sustituye a Bricolage Grotesque (D-45).

```css
@font-face {
  font-family: "Fraunces";
  src: url("/fuentes/fraunces.woff2") format("woff2");
  font-weight: 700;
  font-display: swap;
}
html {
  font-family: var(--fuente-texto);
  font-size: 106.25%;                 /* 1rem = 17 px con el tamaño por defecto */
  -webkit-text-size-adjust: 100%;     /* iOS no agranda el texto por su cuenta al girar */
}
/* Pantallas táctiles de Apple: tamaño de letra del sistema (Dynamic Type).
   "hover: none" evita aplicarlo en el Safari del Mac, donde sale más pequeño. */
@supports (font: -apple-system-body) {
  @media (hover: none) {
    html {
      font: -apple-system-body;
      font-family: system-ui, -apple-system, sans-serif; /* va DESPUÉS del atajo `font` */
    }
  }
}

:root {
  --fuente-titulos: "Fraunces", Georgia, "Times New Roman", serif;
  --fuente-texto: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;

  /* Tamaño (px / 17 rem) · altura de línea. Título y subtítulo, algo mayores
     que en tema.ts para que se note la letra de la marca (D-45). */
  --texto-titulo: calc(20rem / 17);      --linea-titulo: 1.2;      /* 20, 700 (antes 26: D-55) */
  --texto-subtitulo: calc(18rem / 17);   --linea-subtitulo: 1.3;   /* 18, 700 en .titulo-seccion (antes 19) */
  --texto-codigo: calc(26rem / 17);                                /* el código de invitación, para dictarlo */
  --texto-cuerpo: calc(16rem / 17);      --linea-cuerpo: 1.4;      /* 16 */
  --texto-secundario: calc(14rem / 17);  --linea-secundario: 1.429;/* 14 / 20 */
  --texto-pequeno: calc(13rem / 17);     --linea-pequeno: 1.385;   /* 13 / 18 */
  --texto-seccion: calc(13rem / 17);     /* ya no se usa en .titulo-seccion (D-45) */
  --peso-normal: 400;
  --peso-fuerte: 600;
  --peso-titulo: 700;
}
```

**Media queries en `em`** (`48em`, no `768px`): así, si el usuario agranda la letra, el diseño cambia antes a la versión estrecha en lugar de cortar textos.

### 2.4 Foco y movimiento

```css
:root { --foco: 3px solid var(--color-primario); --foco-separacion: 2px; }

:focus-visible { outline: var(--foco); outline-offset: var(--foco-separacion); }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
}
```

**Movimiento (D-56, fase 11).** Tokens:

```css
:root {
  --duracion-rapida: 150ms;   /* color al pasar o pulsar, cambio de pestaña */
  --duracion-media: 250ms;    /* entrar una pantalla, una fila o un aviso */
  --duracion-lenta: 400ms;    /* solo el nacimiento del avatar */
  --curva-salida: cubic-bezier(0.23, 1, 0.32, 1);   /* lo que entra: rápido y frena */
  --curva-suave: cubic-bezier(0.65, 0, 0.35, 1);    /* lo que va y vuelve */
}
```

Reglas:
- **Solo `transform` y `opacity`** (y las variables `--mo-*` de blobatar). Nunca `height`, `width`, `top` ni `margin`: obligan a recalcular la página y en el iPhone dan tirones.
- **150 a 300 ms** en la interfaz; más largo solo el nacimiento del avatar, que no hace esperar a nada.
- **Lo que entra usa `--curva-salida`**; nada rebota más allá de su sitio.
- **Con "Reducir movimiento"** no se desliza ni rebota nada (la regla de arriba) y las View Transitions no se lanzan. Las expresiones del avatar sí cambian, pero sin transición.
- **Una pantalla que abre abajo (el Ayudante, `abrirAbajo`) entra sin View Transition:** Safari descoloca sus fotos si el scroll cambia dentro de ella y se superponen las dos pantallas. Su contenido aparece con un fundido de `--duracion-rapida` (`fundirDentro()` en `router.js`, Web Animations API); al salir, la View Transition de siempre.
- **Qué se mueve:**
  - **Pantallas:** hacia delante, la nueva entra desde la derecha (24 px y fundido); con la flecha Atrás, desde la izquierda; entre pestañas, solo fundido. La cabecera y la barra se quedan quietas. Con el gesto de iOS, sin animación (iOS ya desliza). Ojo: ese gesto solo existe en Safari; **la app instalada en la pantalla de inicio no tiene gesto de "atrás"** (iOS no lo pone en las apps web). Por eso, **en la app instalada lo hacemos nosotros** (`web/js/gestoAtras.js`, 2026-11-18): un dedo que empieza a menos de 30 px del borde izquierdo, en una pantalla con flecha Atrás y sin ventana abierta, arrastra la pantalla (`translateX` y se apaga un poco); al soltar, si ha pasado de 80 px o va deprisa (0,5 px/ms), la pantalla acaba de irse y se pulsa la flecha (su transición "atrás"); si no, vuelve a su sitio en 150 ms. Si el movimiento es más vertical que horizontal, es un scroll y no se toca. En Safari no se activa: ahí ya está el de iOS. Cómo lo decide `router.js`: `navegar()` va hacia delante y, con `reemplazar` (tras guardar), hacia atrás; la flecha Atrás marca `atrasConFlecha` antes de `history.back()`, y un `popstate` sin esa marca (el gesto o el Atrás del navegador) no se anima; si el camino no cambia (`/?ubicacion=…`, los pasos de Bienvenida), tampoco. La cabecera y la barra tienen su `view-transition-name`; la página vieja se funde en 150 ms y la nueva entra en 250. **Antes de animar, el router espera a que la pantalla nueva tenga sus datos** (`esperarContenido`: hasta que no quede ningún `.carga`, 500 ms como mucho); mientras, se sigue viendo la de antes. Y el "Cargando…" (`.carga`) solo aparece si tarda más de 0,3 s (2026-11-18, tras probarlo en el iPhone: se deslizaba la rueda en vez de la pantalla).
  - **Filas:** las nuevas entran 8 px desde abajo con fundido; las que se borran se funden y se apartan 16 px antes de quitarlas.
  - **Botones:** al pulsar, `scale(0.97)` (en iOS, `:active` solo funciona si la página escucha `touchstart`: hay uno vacío y pasivo en `app.js`) (`scale(0.94)` los de icono y la píldora de Perfil, que son pequeños).
  - **Dónde están:** `web/js/movimiento.js` (`entrar(nodo)`, `salir(nodo)`, que espera a que acabe y lo quita, y `sinMovimiento()`) y las clases `.entra`, `.sale` y `.aviso__marca` de `componentes.css`. Hoy entran y salen las filas de ingrediente (Nueva receta), las líneas del ticket que descartas y los mensajes del Ayudante.
  - **Avisos de éxito:** el "✓" hace un "pop" (de 0,6 a 1).
  - **Etiqueta flotante de los campos** (2026-11-23): solo `transform`. Está siempre arriba y a tamaño normal; sin escribir, `translateY` la baja al centro del campo, y al subir se encoge con `scale(13 / 16)` desde su esquina de arriba a la izquierda (`transform-origin: left top`), en 150 ms con `--curva-salida`. Antes animaba `top` y `font-size`.
  - **Tick de guardado** (D-58, 2026-11-23): en Inventario, tras guardar productos, tuppers o un ticket, un aro verde de 80 px en el centro que se dibuja (`stroke-dashoffset`, 450 ms), después el tick (300 ms) y todo se desvanece (`opacity`) hasta 1,5 s; tras un ticket, "N productos" debajo. El aro va en una tarjeta `superficie` con `sombra-flotante` (entra con `scale(0.9)`) sobre el `--color-velo` con `backdrop-filter: blur(4px)`, para que resalte en los dos modos (2026-11-24). Flota por encima (`position: fixed`, `pointer-events: none`) y el texto va en un `role="status"` solo para el lector. Con "Reducir movimiento", ya dibujado, sin desvanecerse, y se quita a los 1,5 s. Es la única excepción a "solo `transform` y `opacity`".
  - **El avatar:** nace en Bienvenida y tiene expresiones (§3, Avatar).

`primario` sobre `fondo` es uno de los pares medidos, así que el anillo de foco contrasta en los dos modos.

---

### 2.5 Estilo retro de la landing en toda la app (D-75, fase 25)
Decidido el 2026-12-06 viendo la maqueta "Stockpot · Rediseño v4 de la app"
(artefacto privado) y cambiado el mismo día a la versión "Intermedio".
Escrito en el paso 3 (tokens: `--color-linea`, `--grosor-linea`,
`--sombra-dura`, `--sombra-dura-s`, `--sombra-principal`, `--color-mostaza`
y `--color-dibujo`); los personajes, en el paso 4. La landing se queda con
2,5 y 4 px (D-74).
- **Línea:** borde de **3 px** en listas, tarjetas, diálogos, botones,
  chips, campos, el botón de Perfil y la barra de pestañas; la cabecera,
  con una línea abajo del mismo grosor. Color: azul noche `#0f2f45` en
  claro y azul cielo `#8fb3c9` en oscuro (un token nuevo, la "línea"). Los
  separadores entre filas, la línea al 25 %.
- **Sombra dura** (sin desenfoque, del color de la línea): **5 px** en
  listas, tarjetas, diálogos y la barra; **4 px** en botones y en el chip
  elegido. El **botón principal**, con sombra cielo en claro; en oscuro
  (botón cielo), borde azul noche y sombra arena. Los avisos, con la
  sombra del color de su estado.
- **Radios:** 16 px en tarjetas, listas y botones; 12 px en los campos.
- **Mostaza** `#eab54a` (los rayos de la landing), siempre con azul noche
  encima: la pestaña activa (con un aro azul noche por dentro) y una barra
  de 44 × 5 px bajo cada título de sección.
- **Dibujos de categoría:** círculos con borde de 2 px, mostaza clara
  `#f5d38f` y cielo `#8fb3c9` alternos en las listas (en oscuro, azul hondo
  `#24465e` y mostaza tostada `#5c4410`, con el dibujo arena).
- **Letra:** Fraunces (D-59); cabecera a 24 px, títulos de sección y de los
  vacíos a 22 px. Nombres de fila y botones en 700.
- **Saludo de Inicio** en dos líneas: "Hola," con la letra del texto a
  18 px y en el color secundario, y el nombre de pila en Fraunces a 36 px
  (si no cabe, acaba en "…").
- **Lo que antes era "un borde más grueso"** (ya todo lleva 3 px): el día
  de hoy en Semana, con la sombra mostaza; lo que hay que revisar al
  cocinar, con la línea y la sombra rojas; el chip recomendado, con la
  sombra dura; el campo con error, con 1,5 px más de rojo por dentro.
- **Cabecera:** el título con 4 px de aire arriba y abajo (uno largo ocupa
  dos líneas a 24 px); el pie, con la línea arriba.
- **Trama:** puntos de la línea al 16 % (1,5 px cada 7 px) sobre la arena,
  en el fondo de toda la página y de lo que lo pinta encima (cabecera, pie
  y barra). Las tarjetas y las listas siguen lisas.
- **Pulsar:** botones y tarjetas pulsables se hunden en su sombra
  (`translate()` de lo que mide la sombra y la sombra fuera), sin animar
  la sombra: excepción pequeña a D-56, solo en esto.
- **Oscuro:** las superficies siguen azul noche (no las tarjetas crema de
  la landing).
- **Personajes:** el gorro (de la landing) saluda en todos los estados
  vacíos (`crearVacio()`, también "Sin conexión" y "ya no existe"),
  encima del título, dentro de un círculo de 180 px con rayos mostaza
  (`repeating-conic-gradient`; en oscuro, azul noche) y la línea; es la cara de cada respuesta del Ayudante (unos
  40 px, a la izquierda del mensaje, en un círculo cielo); la olla, a
  84 px, a la izquierda del saludo de Bienvenida. Decorativos (`alt=""`)
  y en la caché desde que se instala la app.
- Burbuja de tus mensajes en el chat: tinte azul polvo con borde y sombra
  de 4 px. La cara del gorro, en un círculo cielo con la línea.

## 3. Componentes

### 3.1 Cómo se construyen en JavaScript

- **Cada componente es una función** que recibe un objeto de opciones (como las *props* de React) y **devuelve un elemento del DOM**. Por ejemplo, `crearBoton({ titulo, variante, alPulsar })` devuelve un `HTMLButtonElement`.
- **Todos los nodos se crean con `document.createElement` y `textContent`.** Nunca se usa `innerHTML` con datos (ARQUITECTURA §9.7, XSS). Un ayudante `el(etiqueta, atributos, ...hijos)` evita repetir código.
- **Los cambios de estado son funciones** del mismo módulo (`ponerCargando(boton, true)`) que tocan atributos ARIA y clases, nunca estilos sueltos.
- **CSS con nombres tipo BEM:** `.boton`, `.boton--primario`, `.campo__error`. Solo usa variables de `tokens.css`.
- **Capas** (igual que `COMPONENTES.md`): `web/js/componentes/ui/` para las primitivas, que no saben nada de comida, y `web/js/componentes/` para las de funcionalidad. Se importan desde `web/js/componentes/ui/index.js`.

| Expo (`components/ui`) | Web | Elemento HTML base |
|---|---|---|
| `Pantalla` | `crearPantalla()` | `<main>` + cabecera + contenido + pie |
| `Texto` | Clases `.texto--*` y `.tono--*` sobre el elemento semántico | `<h1>`, `<h2>`, `<p>`, `<span>` |
| `Boton` | `crearBoton()` / `crearEnlaceBoton()` | `<button>` (acción) / `<a>` (navegación) |
| `CampoTexto` | `crearCampo()` | `<label>` + `<input>` + ayuda + error |
| `Selector` | `crearSelector()` | `<fieldset>` + radios nativos con aspecto de chip |
| `Casilla` | `crearCasilla()` | `<input type="checkbox">` + `<label>` |
| `Tarjeta` | `crearTarjeta()` | `<article>` o `<a>` si se puede pulsar |
| `FilaLista` | `crearFila()` | `<li>` + `<a>`; el subtítulo es una etiqueta de estado con su tono, o texto gris con `tono: null` (Perfil) |
| `EstadoCarga` | `crearCarga()` | `<div role="status">` |
| `EstadoVacio` | `crearVacio()` | `<section>` + `<h2>` |
| `Aviso` | `crearAviso()` | `<div role="alert">` o `role="status"` |
| `TituloSeccion` | `crearTituloSeccion()` | `<h2>` |
| *(nuevo)* | `crearNavegacion()` | `<nav>` con las pestañas: 4 en la fase 9 (Ajustes pasa a Perfil, D-52) y 5 con la Lista de la compra (fase 12, D-54) |
| *(nuevo)* | `crearCabecera()` | `<header>` con la flecha Atrás (solo el icono, D-55), título y acción; en las pestañas, también el botón de Perfil con tu avatar (D-52) |
| *(nuevo)* | `crearAvatar()`, `crearAvatarVivo()` | El avatar de una semilla, dibujado por blobatar: `<img>` quieto o `<svg>` vivo (D-52) |
| *(nuevo, sustituye a `Alert`)* | `confirmar()` | `<dialog>` + `showModal()` |
| *(nuevo)* | `crearFranjaConexion()` | `<div role="status">` "Sin conexión" |

**Estados comunes** (cuando aplican):

| Estado | Cómo se ve | Cómo se comunica |
|---|---|---|
| Normal | Estilo base | — |
| Foco | Anillo de 3 px `primario` (`:focus-visible`), solo al navegar con teclado | El navegador lo anuncia |
| Pulsado | `opacity: .7` (como `pressed` en Expo) | — |
| Deshabilitado | `opacity: .45` (como Expo) | `disabled`, o `aria-disabled="true"` con el motivo (ver Boton) |
| Cargando | Indicador giratorio + texto "Guardando…" | `aria-busy="true"` + texto que cambia |
| Error | Borde `peligro` + mensaje con "✗" | `aria-invalid="true"` + `aria-describedby` al mensaje |

### 3.2 Primitivas

#### Pantalla
```html
<div class="app">                                <!-- rejilla: navegación + página -->
  <nav class="navegacion" aria-label="Principal">…</nav>
  <div class="pagina">
    <header class="cabecera">…</header>
    <div class="franja-conexion" role="status" hidden>…</div>
    <main id="contenido" class="pantalla" tabindex="-1">
      <div class="pantalla__contenido">…</div>    <!-- ancho máximo 640, centrado -->
    </main>
    <div class="pie">                            <!-- opcional: acción principal -->
      <div class="pie__interior">…</div>
    </div>
  </div>
</div>
```
- **Variantes:** con pie o sin él; `.pantalla--sin-margen` para las listas de borde a borde (inventario).
- **Pie:** `position: sticky; bottom: 0`, con el borde superior y el `padding-bottom` de la zona segura (§6.4). Dentro: botones en fila con `gap: var(--espacio-s)`, cada uno con `flex: 1`.
- **Accesibilidad:**
  - `<main>` recibe el foco (`tabindex="-1"`) **al cambiar de pantalla**, para que el lector de pantallas empiece por el contenido nuevo;
  - el título de la pestaña del navegador (`document.title`) cambia con cada pantalla ("Inventario · Stockpot");
  - un enlace "Saltar al contenido" es el primer elemento enfocable.

#### Texto
| Clase | Elemento recomendado | Equivalente |
|---|---|---|
| `.texto--titulo` | `<h1>` (una por pantalla) | `titulo` |
| `.texto--subtitulo` | `<h2>`/`<h3>` o `<p>` | `subtitulo` |
| `.texto--cuerpo` | `<p>` (por defecto) | `cuerpo` |
| `.texto--fuerte` | `<p>`/`<strong>` | `cuerpoFuerte` |
| `.texto--secundario` | `<p>` | `secundario` |
| `.texto--pequeno` | `<p>`/`<small>` | `pequeno` |
| `.texto--seccion` | `<h2>` | `seccion` |

Tonos: `.tono--secundario`, `--tenue`, `--primario`, `--peligro`, `--aviso`, `--exito`. **Los encabezados son `<h1>`/`<h2>` de verdad**, no `<p>` con estilo: así VoiceOver puede saltar de sección en sección con el rotor, como en Expo.

#### Boton
```html
<button type="button" class="boton boton--primario">
  <span class="boton__indicador" aria-hidden="true"></span>
  <span class="boton__texto">Guardar tupper</span>
</button>
```
- **Variantes:** `--primario` (fondo `primario`, texto `sobre-primario`), `--secundario` (borde de 1,5 px `primario`), `--peligro` (fondo `peligro`), `--fantasma` (solo texto `primario`). Más `--ajustado`, que no ocupa todo el ancho (`anchoCompleto: false`).
- **Medidas:** `min-height: calc(var(--tactil) + 4px)` (48 px, como Expo); la fantasma, 44 px. `border-radius: var(--radio-l)` (14 px, D-45). Texto `--texto-cuerpo` con peso 600; puede ocupar dos líneas.
- **Cargando:** `aria-busy="true"` y `disabled`; el texto pasa a `tituloCargando` ("Guardando…") y aparece el indicador. **Evita las dobles pulsaciones** (doble guardado o doble llamada a la IA).
- **Deshabilitado por un motivo** (sin conexión, falta confirmar líneas): en lugar de `disabled`, `aria-disabled="true"` + `aria-describedby` hacia el motivo visible ("Necesitas conexión para guardar"). Así el botón sigue enfocable y el lector de pantallas **explica por qué** no se puede pulsar. El JS ignora el clic.
- **Navegar o actuar:** si el botón lleva a otra pantalla ("+ Producto", "Ir a Perfil") se usa `<a class="boton" href="/producto/nuevo">`, que se abre con un toque largo y el lector anuncia "enlace". Si hace algo ("Guardar"), `<button>`.
- **`accessibilityHint`** de Expo → texto visualmente oculto unido con `aria-describedby`.

#### CampoTexto
```html
<div class="campo">
  <div class="campo__caja">
    <label class="campo__etiqueta" for="cantidad">Cantidad</label>
    <input class="campo__entrada" id="cantidad" name="cantidad" inputmode="decimal"
           autocomplete="off" placeholder="Ej. 500" />
  </div>
  <p class="campo__error" id="cantidad-error" hidden></p>
</div>
```
- **Etiqueta flotante (2026-10-30):** la etiqueta está **dentro** del campo, en el centro, como si fuera el texto de relleno. Al enfocar el campo (o en cuanto tiene algo escrito) **sube** a la parte de arriba, en pequeño, y deja ver el *placeholder*. Sigue siendo un `<label for>` de verdad, así que el lector de pantallas la lee igual. Los campos de fecha y hora la llevan siempre arriba (el navegador ya dibuja su formato dentro).
- **El *placeholder* es un ejemplo** ("Ej. Pechuga de pollo", "Ej. 500"), porque la etiqueta ya dice qué hay que poner. Solo se ve con el campo enfocado, cuando la etiqueta ha subido.
- **Variantes por tipo:**
  - texto: nombre, con `autocapitalize="sentences"` y `maxlength="80"`;
  - número decimal: `inputmode="decimal"`, que en iOS saca el teclado numérico con coma;
  - número entero: días, con `inputmode="numeric"`;
  - email: `type="email" autocomplete="email"`;
  - contraseña: `type="password"`, con `autocomplete="current-password"` o `"new-password"` para que funcione el llavero de iCloud;
  - fecha: `type="date"` + "Quitar fecha" (D-32);
  - hora: `type="time"`, en Perfil › Avisos.
- **Medidas:** unos 58 px de alto (espacio para la etiqueta subida y el texto), borde de 1 px `borde-control`, radio `--radio-s`. **Tamaño de letra ≥ 16 px** dentro del campo (`--texto-cuerpo`): si es menor, Safari hace zoom al enfocarlo (comprobado en el iPhone el 2026-11-12: sin zoom).
- **Error:** se rellena y muestra `.campo__error` ("✗ Debe ser un número mayor que 0."), se pone `aria-invalid="true"`, y `aria-describedby` apunta al error (en lugar de a la ayuda, que se oculta como en Expo). El borde pasa a `peligro` **y además** aparece el texto con "✗": la información no depende solo del color.
- **Al pulsar Guardar con errores:** el foco va al **primer campo con error** (el lector de pantallas lo lee con su error). No se anuncian los errores mientras se escribe, para no interrumpir.
- **Deshabilitado:** `disabled` (con el campo tenue).

#### Selector (chips de opción única)
```html
<fieldset class="selector">
  <legend class="selector__leyenda">Ubicación</legend>
  <div class="selector__opciones">
    <input class="oculto-visual" type="radio" name="ubicacion" id="u-nevera" value="nevera" />
    <label class="chip chip--recomendado" for="u-nevera">Nevera<span class="oculto-visual">, recomendado</span></label>
    …
  </div>
</fieldset>
```
- **Por qué radios nativos:** el navegador ya da gratis el grupo (`radiogroup`), las flechas del teclado, el anuncio "1 de 3, seleccionado" y el envío del formulario. El aspecto de chip lo pone el CSS sobre el `<label>`.
- **Estados:**
  - elegido: fondo `primario` y texto `sobre-primario` (`input:checked + .chip`);
  - **recomendado:** borde de 2 px `primario` + "recomendado" para el lector de pantallas. El grosor del borde ya lo distingue sin depender del color;
  - foco: el anillo se dibuja en el chip (`input:focus-visible + .chip`);
  - ninguno elegido: es el estado de "preguntar" (`seleccionado: null` en Expo).
- **Medidas:** `min-height: 40px` (como `TAMANO_TACTIL - 4`) dentro de una fila con `gap: 8px`, más el área del `<label>`. **[sin verificar]** que con 40 px + separación se cumple el objetivo de 44 px; si no, se sube a 44 (fase 1). `flex-wrap: wrap`, así que con letra grande bajan de línea.

#### Autocompletar (D-42)
Desplegable de sugerencias bajo un `CampoTexto` (el nombre del producto). Patrón *combobox* de ARIA:
- el input lleva `role="combobox"`, `aria-autocomplete="list"`, `aria-expanded` y `aria-controls` hacia la lista; la lista es `role="listbox"` y cada sugerencia `role="option"` (≥ 44 px de alto);
- **flechas** arriba y abajo recorren las opciones (`aria-activedescendant` marca la activa, el foco se queda en el input), **Intro** elige y **Escape** cierra;
- las del historial del hogar van primero y muestran su unidad y ubicación en `texto-tenue` ("l · Nevera"); después, las de la lista fija;
- se pide al servidor cuando hay 2 letras o más, esperando 250 ms desde la última tecla; sin red, solo la lista fija;
- elegir una del historial propone también su **unidad y ubicación** (se pueden cambiar).

#### Casilla
`<label class="casilla"><input type="checkbox" class="casilla__entrada"> <span>Marcar el tupper «Lentejas» como consumido</span></label>`. Toda la fila mide ≥ 44 px y se puede pulsar entera. Se usa `accent-color: var(--color-primario)` sobre la casilla nativa (sin dibujar una propia).

#### Tarjeta
- No pulsable: `<article class="tarjeta">`.
- Pulsable: `<a class="tarjeta tarjeta--enlace" href="/receta/3">` con todo el contenido dentro; el lector de pantallas lee el texto del enlace entero (lo que en Expo era `accessibilityLabel`).
- **Variantes `destacada`:** `--primario` (mañana, elegida), `--exito` (línea confirmada), `--peligro` (fila con problema). Borde de 1,5 px, **siempre acompañado de un texto** ("✓ …", "· mañana", el mensaje del problema).
- Fondo `fondo`, borde `borde`, radio `--radio-m`, `padding: 14px`, `margin-bottom: var(--espacio-m)`.

#### FilaLista
```html
<li><a class="fila" href="/producto/7">
  <span class="fila__textos">
    <span class="fila__titulo">Leche</span>
    <span class="fila__subtitulo tono--aviso">Caduca mañana</span>
  </span>
  <span class="fila__detalle">1 l</span>
</a></li>
```
`min-height: 56px` (44 + 12, como Expo) y borde inferior fino. VoiceOver lee el enlace entero como **un solo elemento**: "Leche, Caduca mañana, 1 l".

#### EstadoCarga
`<div class="carga" role="status"><span class="carga__indicador" aria-hidden="true"></span><p>Leyendo el ticket…</p><p class="tono--tenue">Puede tardar unos segundos.</p></div>`
- Variantes: a pantalla completa, centrado, o en línea dentro de una sección.
- `role="status"` hace que el lector anuncie el mensaje sin interrumpir.
- El indicador es un círculo con un borde que gira en CSS; con *reduced motion*, late suavemente en lugar de girar (sigue viéndose que hay actividad).

#### EstadoVacio
`<section class="vacio"><h2 class="texto--subtitulo">Nevera vacía</h2><p class="tono--tenue">…</p><a class="boton boton--secundario boton--ajustado" href="…">Añadir producto</a></section>`. Siempre explica **por qué** está vacío y **qué hacer**.

#### Aviso
`<div class="aviso aviso--error" role="alert"><p class="texto--fuerte">Título</p><p>Mensaje</p><button class="boton boton--fantasma boton--ajustado">Reintentar</button></div>`
- **Tonos:** `--error` (`peligro` / `fondo-peligro`), `--aviso`, `--exito`, `--info` (borde `primario`, fondo `superficie`).
- **Anuncio:** `role="alert"` (interrumpe) **solo** para los errores; `role="status"` para el resto. El nodo con el rol se inserta ya en el DOM y luego se le pone el texto, para que todos los lectores lo anuncien **[sin verificar]** con VoiceOver en iOS (fase 1).
- **Prefijos visibles** que no dependen del color: "✗" para error, "!" para aviso y "✓" para éxito.

#### TituloSeccion
`<div class="seccion"><h2 class="texto--seccion tono--tenue">Tuppers</h2><a class="boton boton--fantasma boton--ajustado" href="…">Ingredientes</a></div>`. Variante `--primera`, sin margen superior.

#### Navegacion (D-27)
```html
<nav class="navegacion" aria-label="Principal">
  <ul>
    <li><a href="/" aria-current="page"><svg aria-hidden="true">…</svg><span>Inventario</span></a></li>
    <li><a href="/recetas"><svg aria-hidden="true">…</svg><span>Recetas</span></a></li>
    <li><a href="/semana">…<span>Semana</span></a></li>
    <li><a href="/ayudante">…<span>Ayudante</span></a></li>
  </ul>
</nav>
<!-- Fase 12 (D-54): <li><a href="/lista">…<span>Lista</span></a></li> va detrás de Inventario. -->
```
- **Pestaña activa:** `aria-current="page"` + color `primario` + **texto en negrita y una barrita encima** (abajo) o a la izquierda (lateral). No depende solo del color.
- **Desde D-62:** seis pestañas (Inicio, Inventario, Lista, Recetas, Semana y Ayudante); ver §5.1. Lo de abajo sobre "como mucho 5" vale para la barra con nombres; con la activa sin nombre por debajo de 390 px, caben seis de 53 px.
- Cada pestaña mide ≥ 44 × 44 px. Iconos SVG de 24 px con `stroke="currentColor"` (D-30). Como mucho **5 pestañas**: en un iPhone de 375 px caben 75 px por pestaña; con 6 quedarían 62 px y "Ayudante" no cabría (por eso Ajustes pasa a la cabecera como Perfil, D-52). El texto va en `--texto-pequeno` y en una sola línea. Icono de Ayudante: un bocadillo de conversación.
- **Se muestra en las pantallas de pestaña.** En las páginas secundarias del móvil se oculta (más sitio para el formulario y el pie, como los modales de Expo); en escritorio la barra lateral se ve siempre.

#### Cabecera
`<header class="cabecera"><a class="boton-icono cabecera__atras" href="/" aria-label="Atrás"><svg class="icono" aria-hidden="true">…</svg></a><h1>Nuevo producto</h1></header>`
- Variantes: de pestaña (título + acción opcional, como el icono de "Nueva conversación" en el Ayudante) y secundaria (flecha Atrás + título). **Botones de la cabecera, solo con icono (D-55):** `.boton-icono` de 44 × 44 px con un SVG de 24 (`componentes/iconos.js`: `atras`, `nuevaConversacion`, `editar`), el nombre en `aria-label` (lo lee VoiceOver) y en `title` (al pasar el ratón). "Ticket" ya no está en la cabecera de Inventario: es "Escanear ticket" dentro de Nuevo producto (2026-11-18).
- Comportamiento de "Atrás" en §5.3.
- **Botón de Perfil (D-52), en todas las cabeceras de pestaña**, el último por la derecha: `<a class="cabecera__perfil" href="/perfil" aria-label="Perfil"><svg class="avatar avatar--vivo" aria-hidden="true">…</svg><svg class="icono cabecera__flecha" aria-hidden="true">…</svg></a>`. **Desde el 2026-11-18, una píldora** (fondo `--color-superficie-2`, borde `--color-borde`) con el avatar **vivo** de 32 px (parpadea, como en Perfil y en los miembros de Hogar) y una flecha "›": así se ve que es un botón que lleva a tu perfil. 44 px de alto; foco visible como el resto (§2.4). En Perfil y sus apartados no sale (ya estás dentro) y la flecha Atrás vuelve a la pestaña de la que venías. En escritorio, igual: arriba a la derecha de la columna.

#### Avatar (D-52, D-76)
Lo dibuja **blobatar** 2.7.0 (`web/js/componentes/avatar.js`) desde la semilla de la persona: un "blob" de color con dos ojos. Desde D-76 sin el círculo de blobatar: el círculo es el de `.avatar` (`border-box`, la línea y la sombra dura), con el fondo **mostaza clara** o, si el blob es de su familia de tono (amarillos, oliva, naranjas, marrones, coral: un 39 %), **cielo** (`avatar--cielo`, `compartido/fondoAvatar.js`). En oscuro, todos sobre el azul (`--color-avatar-2`), y los muy oscuros (`avatar--oscuro`, un 6 %) sobre arena. A 24 y 32 px (`avatar--pequeno`), la línea de 1,5 px y sin sombra. El hueco de la cabecera y la "?" de Bienvenida, a juego. Diez siluetas y colores en OKLCh; los ojos contrastan al menos 4,5:1 con el cuerpo.
- **Quieto** — `crearAvatar({ semilla, tamano })` → `<img class="avatar" src="data:image/svg+xml,…" alt="">`. Es lo que recomienda blobatar para avatares pequeños, y la CSP ya admite imágenes `data:`. Desde el 2026-11-18 no se usa: el autor quiere que parpadee en todas partes.
- **Vivo** — `crearAvatarVivo({ semilla, tamano })` → `<svg class="avatar avatar--vivo">` con `motion.css` (`<link>` a `/vendor/blobatar/motion.css`): respira, parpadea y echa alguna mirada, con tiempos propios de cada semilla. En la cabecera (32 px), arriba en Perfil (96 px) y junto a cada persona del hogar (24 px). Con "Reducir movimiento", `motion.css` lo deja quieto.
- **Expresiones (D-56, fase 11)** — `ponerExpresion(avatar, pose)` con las poses de `/vendor/blobatar/expression.js`: pone sus variables con `style.setProperty` y la clase `mo-expr`, y blobatar pasa de una a otra con una transición. Una expresión es un estado que se mantiene: para volver a la normal se pone `idle`.
  - `thinking` (los ojos a dos alturas, columpiándose): el de la cabecera mientras el Ayudante responde; en Ticket, un avatar de 64 px en lugar del círculo que gira mientras Claude lo lee.
  - `happy` 1,2 s: cuando una escritura sale bien (guardar, gastar, "La he cocinado", guardar el ticket o una tarjeta del Ayudante).
  - `sad` 1,5 s: cuando una escritura falla, salvo un error de validación de un campo (ya se ve en el campo).
  - `api.js` avisa de cada escritura con un evento (`vigia:escritura`, con `ok`; un error con `campos` o un 401 no cuentan) y `web/js/reacciones.js` lo escucha: el router le pasa cada avatar de cabecera nuevo con `usarAvatarCabecera()`, y el Ayudante llama a `pensar(true)` y `pensar(false)`. Si en ese momento no hay cabecera con avatar (una pantalla secundaria), reacciona el de la pantalla de pestaña a la que se vuelve, si llega en menos de 1 s.
- **Nacimiento (D-56)** — `nacerAvatar(avatar, semilla, { vueltas })`: muestra `vueltas` avatares al azar (semillas hechas con `crypto.getRandomValues`, que no se guardan) cada vez más despacio, de 90 a 260 ms, cada uno con un "pop" de escala (0,85 → 1), y termina en el de `semilla` con `happy` 1,2 s. Con "Reducir movimiento", pone directamente el tuyo. blobatar no transforma un avatar en otro (la forma es un trazo distinto), por eso es una ruleta.
- **Mira hacia donde tocas** — `mirarAlToque(avatar, zona)`: al tocar (o hacer clic) en la pantalla, el grupo de los ojos (`.mo-eyes`) se desplaza 3,5 unidades hacia ese punto con una transición de CSS y vuelve a los 1,4 s; mientras, se paran sus miradas de reposo. Devuelve una función para dejar de escuchar al salir de la pantalla. El seguimiento de blobatar (`gaze`) no sirve: solo se activa con ratón (`pointer: fine`).
- **Sin `innerHTML`** (SEC-07): el SVG vivo se lee con `DOMParser` (con los `style="…"` renombrados para que la CSP no se queje) y cada nodo se crea de nuevo; los estilos van por `style.setProperty`, que la CSP sí permite.
- **Es decorativo** (`alt=""` / `aria-hidden`): siempre va junto al nombre de la persona o dentro de un botón con su `aria-label`. No transmite información.

#### Confirmar (`<dialog>`, D-28)
```html
<dialog class="dialogo" aria-labelledby="d-titulo" aria-describedby="d-texto">
  <form method="dialog">
    <h2 id="d-titulo">Borrar producto</h2>
    <p id="d-texto">¿Seguro que quieres borrar «Leche»?</p>
    <div class="dialogo__acciones">
      <button value="cancelar" class="boton boton--secundario" autofocus>Cancelar</button>
      <button value="confirmar" class="boton boton--peligro">Borrar</button>
    </div>
  </form>
</dialog>
```
- `confirmar({ titulo, texto, textoConfirmar, peligroso })` devuelve una **promesa** con `true`/`false`, el equivalente a `Alert.alert(..., [Cancelar, Borrar])`.
- `showModal()` hace que el navegador ponga el foco dentro, inutilice el fondo y cierre con `Esc` ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog)). **El foco empieza en "Cancelar"**, la opción segura. Al cerrar, el foco vuelve al botón que lo abrió.
- `::backdrop` con el fondo semitransparente.

#### FranjaConexion
`<div class="franja-conexion" role="status">Sin conexión · datos de las 18:42</div>`. Fondo `fondo-aviso`, texto `aviso`. Aparece bajo la cabecera y no tapa el contenido. Desaparece con el evento `online`.

### 3.3 Componentes de funcionalidad (`web/js/componentes/`)

| Componente | Responsabilidad | Recibe → devuelve |
|---|---|---|
| `FormularioProducto` | Alta y edición; validación por campo; regla "¿Dónde lo guardas?" (`ubicacionesPosibles()` en cada pulsación del nombre) | `{ inicial?, ubicacionSugerida?, textoBoton, alGuardar(datos) => Promise }` → `<form>` |
| `LineaTicket` | Una línea del ticket: corregir, eliminar o confirmar; vista compacta "✓ Leche · 6 l · Despensa — Toca para editar" | `{ linea, alCambiar, alEliminar }` → `<article>`; exporta `problemaLinea()` |
| `VistaReceta` | Ingredientes con "✓ Tienes 500 g" / "Solo tienes…" / "Tienes «X» en otra unidad: revísalo." / "Tienes el tupper «…»" / "✗ Te falta" (de `estadoIngrediente()`), resumen "Tienes todo" / "Te faltan 2 ingredientes" (cuenta `falta` y `poco`) y pasos numerados (`<ol>`) | `{ receta, productos, tuppers }` → `<section>`; exporta `describirEstado()` |
| `FormularioReceta` | Alta y edición de una receta (P-20, D-49): nombre, raciones opcionales, filas de ingredientes (autocompletado de Producto y `<select>` de unidad) con "Añadir" y "Quitar", y pasos en un `<textarea>`; validación por campo con `validarReceta()` | `{ inicial?, textoBoton, alGuardar(datos) => Promise, buscarHistorial? }` → `{ formulario, boton }` (como `FormularioProducto`) |
| `FilaCocinar` | Un ingrediente en "La he cocinado": "¿De cuál lo has usado?", la cantidad a descontar, "Quedarán…", "No descontar" | `{ fila, alCambiar }` → `<article>` |
| `Hueco` | Un hueco del cuadrante (Comida/Cena) que se puede pulsar: el plato y su grupo en tono tenue, "Fuera de casa" o "+ Añadir" | `{ fecha, tipo, hueco \| null }` → `<a href="/plan/:fecha/:tipo">` |
| `MensajeChat` | Un mensaje del chat (D-51): el tuyo a la derecha con fondo `superficie-2`; el del ayudante a la izquierda, sin burbuja, a todo el ancho. Texto con `textContent` y `white-space: pre-wrap`. Mientras llega, `aria-busy="true"` y una línea tenue con lo que hace ("Mirando tu inventario…") | `{ rol, texto, tarjetas }` → `<article>`; `agregarTexto(trozo)` y `ponerEstado(texto)` para el streaming |
| `TarjetaReceta` | La receta que propone el ayudante: nombre, "Para 2 personas · Te falta 1 ingrediente" (con `VistaReceta` y el inventario recién pedido), `‹Ver ingredientes y pasos›` (un `<details>`), `[Guardar receta]` y `‹Descartar›`. Guardada: "✓ Guardada en Recetas" + `‹Ver receta›`; descartada: "Descartada", en tono tenue | `{ tarjeta, productos, tuppers, alGuardar, alDescartar }` → `<article>` |
| `TarjetaHuecos` | Los huecos que propone: una casilla por hueco ("Lun 23 · Cena: Lentejas con chorizo · Legumbres"), marcadas de inicio; "Sustituye a «Pizza»" en tono aviso si el hueco ya tiene algo; un hueco que ahora es "fuera de casa" sale sin casilla ("Ya no se puede: fuera de casa"). `[Añadir 2 al cuadrante]` (cuenta las marcadas; deshabilitado con 0) y `‹Descartar›`. Guardada: "✓ Añadidos 2 huecos" + `‹Ver la semana›` | `{ tarjeta, alGuardar(elegidos), alDescartar }` → `<article>` |
| `EquilibrioSemana` | Cuántas veces sale cada grupo frente a AESAN 2022 (`equilibrioSemana()`, D-50): "Legumbres · 2 de 4 o más" con su tono y su texto, nunca solo el color; los grupos sin objetivo, en una línea; y "Orientativo, no sustituye el consejo de un profesional." con la fuente | `{ huecos }` → `<section>` |
| `AvisoAnalitica` | La ventana del consentimiento de Google Analytics (P-38, D-82): "Rechazar" y "Aceptar" igual de visibles | `{}` → `Promise<'aceptada' \| 'rechazada' \| null>` (`null` si se cierra sin decidir) |

Igual que en Expo: **no llaman a la API**. Reciben datos y avisan con *callbacks*; quien llama a `api.js` es la pantalla.

---

## 4. Inventario de pantallas

### 4.1 Plantillas de escritorio (≥ 48em)

Todas las pantallas usan **una de estas tres plantillas** en escritorio. El contenido es el mismo que en el móvil, en una columna de 640 px como máximo (`ANCHO_MAXIMO`), porque una columna más ancha haría las filas difíciles de leer. Cada pantalla de §4.2 indica la suya.

```
E-1 · PESTAÑA                                   E-2 · SECUNDARIA CON PIE
┌──────┬───────────────────────────────────┐    ┌──────┬───────────────────────────────────┐
│ [▢]  │      Inventario          (avatar) │    │ [▢]  │  ‹         Nuevo producto         │
│Invent│ ┌───────────────────────────────┐ │    │Invent│ ┌───────────────────────────────┐ │
│      │ │                               │ │    │      │ │ (formulario)                  │ │
│ [⑂]  │ │ contenido, máx. 640 px        │ │    │ [⑂]  │ │                               │ │
│Receta│ │ centrado                      │ │    │Receta│ │                               │ │
│      │ │                               │ │    │      │ │                               │ │
│ [▦]  │ │                               │ │    │ [▦]  │ ├───────────────────────────────┤ │
│Semana│ │                               │ │    │Semana│ │ [   Acción principal (pie)  ] │ │
│ [⚙]  │ └───────────────────────────────┘ │    │ [⚙]  │ └───────────────────────────────┘ │
│Ajust.│                                   │    │Ajust.│                                   │
└──────┴───────────────────────────────────┘    └──────┴───────────────────────────────────┘

E-3 · SIN SESIÓN (entrar, registro, privacidad): sin barra lateral; tarjeta centrada de 440 px.
```

En E-2 el pie no ocupa toda la pantalla: va pegado abajo **dentro de la columna de 640 px**.

### 4.2 Pantallas (móvil)

Leyenda: `[ Botón ]` primario · `[ Botón ]°` secundario · `‹texto›` fantasma o enlace · `( Chip )` / `(●Chip)` elegido / `(*Chip)` recomendado.

#### P-01 · Entrar — `/entrar` · Escritorio E-3
```
┌──────────────────────────────┐
│        [icono] Stockpot       │
│  Controla lo que tienes,      │
│  no desperdicies.             │
│                               │
│  Email                        │
│  [__________________________] │
│  Contraseña                   │
│  [__________________________] │
│  ‹¿Has olvidado la contraseña?›  enlace (D-53)
│                               │
│  [         Entrar          ]  │
│                               │
│  ¿No tienes cuenta? ‹Créala›  │
│  ‹Privacidad›                 │
└──────────────────────────────┘
```

- **D-79 (2026-12-07):** el formulario va en una **tarjeta retro** (`.acceso__tarjeta`: `--color-superficie`, borde de 3 px `--color-linea`, `--sombra-dura`, radio `--radio-m`) sobre la trama, con el título "¡Hola otra vez!" (h2) y el lema dentro; el icono de encima del lema se quita. El **gorro asoma por detrás** de la tarjeta, por la esquina de arriba a la izquierda, con las manos apoyadas en el borde (`gorro-asoma.webp`, `alt=""`, sin animar). "¿No tienes cuenta?" y "Privacidad" quedan fuera, debajo. A 320 px el gorro se achica para no tapar el título.

#### P-02 · Crear cuenta — `/registro` · E-3
```
┌──────────────────────────────┐
│  ‹           Crear cuenta     │
│  Tu nombre                    │
│  [__________________________] │
│  Email                        │
│  [__________________________] │
│  Contraseña                   │
│  [__________________________] │
│  Mínimo 10 caracteres.        │
│                               │
│  Al crearla aceptas la        │
│  ‹política de privacidad›.    │
│  [      Crear cuenta       ]  │
└──────────────────────────────┘
```

- **D-79:** la misma tarjeta y el mismo gorro que Entrar, con el título "¡Hola! Crea tu cuenta". Recuperar (P-27) y Contraseña nueva (P-28) usan la tarjeta sin el gorro.
- **D-84:** la frase "Al crearla aceptas la ‹política de privacidad›" se cambia por una **casilla obligatoria** antes de "Crear cuenta": "Acepto las ‹condiciones› y la ‹privacidad›, y tengo 14 años o más" (los dos enlaces abren P-39 y P-18). Sin marcar, el error sale debajo de la casilla como los de los campos: "Marca la casilla para crear la cuenta." Maqueta y textos de P-18 y P-39 aprobados por el autor el 2026-12-18.
- **D-85:** crear la cuenta ya no entra: la misma tarjeta pasa a "Mira tu correo", con el email al que ha ido el enlace, "Reenviar el enlace" y "Entrar" (y "¿Te has equivocado de email? Crea la cuenta otra vez"). Entrar sin confirmar: aviso amarillo con "Reenviar el enlace". P-29 con el enlace del alta: "✓ Email confirmado. Ya puedes entrar." y `[Entrar]`. El tope global: aviso amarillo donde sale el de la cuota. Arreglo de paso: `.acceso a:not(.boton)` (los botones-enlace de las pantallas de acceso salían sin texto). Maqueta aprobada por el autor el 2026-12-18.

#### P-03 · Bienvenida (primer uso) — `/bienvenida` · E-2 · ver flujo §7.6
Desde D-56 (fase 11), **4 pasos**; el primero es "Este eres tú":
```
┌──────────────────────────────┐
│  Bienvenida, Álvaro           │
│  Paso 1 de 4                  │
│ ┌──────────────────────────┐ │
│ │ Este eres tú             │ │
│ │                          │ │
│ │          (●●)            │ │  ← avatar vivo de 120 px: nace
│ │                          │ │
│ │ Así te verán en tu casa. │ │
│ │ Si no te convence:       │ │
│ │      ‹Otro avatar›       │ │
│ └──────────────────────────┘ │
│                               │
│  ‹Saltar›     [ Siguiente  ]  │
└──────────────────────────────┘
```
- Al llegar, **tu avatar está escondido**: un círculo con una "?" (`.bienvenida__misterio`), "¿Quién serás en tu casa?" y `[Descubrir mi avatar]`. Al pulsarlo, **nace en la ruleta flotante**, la misma que "Otro avatar" (`barajarFlotante`, con "Este es tu avatar" al pararse, unos 4 s); al irse, tu avatar aparece en la tarjeta y el botón pasa a ser `‹Otro avatar›`. Solo la primera vez: si vuelves del paso 2, ya está tu avatar. Cambiado el 2026-11-18 dos veces: la ruleta dentro de la tarjeta (~1 s) no se veía, y una flotante que empezara sola giraba debajo del "¿Guardar contraseña?" de iOS.
- `‹Otro avatar›` → `POST /api/yo/avatar` → **la ruleta flotante** (`componentes/ruleta.js`, `barajarFlotante`): un `<dialog>` modal centrado con el avatar de 160 px, 12 vueltas de 70 a 380 ms (unos 2 s), "Este es tu avatar nuevo" 1,4 s y se va sola; después el nuevo aparece en la tarjeta. Lo mismo en Perfil › Datos personales (2026-11-18: dentro de la tarjeta apenas se notaba). Mientras, el botón dice "Barajando…" y no se puede pulsar otra vez. Si falla, se queda el que había, con "No se ha podido cambiar el avatar." (y el avatar, triste).
- El texto del avatar no lo lee el lector (es decorativo); al terminar, un `role="status"` dice "Este es tu avatar".

```
┌──────────────────────────────┐
│  Bienvenida, Álvaro           │
│  Paso 2 de 4                  │
│ ┌──────────────────────────┐ │
│ │ Tu casa                  │ │
│ │ «Casa de Álvaro»  ‹Cambiar›│
│ │ ¿Vives con alguien?      │ │
│ │ ‹Tengo un código›        │ │
│ │ ‹Invitar más tarde›      │ │
│ └──────────────────────────┘ │
│                               │
│  ‹Saltar›     [ Siguiente  ]  │
└──────────────────────────────┘
```
Paso 3, "Instala la app" (instrucciones de iOS o un botón en Chrome); paso 4, "Activa los avisos". Cada paso se puede saltar.

#### P-04 · Inventario — `/` (desde la fase 15, `/inventario`, D-62) · E-1
```
┌──────────────────────────────┐
│  Inventario         (avatar)  │
│ (●Todo · 7) (Usar pronto · 3) ⏷ │  ← vista e icono de filtrar
│ (Nevera ✗) (Congelador ✗)     │  ← lo filtrado (solo en Todo)
│──────────────────────────────│
│  TUPPERS                      │
│  Cocido                Tupper │
│  Nevera                       │
│  Caduca mañana                │
│──────────────────────────────│
│  PRODUCTOS                    │  (lo último que entró, arriba)
│  Pimientos verdes      1 ud.  │
│  Nevera                       │
│  Pechuga de pollo      2 ud.  │
│  Congelador                   │
│  Caducado (21/10)  (rojo)     │
│──────────────────────────────│
│ [ + Tupper ]° [ + Producto ]  │  ← pie
└──────────────────────────────┘
```
- **Dos vistas** (D-61, cambiado por el autor el 2026-11-26): chips **"Todo · N"** (`/inventario`, desde la fase 15; antes `/`) y **"Usar pronto · N"** (`?filtro=pronto`). Se recuerdan en la URL, así que "Atrás" vuelve a la misma. Cambiar de vista o de filtro no vuelve a pedir el inventario: solo repinta la lista, y el foco se queda donde estaba.
- **"Todo · N"**: lo último que ha entrado, arriba; los tuppers en su sección, arriba, y los productos debajo (sin tuppers, sin títulos de sección). N cuenta lo que se ve con el filtro.
- **Icono de filtrar** (`MenuFiltro`, solo en "Todo"): un `.boton-icono` con `aria-expanded` que abre, bajo él, un menú con casillas **Nevera, Despensa y Congelador**; se pueden marcar varias y se aplica al momento (`?ubicacion=nevera&ubicacion=congelador`). Se cierra con Escape (el foco vuelve al icono), al tocar fuera o al sacar el foco. Con algo filtrado, el icono se rellena de tinte y el lector oye "Filtrar por ubicación, 2 elegidas".
- **Lo filtrado**, bajo los chips: un botón por ubicación ("Nevera ✗", tinte con borde marino, `aria-label` "Quitar el filtro Nevera"); al quitarlo, el foco va al icono.
- Cada fila dice su **ubicación en gris** bajo el nombre (`lugar` en `crearFila()`), salvo cuando el filtro deja una sola; entonces "+ Producto" y "+ Tupper" llegan con ella elegida (si no, el formulario la pregunta).
- **"Usar pronto · N"**: productos y tuppers de **toda la casa** (el filtro no cuenta) caducados o que caducan en 3 días o menos, lo más urgente primero, en una sola lista; los tuppers con su detalle "Tupper". Vacío: "Nada caduca pronto" / "Lo que caduque en 3 días o menos saldrá aquí."
- **Al volver** tras guardar, mover o borrar un producto o un tupper (`urlVuelta()` en `web/js/vistaInventario.js`): a la misma vista y filtro; si el filtro ya no deja ver el producto (lo has movido), se le añade su ubicación. Se recuerda en memoria: tras recargar la app, a "Todo".
- ~~Tarjeta "Cocina con lo que tengo"~~ (D-61): desde la fase 15 (D-62) ya no está aquí; es el **botón grande de Inicio** (P-32), que abre el Ayudante con la misma pregunta escrita, sin enviarla.
- **Fase 18 (D-65):**
  - Cada fila lleva a la izquierda el **dibujo** de su categoría (o el del tupper) en un círculo de 44 px (`aria-hidden`: la fila ya dice qué es). Igual en las filas de Inicio (P-32).
  - El **menú del filtro** tiene dos grupos de casillas: "Ubicación" (solo en "Todo") y "Categoría" (en "Todo" y en "Usar pronto"). Lo elegido sale debajo de los chips como hasta ahora ("Nevera ✗ Carne ✗") y el lector del icono oye cuántas hay en total. `?categoria=carne&categoria=pescado`; con alguna categoría elegida, los tuppers no salen (no tienen).
  - Vacío con filtro de categoría: "No hay nada de Carne" (o "de estas categorías").
- **Buscador (D-79, 2026-12-07):** una **lupa** (`.boton-icono`, 44 px, `aria-label` "Buscar", `aria-expanded`, `aria-controls`) a la derecha de los chips "Todo · Usar pronto", junto al filtro. Al pulsarla aparece debajo un campo **"Buscar en el inventario"** (`type="search"`, `enterkeyhint="search"`, con el foco puesto) y un ✕ que lo vacía y lo cierra (Escape también). Filtra al escribir, sin red: por trozos del nombre, sin mayúsculas ni tildes, productos y tuppers, en las dos vistas y sumado a ubicación y categoría. `?buscar=leche` en la URL (`replaceState`), no en lo recordado. El total de la cabecera cuenta lo que se ve y un `aria-live` dice "3 resultados". Vacío: "Nada se llama «xyz»" y el botón **Quitar la búsqueda**.

#### Dibujos de categoría (fase 18, D-65)
Trazo de 1,8 en una cuadrícula de 24 × 24, `fill: none`, `stroke: currentColor`, extremos redondos (como `iconos.js`), dentro de un círculo de 44 px (`--color-superficie-2`, trazo `--color-primario-texto`). Aprobados por el autor el 2026-11-28 en una muestra a 375 px, claro y oscuro.

| Categoría | Dibujo | Trazos (`d`) |
|---|---|---|
| `verduras` | zanahoria | `M16.5 7.5a2.6 2.6 0 0 1 0 3.7L7 20.5 3.5 17l9.3-9.5a2.6 2.6 0 0 1 3.7 0z` · `M16 8l3-3M16.5 5.5l1-2.5M18.5 7.5l2.5-1` · `M9 15l1.5 1.5M11.5 12.5l1.5 1.5` |
| `fruta` | manzana | `M12 7.5c-1.5-1-5-1.5-6.5 1.5S5 16 7 18.5s3.5 2 5 1c1.5 1 3 1.5 5-1s3-7.5 1.5-10.5S13.5 6.5 12 7.5z` · `M12 7.5c0-2 .5-3.5 2-4.5` · `M12.5 5.5c1.5-.6 3-.2 3.6.8` |
| `carne` | filete | `M5 9.5C5 6 8.5 4 12.5 4S20 6 20 10s-3 5-5 6.5-3 3.5-6 3.5-4-2-4-5.5z` · `M9.5 11a2 2 0 1 0 4 0a2 2 0 1 0-4 0` |
| `pescado` | pez | `M3 12c3-4.5 8-6 12-3l4-3v12l-4-3c-4 3-9 1.5-12-3z` · `M8 11.2h.01` |
| `lacteos` | brik de leche | `M8.5 3h7v3l2.5 3.5V21H6V9.5L8.5 6z` · `M6 9.5h12` · `M8.5 6h7` · `M9.5 14h5` |
| `huevos` | huevo | `M12 3c3.5 0 6 5.5 6 9.5a6 6 0 0 1-12 0C6 8.5 8.5 3 12 3z` |
| `legumbres` | tres granos | `M5 9a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0` · `M13.5 8a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0` · `M9 16a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0` |
| `pasta_arroz` | cuenco con palillos | `M4 12h16a8 8 0 0 1-16 0z` · `M6.5 12c1-2.5 3-3.8 5.5-3.8s4.5 1.3 5.5 3.8` · `M14 3.5l6 6M12 4.5l6.5 5.5` |
| `despensa` | tarro | `M8 3.5h8v3H8z` · `M7 6.5h10a1 1 0 0 1 1 1V19a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7.5a1 1 0 0 1 1-1z` · `M6 11h12v5H6` |
| `otros` | bolsa | `M5 8h14l-1 12.5H6z` · `M9 8a3 3 0 0 1 6 0` |
| tupper | (se dibuja en el paso 4, mismo estilo) | — |

#### P-32 · Inicio — `/` · E-1 (fase 15, D-62)
```
┌──────────────────────────────┐
│  Hola, Ana          (avatar)  │  (h1 "Inicio" solo para el lector)
│  Miércoles 26 de noviembre    │
│ ┌ HOY COMES ───────────────┐ │
│ │ Comida · Lentejas   Tienes│ │  → /plan/2026-11-26
│ │ Cena · sin planificar Elegir│ │  → /plan/2026-11-26/cena
│ └──────────────────────────┘ │
│ ┌──────────────────────────┐ │
│ │ [ foto del momento, 2:1 ]│ │  → /temporada (fase 19, D-66)
│ │ Productos de temporada   │ │
│ │ Navidad y Reyes · dic.   │ │
│ └──────────────────────────┘ │
│ ┌ USAR PRONTO ─────────────┐ │
│ │ Pechuga de pollo Caducado│ │  → su ficha
│ │ Espinacas            Hoy │ │
│ │ Leche             Mañana │ │
│ │ Ver las 5             >  │ │  → /inventario?filtro=pronto
│ └──────────────────────────┘ │
│ ┌ INVENTARIO ───────── [+] ┐ │  + → /producto/nuevo
│ │ [12 Nevera][18 Desp.][6 Cong.]│  → /inventario?ubicacion=…
│ │ Ver todo el inventario > │ │  → /inventario
│ └──────────────────────────┘ │
│ ┌ LISTA DE LA COMPRA ──────┐ │
│ │ 5 cosas por comprar   >  │ │  → /lista
│ └──────────────────────────┘ │
│ [ Cocina con lo que caduca · 3 ]│  ← flota sobre la barra, solo si N > 0
│ (Inicio)(▢)(☰)(⌂)(▦)(◌)        │  ← seis pestañas
└──────────────────────────────┘
```
- Los cuatro bloques son `Tarjeta` con su título (`h2`, estilo `titulo-seccion`) y un enlace o varios; cada fila que lleva a otra pantalla es un enlace entero (≥ 44 px de alto).
- **Hoy comes**: la comida y la cena de hoy (`GET /api/plan/:fecha`), con `nombrePlato()` y el resumen de "qué me falta" de P-15 ("Tienes todo" / "Te falta: …", sin contar los básicos, D-61); "Fuera de casa" con su nota; un hueco vacío dice "Sin planificar" con el enlace "Elegir" a P-14.
- **Productos de temporada** (fase 19, D-66): una tarjeta entera que es un enlace a P-33, entre "Hoy comes" y "Usar pronto". Arriba, la **foto del momento** (`<img srcset>` con las de 600 y 1200 px, proporción 2:1, `alt=""` porque el texto ya lo dice, y un fondo `--color-superficie-2` mientras carga o si no hay foto); debajo, el título "Productos de temporada" (`h2`) y el momento en tenue ("Navidad y Reyes · diciembre", "Otoño · noviembre"). El texto va **debajo** de la foto, nunca encima: así no hace falta oscurecerla para que se lea, en claro y en oscuro.
- **Usar pronto**: las 3 primeras de `usarPronto()` (con su etiqueta de caducidad); "Ver las N" solo si hay más de 3. Sin nada: "Nada caduca pronto" en tenue.
- **Inventario**: tres cifras (productos y tuppers de cada ubicación) que son enlaces a `/inventario?ubicacion=…` ("Nevera, 12 cosas"), "Ver todo el inventario" y un `.boton-icono` "+" (`aria-label` "Añadir producto") a Nuevo producto.
- **Lista de la compra**: "N cosas por comprar" (las líneas sin tachar) o "No falta nada" si está vacía.
- **Botón grande** "Cocina con lo que caduca" con el número (principal, ancho, 56 px de alto, en el pie, por encima de la barra y sin taparla; el pie lleva el color de fondo, sin línea arriba): hace lo que hacía la tarjeta del Inventario (D-61), abrir el Ayudante con la pregunta escrita sin enviarla. Sin nada que usar pronto, no sale. La lista deja sitio abajo para que el botón no tape el último bloque.
- Los datos se piden a la vez (inventario, plan de hoy y lista); si uno falla, su bloque dice "No se ha podido cargar" con "Reintentar" y los demás se ven igual.

**Fase 23 (D-70): "Hoy comes" deslizante.** El bloque pasa a ser una tarjeta por día, de hoy a 6 días después:
```
│ ┌ HOY COMES ───────────────┐ │  h2: "Hoy comes", "Mañana comes" o "El viernes comes"
│ │ (‹)  Hoy · miércoles 3 (›)│ │  flechas .boton-icono de 44 px; el día en el centro
│ │ ┌───────────────────────┐ │ │
│ │ │ Comida · Lentejas Tienes│ │  una tarjeta por día en una fila con scroll-snap:
│ │ │ Cena · Sin planificar Elegir│  se desliza con el dedo, de una en una
│ │ └───────────────────────┘ │ │
│ │       ● ○ ○ ○ ○ ○ ○        │ │  puntos, aria-hidden (las flechas ya lo dicen)
│ │ Ver la semana entera   >  │ │  → /semana/:lunes de hoy
│ └──────────────────────────┘ │
```
- **Datos:** `GET /api/plan/dias?desde=hoy` (D-70) en vez de `GET /api/plan/:fecha`; cada día, igual que antes "Hoy comes": `nombrePlato()`, "Tienes todo" / "Te falta: …", "Fuera de casa" con su nota y, sin plato, "Sin planificar" con "Elegir" a `/plan/:fecha/:tipo`. Un plato lleva a `/plan/:fecha` de su día.
- **El día:** "Hoy · miércoles 3", "Mañana · jueves 4" y luego "Viernes 5" (`textoDia()` de `compartido/plan.js`).
- **Flechas:** "Día anterior" y "Día siguiente" (`aria-label`); en Hoy la de antes y en el último día la de después quedan con `aria-disabled` y tenues (no desaparecen, para que la otra no se mueva). Al pasar de día con ellas, la fila se desliza (`scrollTo` con `behavior: 'smooth'`; con "Reducir movimiento", `'auto'`). Un `solo-lector` con `aria-live="polite"` dice el día nuevo ("Viernes 5"), también al deslizar con el dedo.
- **Puntos:** siete, el del día que se ve relleno (`--color-primario`), los demás con borde; 8 px, sin ser botones.
- **Los días que no se ven van con `inert`** (paso 3): el tabulador no salta a una fila escondida (movería la fila a ese día) y el lector solo lee el día que se ve; a los otros se pasa con las flechas (patrón carrusel de WAI-ARIA). Deslizar con el dedo no cambia: siempre se toca el día que se ve. Qué día se ve lo dice un `IntersectionObserver` (la tarjeta con un 60 % o más dentro de la fila).
- **Al volver:** el día se guarda en la entrada de Inicio del historial; con Atrás desde un día, la tarjeta vuelve a ese día sin deslizarse; al abrir la app o tocar la pestaña, Hoy.
- Solo `transform` y `opacity` en lo que anima la app (D-56): el deslizamiento es el scroll nativo.

#### P-05 · Nuevo / editar producto — `/producto/nuevo?ubicacion=` · `/producto/:id` · E-2
```
┌──────────────────────────────┐
│  ‹           Nuevo producto   │
│  ¿Vienes de la compra? Añade  │  tenue
│  todo de una vez:             │
│  [     Escanear ticket     ]  │  secundario → /ticket
│──────────────────────────────│
│  Nombre                       │
│  [Pechuga de pollo_________]  │
│  Cantidad                     │
│  [500____]                    │
│  Unidad                       │
│  ( g )( kg )( ml )( l )(●ud.) │
│  Ubicación                    │
│ ┌──────────────────────────┐ │
│ │ ¿Dónde lo guardas?       │ │
│ │ «Pechuga de pollo» puede │ │
│ │ ir en Nevera o Congelador│ │
│ └──────────────────────────┘ │
│ (*Nevera)( Despensa)(*Congel.)│
│  Caducidad (opcional)         │
│  [ 22/10/2026 ▾ ] ‹Quitar fecha›
│──────────────────────────────│
│ [  Añadir al inventario   ]   │
└──────────────────────────────┘
```
**Fase 22 (D-69): añadir varios de golpe** (solo al dar de alta):
```
│  PARA AÑADIR (2)              │  h2, solo si hay alguno
│ ┌──────────────────────────┐ │
│ │(◯) Leche · 2 l · Nevera ✎ ✕│ │  dibujo, resumen, editar, quitar
│ │(◯) Arroz · 1 kg · Despensa ✎ ✕│
│ └──────────────────────────┘ │
│  … el formulario de siempre … │
│ [      + Añadir otro      ]   │  secundario, debajo de los campos
│──────────────────────────────│
│ [ Añadir 3 al inventario  ]   │  principal (el pie): apilados + el del formulario
```
- **"+ Añadir otro"** valida el formulario como "Añadir" (los errores, en sus campos y con el foco en el primero); si vale, el producto pasa a la lista de arriba con una entrada suave (D-56), el formulario se vacía salvo la **ubicación** y el foco vuelve al nombre. Un aviso de estado para el lector: "Leche apilada. 2 productos para añadir."
- **La lista** ("Para añadir (N)"): una fila por producto con su dibujo de categoría (D-65), "Nombre · cantidad · ubicación" y, si tiene, su caducidad en tenue; ✎ (`aria-label` "Editar «Leche»") lo saca de la lista y lo carga en el formulario (si el formulario tenía algo, primero un `confirmar()`: "Tienes otro producto a medias", "Lo que hay escrito en el formulario se descartará. Para no perderlo, apílalo antes con «+ Añadir otro».", con "Cancelar" y "Descartar y editar"; se quedó así en el paso 2 porque un "Apilar" que no valida dejaría al usuario sin saber qué pasó); ✕ (`aria-label` "Quitar «Leche»") lo quita sin preguntar.
- **El botón del pie** dice "Añadir al inventario" sin nada apilado y **"Añadir N al inventario"** con algo: N son los apilados más el del formulario si tiene algo escrito (nombre, cantidad o caducidad; entonces tiene que valer, y si no, no se guarda nada y el error sale en su campo). Si todos van a la misma ubicación vuelve a ella; si no, a "Todo". Guarda con `POST /api/productos/lote` y una `clave` por visita, y vuelve al Inventario con el tick "N productos" (D-58).
- **Al salir** con algo apilado, `confirmar()`: "Tienes 3 productos sin añadir. ¿Salir sin guardarlos?" ("Salir" y "Cancelar"); al recargar o cerrar, el aviso del navegador.

**Fase 18 (D-65):** bajo "Ubicación", **"Categoría"**: los 10 chips (`crearSelector`, en dos o tres filas), siempre con una elegida. Al escribir el nombre se elige sola (el historial del hogar y si no `categoriaPorNombre()`) mientras no hayas tocado ninguna; si la tocas, ya no cambia. Al editar, la que tiene el producto.

"Escanear ticket" solo sale al **dar de alta** (2026-11-18: antes era el botón "Ticket" de la cabecera de Inventario; aquí está donde se piensa en añadir productos). Al **editar**, se añaden la sección "MOVER" con `[A Despensa]° [A Congelador]°`, `[Borrar producto]` (peligro, con confirmación) y el botón "Guardar cambios".

#### P-06 · Nuevo tupper — `/tupper/nuevo?ubicacion=` · E-2
```
┌──────────────────────────────┐
│  ‹             Nuevo tupper   │
│  ¿Qué hay en el tupper?       │
│  [Cocido___________________]  │
│  Ubicación                    │
│  (●Nevera)( Despensa)( Cong.) │
│  Días máximos que aguanta     │
│  [3__]                        │
│ ┌──────────────────────────┐ │
│ │ Fecha límite: 22/10/2026 │ │
│ │ Te avisaremos el         │ │
│ │ 21/10/2026 a las 10:00.  │ │
│ └──────────────────────────┘ │
│ ┌──────────────────────────┐ │  ← solo si ningún dispositivo
│ │ ! Este dispositivo no    │ │    del hogar tiene avisos
│ │ tiene los avisos activos.│ │
│ │ ‹Activar avisos›         │ │
│ └──────────────────────────┘ │
│──────────────────────────────│
│ [      Guardar tupper      ]  │
└──────────────────────────────┘
```

#### P-07 · Tupper — `/tupper/:id` · E-2 (**la abre el aviso**)
```
┌──────────────────────────────┐
│  ‹ Inventario                 │
│  Cocido                       │  (h1)
│  Guardado en Nevera           │
│  Fecha límite: 22/10/2026     │
│                               │
│  Caduca mañana   (naranja)    │
│──────────────────────────────│
│ [  Marcar como consumido  ]   │
└──────────────────────────────┘
```
Ya consumido: "✓ Consumido" en verde y sin pie.

#### P-08 · Escanear ticket — `/ticket` · E-2
```
ELEGIR                              REVISAR
┌──────────────────────────────┐   ┌──────────────────────────────┐
│  ‹           Escanear ticket  │   │  ‹           Revisar ticket   │
│  Haz una foto al ticket o     │   │  Revisa cada producto: corrí- │
│  sube el ticket digital (PDF  │   │  gelo, elimínalo o confírmalo.│
│  o imagen). Claude leerá los  │   │  No se guarda nada hasta que  │
│  productos y podrás revisarlos│   │  pulses «Guardar».            │
│  antes de guardarlos.         │   │ ┌──────────────────────────┐ │
│  Te quedan 9 de 10 consultas  │   │ │ Producto [Pechuga pollo] │ │
│  de IA hoy.                   │   │ │ Cantidad [0,5]           │ │
│                               │   │ │ ( g )(●kg)( ml )( l )(ud)│ │
│                               │   │ │ ¿Dónde lo guardas? Puede │ │
│                               │   │ │ ir en Nevera o Congelador│ │
│                               │   │ │ (*Nev.)( Desp.)(*Cong.)  │ │
│                               │   │ │ ! Elige dónde lo guardas.│ │
│                               │   │ │ ‹Eliminar›  [✓ Confirmar]│ │
│                               │   │ └──────────────────────────┘ │
│                               │   │ ┌──────────────────────────┐ │
│                               │   │ │✓ Leche · 6 l · Despensa  │ │
│                               │   │ │  Toca para editar        │ │
│                               │   │ └──────────────────────────┘ │
│───────────────────────────────│   │──────────────────────────────│
│  [   Elegir el ticket    ]    │   │ [ Faltan 1 por confirmar ]   │
└──────────────────────────────┘   └──────────────────────────────┘
```
La primera vez, antes de "Elegir", se abre la **ventana del aviso de privacidad** (SEC-04, §7.1, D-57); si dices "Ahora no", el pie dice `[Ver el aviso]`. Un **solo botón** con un `<input type="file">` sin `capture` (R-08): el menú del sistema ofrece cámara, fotos y archivo.
- **Fase 18 (D-65):** cada línea del ticket lleva su **categoría** propuesta por el nombre (`categoriaPorNombre()`; sin el historial de la casa, que pediría una consulta por línea) en un `<select>` nativo junto a la ubicación, para cambiarla al revisar. El prompt no cambia.
- **D-79 (2026-12-07):** al editar una línea, tras la categoría, **"Caducidad (opcional)"** (`type="date"` con `appearance: none` y `min-width: 0`, como en P-05) y tres atajos, **+3 días · +1 semana · +1 mes**, que ponen la fecha contando desde hoy (botones `boton--secundario boton--ajustado` en un `role="group"` "Caduca dentro de": así cada botón se anuncia por lo que dice, WCAG 2.5.3). La fila confirmada dice "✓ Leche · 6 l · Despensa · caduca el 12/12/2026". La IA del ticket no la propone.

#### P-09 · Recetas — `/recetas` · E-1 (sin IA, D-48; filtros y datos, D-63)
```
┌──────────────────────────────┐
│  Recetas            (avatar)  │
│ (●Todas · 12)(Favoritas · 3)( ⇅│  ← fila que se desliza; ⇅ fijo
│──────────────────────────────│
│ ┌──────────────────────────┐ │
│ │ ★ Tortilla de patatas    │ │
│ │ 40 min · Fácil · 4 rac.  │ │
│ │ (● Tienes todo)          │ │
│ ├──────────────────────────┤ │
│ │ Lentejas con chorizo     │ │
│ │ 1 h 30 min · Media       │ │
│ │ (◷ Falta: cebolla y ajo) │ │
│ └──────────────────────────┘ │
│──────────────────────────────│
│ [        + Receta         ]   │
└──────────────────────────────┘
```
- **Chips** (`crearSelector`, un solo grupo): "Todas · N", "Favoritas · N", "Puedo hacerla ya · N" y "Del Ayudante · N" (`?filtro=favoritas|puedo|ayudante`; Todas, sin nada). Van en **una fila que se desliza de lado** (`overflow-x: auto`, sin barra visible, con `scroll-snap`); el chip elegido se trae a la vista (`scrollIntoView({ inline: 'nearest' })`). El número va como en Inventario (el "·" con `aria-hidden`).
- **Icono de ordenar**, fijo a la derecha de la fila (no se desliza): el mismo patrón que `MenuFiltro` (D-61), pero con **opciones de radio**: Recientes (por defecto: las más nuevas primero), Más rápidas (por `minutos`; sin tiempo, al final) y A-Z (`localeCompare('es')`). `?orden=rapidas|az`. Con un orden que no es el de por defecto, el icono se rellena de tinte.
- **Cada receta** (`crearFila`): el nombre (con una estrella delante si es favorita; el lector oye "Favorita"), en gris "40 min · Fácil · 4 raciones" (solo lo que tenga; `textoMinutos()`: "45 min", "1 h", "1 h 30 min") y la etiqueta: "Tienes todo" (tono `tenue`, la verde) o "Falta: cebolla y ajo" (`aviso`; si faltan más de 2, "Faltan 4 ingredientes"), con `ingredientesQueFaltan()` y el inventario de `cargarInventarioCompleto()`. Si el inventario no carga, la lista sale sin etiquetas y "Puedo hacerla ya" sin número.
- **Vacía:** con "Todas", `EstadoVacio` "Aún no tienes recetas" / "Escribe las que cocinas a menudo y Stockpot te dirá qué te falta antes de ponerte." + `[+ Receta]`. Con un filtro: "Ninguna favorita todavía" / "Marca la estrella de una receta para tenerla aquí."; "No hay ninguna que puedas hacer ya" / "Te falta algo en todas. Mira la lista de la compra."; "Aún no has guardado ninguna del Ayudante" / "Pídele ideas y guarda las que te gusten."
- `[+ Receta]` en el pie → `/receta/nueva` (P-20).

#### P-10 · Sugerencia — sustituida por las tarjetas del Ayudante (D-48, D-51)
Las recetas que propone la IA son tarjetas de P-21 (`TarjetaReceta`). Esta pantalla no se hace.

#### P-11 · Receta — `/receta/:id` · E-2
```
┌──────────────────────────────┐
│  ‹                         ✎  │
│  Tortilla de patatas          │  (h1)
│  Para 4 personas · Te faltan  │
│  2 ingredientes  (naranja)    │
│  INGREDIENTES                 │
│  Patatas · 1 kg               │
│  ✓ Tienes 1,5 kg   (verde)    │
│  Huevos · 6 ud.               │
│  Solo tienes 4 ud. (naranja)  │
│  Cebolla · 1 ud.              │
│  ✗ Te falta        (rojo)     │
│  Aceite · 100 ml              │
│  Tienes «Aceite» en otra      │
│  unidad: revísalo. (tenue)    │
│  PASOS                        │
│  1. Pela y corta las patatas. │
│  2. …                         │
│  ‹Borrar receta›              │
│──────────────────────────────│
│ [     La he cocinado      ]   │
└──────────────────────────────┘
```
- Estado de cada ingrediente con `estadoIngrediente()` (`compartido/cocina.js`), siempre con **texto además del color** (principio 4):

  | Estado | Texto | Tono |
  |---|---|---|
  | `tienes` | "✓ Tienes 1,5 kg" | `exito` |
  | `poco` | "Solo tienes 200 g" | `aviso` |
  | `otra_unidad` | "Tienes «Aceite» en otra unidad: revísalo." | `tenue` |
  | `tupper` | "Tienes el tupper «Lentejas con chorizo»" | `exito` |
  | `falta` | "✗ Te falta" | `peligro` |

- Resumen bajo el título: "Tienes todo" (`exito`) o "Te faltan N ingredientes" (`aviso`), contando **`falta` y `poco`**. `otra_unidad` no cuenta: sí lo tienes, y "La he cocinado" preguntará cuánto has gastado.
- Se calcula **al abrir**, con los productos y los tuppers del hogar recién pedidos a la API (si alguien de la casa acaba de gastar algo, ya sale).
- El lápiz de la cabecera (`aria-label` "Editar receta") → `/receta/:id/editar` (P-20).
- **Fase 16 (D-63):** a la izquierda del lápiz, la **estrella** (`.boton-icono` con `aria-pressed`, `aria-label` "Favorita"; rellena de tinte si lo es) → `PATCH /api/recetas/:id/favorita`; si falla, vuelve a como estaba y sale el aviso. Bajo el nombre, antes del resumen: "40 min · Fácil" (solo lo que tenga; `partesReceta()`). Las raciones no: ya van en el resumen o en el selector "− N raciones +". Como va en `crearVistaReceta()`, también sale en el Plan del día.
- `‹Borrar receta›` (botón fantasma, al final) con `confirmar()`: "Borrar receta" / "Se borrará «Tortilla de patatas». No se puede deshacer." / `[Borrar]` peligroso → vuelve a Recetas con "✓ «Tortilla de patatas» borrada."
- El pie **solo** tiene `[La he cocinado]` → `/cocinar?receta=:id` (P-12).
- **Fase 14 (D-61):**
  - **Raciones**, solo si la receta las tiene: bajo el resumen, "− 2 raciones +" (botones de icono de 44 × 44 con `aria-label` "Menos raciones" / "Más raciones", de 1 a 20; el número en un `<output aria-live="polite">`). Escala las cantidades, los estados y el resumen; no se guarda.
  - **Caducidad** junto al estado de un ingrediente si lo que se usaría caduca pronto: "✓ Tienes 200 g · Caduca hoy" (con el tono de la caducidad).
  - **Básicos de despensa** que no tienes: fuera de la lista y del resumen, en una línea tenue al final de los ingredientes: "Despensa: aceite de oliva, sal y pimienta".
  - **Pie con dos botones**: `[La he cocinado]°` (secundario) → `/cocinar?receta=:id&raciones=N` y `[Empezar a cocinar]` (principal) → `/receta/:id/cocinando?raciones=N` (P-31). `raciones` solo va si se han cambiado.

#### P-20 · Nueva / editar receta — `/receta/nueva` · `/receta/:id/editar` · E-2 (D-49)
```
┌──────────────────────────────┐
│  ‹            Nueva receta    │
│  Nombre                       │
│  [Ej. Tortilla de patatas___] │
│  Raciones (opcional)          │
│  [Ej. 4__]                    │
│  ⓘ Solo para saber para       │
│    cuántas personas es.       │
│  INGREDIENTES                 │
│ ┌──────────────────────────┐ │
│ │ Ingrediente              │ │
│ │ [Ej. Patatas___________] │ │
│ │ Cantidad     Unidad      │ │
│ │ [Ej. 500]    [ g      ▾] │ │
│ │                ‹Quitar›  │ │
│ └──────────────────────────┘ │
│ [+ Añadir ingrediente]°       │
│  Pasos                        │
│  [__________________________] │
│  [__________________________] │
│  ⓘ Escribe un paso por línea. │
│──────────────────────────────│
│ [     Guardar receta      ]   │  ("Guardar cambios" al editar)
└──────────────────────────────┘
```
Reglas de formularios (skill reglas-diseno-web): etiqueta siempre visible (la flotante, elegida a sabiendas), placeholder solo de ejemplo, ayuda bajo el campo con `aria-describedby` y "(opcional)" en vez de asteriscos.
- **Nombre:** `CampoTexto`, máximo 80, placeholder "Ej. Tortilla de patatas".
- **Raciones (opcional):** `inputmode="numeric"`, de 1 a 20, ayuda "Solo para saber para cuántas personas es."
- **Tiempo (opcional)** (fase 16, D-63): `inputmode="numeric"`, de 1 a 600 minutos, placeholder "Ej. 40", ayuda "En minutos, de principio a fin."
- **Dificultad (opcional)** (fase 16, D-63): `<select>` nativo con "Sin indicar", Fácil, Media y Difícil (va junto al tiempo, como la unidad junto a la cantidad).
- **Ingredientes:** una `Tarjeta` por fila (empieza con **una fila vacía**):
  - Ingrediente: `CampoTexto` con el **autocompletado de Producto** (historial del hogar + lista fija, D-42): si se escribe igual que en el inventario, "qué me falta" lo encuentra.
  - Cantidad: `inputmode="decimal"` (acepta coma). Unidad: **`<select>` nativo** (g, kg, ml, l, unidades), al lado de la cantidad: con chips cada fila tendría 5 más y la pantalla se haría muy larga; en el iPhone abre la rueda del sistema.
  - `‹Quitar›` solo si hay más de una fila. `[+ Añadir ingrediente]°` añade una fila vacía y lleva el foco a su nombre; con 30 filas se deshabilita con el motivo "Como mucho 30 ingredientes".
- **Pasos:** `<textarea>` que crece con el texto, ayuda "Escribe un paso por línea." Al guardar se parte por líneas y se quitan las vacías (lo que espera `validarReceta()`). Al editar, los pasos se unen con un salto de línea.
- **Errores:** `validarReceta()` (la misma del servidor, D-40) los da por campo, también los de cada fila (`ingredientes.2.cantidad`): se marca ese campo y el foco va al primero que falla.
- **Al guardar** (`POST` o `PUT /api/recetas`): "Guardando…" → reemplaza el formulario en el historial por `/receta/:id` con "✓ Receta guardada." o "✓ Cambios guardados." (así "Atrás" no vuelve al formulario).

#### P-12 · La he cocinado — `/cocinar?receta=:id` · E-2
```
┌──────────────────────────────┐
│  ‹            La he cocinado  │
│  Arroz con pollo              │
│  Revisa lo que se va a des-   │
│  contar de tu inventario.     │
│ ┌──────────────────────────┐ │
│ │ Pechuga de pollo · 300 g │ │ (h2)
│ │ ¿De cuál lo has usado?   │ │
│ │ (●Pechuga · Nevera 500 g)│ │
│ │ ( Pechuga · Cong. 1 kg ) │ │
│ │ Descontar (g) [300_]     │ │
│ │ Quedarán 200 g.          │ │
│ │ ‹No descontar›           │ │
│ └──────────────────────────┘ │
│ ┌────────────────────────── ┐│  borde rojo
│ │ Huevos · 2 ud.           │ │
│ │ La receta pide 2 ud., pero│ │
│ │ tienes «Huevos» en g.    │ │
│ │ ¿Cuánto has gastado?     │ │
│ │ Descontar (g) [____]     │ │
│ │ ✗ Indica cuánto has gastado.│
│ └──────────────────────────┘ │
│──────────────────────────────│
│ [  Revisa 1 ingrediente   ]   │  (deshabilitado con motivo)
└──────────────────────────────┘
```

#### P-31 · Modo cocina — `/receta/:id/cocinando` · E-2 (D-61)
```
┌──────────────────────────────┐
│  ‹  Tortilla de patatas       │  (h1: el nombre de la receta)
│ ▸ Ingredientes (4 raciones)   │  (<details>, cerrado)
│ ┌──────────────────────────┐ │
│ │ Paso 2 de 5              │ │  (tenue)
│ │ Bate los huevos con una  │ │  (texto grande,
│ │ pizca de sal y mézclalos │ │   --texto-titulo)
│ │ con las patatas.         │ │
│ └──────────────────────────┘ │
│  La pantalla no se apagará    │  (tenue, solo si hay
│  mientras cocinas.            │   Wake Lock)
│──────────────────────────────│
│ [ Anterior ]°                 │
│ [ Siguiente ]                 │
└──────────────────────────────┘
```
- Los pasos son las líneas de `instrucciones` (como en P-11). En el primero, "Anterior" no sale; en el último, "Siguiente" pasa a ser `[La he cocinado]` → `/cocinar?receta=:id&raciones=N`.
- La cabecera lleva el nombre de la receta (y "Modo cocina" mientras carga). "Paso 2 de 5" va dentro del recuadro del paso.
- "Ingredientes" (`<details>`, cerrado) con las cantidades ya escaladas por `?raciones` y las raciones en el resumen.
- Al cambiar de paso, el texto nuevo entra con `entrar()` (D-56: `opacity` y 8 px; nada con "Reducir movimiento") y el foco va al recuadro del paso (`tabindex="-1"`), así VoiceOver lee "Paso 2 de 5" y el texto.
- El paso no se guarda en la URL: Atrás (flecha o gesto) vuelve a la receta.
- **Wake Lock**: se pide al tener la receta y al mostrarse la pantalla, y otra vez en `visibilitychange` si vuelve a verse (iOS la suelta al salir de la app); se suelta en `alSalir`, que el router llama cuando otra pantalla ocupa su sitio (nuevo en la Vista, fase 14). Sin la API (iOS anterior a 18.4) o si el navegador no la deja (el panel del navegador de Claude da `NotAllowedError`), no pasa nada y la línea tenue no sale.

#### P-13 · Semana — `/semana` · `/semana/:lunes` · E-1 (D-50)
```
┌──────────────────────────────┐
│  Semana                       │
│  [‹]  Semana del 23 al 29  [›]│  ‹ y › con aria-label
│       de noviembre            │  ("Semana anterior/siguiente")
│  ‹Ir a esta semana›           │  (solo si no es la actual)
│ ┌──────────────────────────┐ │  Aviso info (semana actual o
│ │ Caduca pronto: Pollo     │ │  futura, avisoCaducidad())
│ │ (mañana), Leche (hoy).   │ │
│ └──────────────────────────┘ │
│  LUNES 23            ‹Ver día›│  ‹Ver día› → P-15, si tiene algo
│ ┌──────────────────────────┐ │
│ │ Comida  Lentejas         │ │
│ │         Legumbres        │ │  (grupo en tono tenue)
│ │ Cena    + Añadir         │ │
│ └──────────────────────────┘ │
│  MARTES 24 · HOY             │
│  Carne roja en la comida y en │  aviso del día (tono aviso),
│  la cena: mejor variar.       │  avisosDia()
│ ┏━━━━━━━━━━━━━━━━━━━━━━━━━━┓ │  borde primario (hoy)
│ ┃ Comida  Hamburguesa      ┃ │
│ ┃         Carne roja       ┃ │
│ ┃ Cena    Filete           ┃ │
│ ┃         Carne roja       ┃ │
│ ┗━━━━━━━━━━━━━━━━━━━━━━━━━━┛ │
│  MIÉRCOLES 25                 │
│ ┌──────────────────────────┐ │
│ │ Comida  Fuera de casa    │ │  (tenue)
│ │         Comida aniversario│ │  su nota, si la tiene
│ └──────────────────────────┘ │
│  … hasta DOMINGO 29           │
│  EQUILIBRIO DE LA SEMANA      │
│  Legumbres  1 de 4 o más      │  tono aviso + texto
│  Pescado    3 de 3 o más ✓    │  tono éxito
│  Huevos     1 (hasta 4) ✓     │
│  Carne      4 (máx. 3)        │  tono aviso: "Mejor aves y conejo."
│  También: verduras 2, pasta   │
│  o arroz 1.                   │
│  Orientativo, no sustituye el │
│  consejo de un profesional.   │
│  Cuenta los platos con grupo, │
│  no las raciones. Fuente:     │
│  ‹AESAN 2022›                 │  enlace externo
├──────────────────────────────┤
│[▢]Inv [⑂]Rec [▦]Sem [◌]Ayu [⚙]Aj│
└──────────────────────────────┘
```
- **Fase 20 (D-67):** al abrir Semana (si la semana no ha pasado del todo) se pide `POST /api/hogar/calendario/sincronizar` con `api.postSinAviso()` (sin el aviso `vigia:escritura`: no lo ha pedido la persona y el avatar no debe alegrarse) a la vez que la semana (el servidor decide si toca: como mucho cada 30 minutos). Si cambia algo de la semana que se ve, se vuelve a pintar sin "Cargando…". Si falla, no se dice nada aquí (se ve en Perfil › Hogar). Un hueco importado lleva debajo, en tenue, **"Del calendario"** junto a su nota ("Comida de empresa · Del calendario"); al editarlo o vaciarlo deja de serlo.
- `/semana` muestra la semana de hoy (en la zona del navegador); `/semana/:lunes` tiene que ser un lunes dentro del margen de un año (si no, "Semana no válida" + `‹Ir a esta semana›`).
- Los 7 días se ven siempre, aunque estén vacíos: una semana nueva aparece vacía.
- ‹ y › cambian de semana con `navegar()` (sin "reemplazar": "Atrás" vuelve a la semana anterior vista). Al llegar al margen, el botón se deshabilita con su motivo.
- "HOY" y "MAÑANA" junto al día que toque. Los días pasados se pueden editar igual (por si se apunta tarde lo que se comió).
- **Avisos del día** (`avisosDia()`, D-50), bajo su título y en tono aviso: el mismo grupo en la comida y en la cena ("Carne roja en la comida y en la cena: mejor variar.") y el día en que se pasa de un máximo de AESAN ("Cuarta vez de carne esta semana (AESAN: 3 como mucho)."). El equilibrio de abajo es el resumen de la semana.

#### P-14 · Planificar hueco — `/plan/:fecha/:tipo` · E-2 (D-50)
```
┌──────────────────────────────┐
│  ‹ Semana   Martes 24 · Cena  │
│  ¿QUÉ VAS A COMER?            │  (legend)
│  (●) Una receta guardada      │
│  ( ) Escribir un plato        │
│  ( ) Fuera de casa            │
│  ELIGE LA RECETA              │  (si "receta")
│  (●) Tortilla de patatas      │
│  ( ) Arroz con pollo          │
│  Nota (opcional)              │  (solo si "fuera de casa")
│  GRUPO DE ALIMENTOS (opcional)│  (oculto si "fuera de casa")
│  [ Huevos               ▾ ]   │  <select>, primera opción "Sin grupo"
│  ‹Dejar este hueco vacío›     │  (solo si ya tiene algo)
│──────────────────────────────│
│ [        Guardar          ]   │
└──────────────────────────────┘
```
- "Un tupper de casa" (D-77, tras "Una receta guardada"): un `<select>` "Tupper" con los tuppers sin consumir de todas las ubicaciones, primero los que caducan antes ("Lentejas · Nevera · caduca en 2 días"). Si caduca antes del día del hueco, debajo y en tono aviso (`role="status"`): "Ojo: este tupper caduca el 08/12/2026, antes de este día." (avisa, no impide). Sin tuppers: "No hay tuppers en casa." + `‹Añadir un tupper›` (→ `/tupper/nuevo`). Si se consumió mientras tanto: "Este tupper ya no está en casa. Elige otro." El grupo de alimentos sigue a la vista.
- "Escribir un plato": un campo "Nombre del plato" (`Ej. Lentejas con chorizo`, 1 a 80 caracteres) con el autocompletado de nombres de producto.
- "Fuera de casa": un campo "Nota (opcional)" (`Ej. Comida aniversario`, hasta 80 caracteres): una cita no es un plato. Vacía, se guarda sin nota.
- Sin recetas guardadas: en vez de la lista, "Aún no tienes recetas guardadas." + `‹Escribir una›` (→ `/receta/nueva`); la opción por defecto pasa a ser "Escribir un plato".
- Al abrir un hueco que ya tiene algo, sale lo que tiene marcado.
- Guardar → "Guardando…" → vuelve a la semana del hueco (`reemplazar`) con "✓ Plan guardado." Si este dispositivo no tiene los avisos activos: "Plan guardado. Activa los avisos en Perfil › Avisos para que te lo recordemos la noche antes."
- ‹Dejar este hueco vacío› → `DELETE` sin confirmar (se deshace volviendo a planificarlo) → vuelve con "✓ Hueco vaciado."

#### P-15 · Plan del día — `/plan/:fecha` · E-2 (**la abre el aviso**)
Desde la fase 20 (D-67), un hueco que vino del calendario dice "Del calendario" bajo su nota, como en P-13.
```
┌──────────────────────────────┐
│  ‹ Semana   Mañana (martes 24)│
│  COMIDA                       │
│  Lentejas                     │
│  Plato escrito a mano: no     │
│  tiene lista de ingredientes. │
│  Esto es lo que hay en casa   │
│  para este plato:             │
│  ✓ Lentejas: 1 kg             │
│  CENA                         │
│  Tortilla de patatas  ‹Ver›   │  ‹Ver› → /receta/:id
│  Para 2 personas · Tienes todo│
│  Huevos · 4 ud. ✓ Tienes 6 ud.│
│  Patatas · 500 g ✓ Tienes 2 kg│
└──────────────────────────────┘
```
- Título: "Hoy (martes 24)", "Mañana (martes 24)" o "Martes 24 de noviembre".
- Cada plato con `‹Cambiar›` (→ P-14); una receta, además, con `‹Ver receta›` (→ P-11). Un hueco sin nada: "Sin planificar." + `‹Planificar›`. En la Semana, `‹Ver día›` junto a cada día que tenga algo.
- Una receta: el resumen y los ingredientes de `VistaReceta` (sin los pasos). Un plato escrito a mano: `productosDelPlato()` (los productos que comparten una palabra con el plato, sin contar "asado", "frito"…), o "✗ No hay nada para este plato en el inventario." "Fuera de casa": eso y su nota, si la tiene. Un tupper (D-77): su nombre, `‹Ver tupper›` (→ `/tupper/:id`) y "Tupper · caduca en 2 días" con el tono de su caducidad, o "Tupper ya consumido". En la Semana (P-13), "Tupper" bajo el plato, junto al grupo; en "Hoy comes" de Inicio, la misma línea que aquí en vez de "qué me falta".
- Nada planificado: "Nada planificado" / "No hay comida ni cena para el martes 24." + `[Planificar comida]°` (→ `/plan/:fecha/comida`).

#### P-21 · Ayudante — `/ayudante` · E-1 (D-48, D-51)
```
┌──────────────────────────────┐
│  Ayudante                  [+]│
│                               │
│        ┌───────────────────┐  │
│        │ ¿Qué ceno hoy con │  │  tu mensaje, a la derecha
│        │ lo que tengo?     │  │
│        └───────────────────┘  │
│  Mirando tu inventario…       │  tenue, mientras usa una herramienta
│  Tienes pollo que caduca      │  la respuesta aparece mientras se escribe
│  mañana. Te propongo esto:    │
│ ┌──────────────────────────┐ │
│ │ RECETA PROPUESTA         │ │  TarjetaReceta
│ │ Pollo al ajillo          │ │
│ │ Para 2 · Te falta 1 ingr.│ │
│ │ ‹Ver ingredientes y pasos›│ │
│ │ [Guardar receta] ‹Descartar›│
│ └──────────────────────────┘ │
│ ┌──────────────────────────┐ │
│ │ AÑADIR AL CUADRANTE      │ │  TarjetaHuecos
│ │ ☑ Lun 23 · Cena          │ │
│ │   Lentejas · Legumbres   │ │
│ │ ☑ Mar 24 · Cena          │ │
│ │   Merluza · Pescado      │ │
│ │   Sustituye a «Pizza»    │ │
│ │ [Añadir 2 al cuadrante]  │ │
│ │ ‹Descartar›              │ │
│ └──────────────────────────┘ │
│──────────────────────────────│
│ [Escribe tu pregunta…   ][➤] │  pie: área de texto + Enviar
│ Te quedan 27 mensajes hoy.   │
├──────────────────────────────┤
│[▢]Inv [⑂]Rec [▦]Sem [◌]Ayu [⚙]Aj│
└──────────────────────────────┘
```
- **Primera vez** (sin `avisoAceptado`): en lugar de la conversación, un `Aviso` *info*: "Tus mensajes, y lo que el ayudante lea de tu inventario, tus recetas y tu plan, se envían a Anthropic (la empresa de Claude) para responderte. La conversación se guarda 30 días y solo la ves tú." + `‹Más información›` (→ P-18) + `[Empezar]`. El pie no se ve hasta aceptarlo.
- **Vacía:** `EstadoVacio` "Pregúntame lo que quieras de cocina" / "Puedo ver tu inventario, tus recetas y tu semana, y proponerte recetas y platos. Nada se guarda sin que lo confirmes." (Hasta la fase 17 había 3 ejemplos que escribían el texto; los sustituyen las preguntas rápidas, D-64.)
- **Fase 17 (D-64):**
  - **Cabecera de contexto**, arriba, sin IA: "Cocinando con lo que tienes · N ingredientes" (en gris el número) y, si algo caduca pronto, una fila de chips que se desliza (como la de Recetas, D-63) con hasta 5 cosas de `usarPronto()`: "Espinacas · Mañana", con el tono de la caducidad. Cada chip es un botón que **escribe** "¿Qué puedo cocinar con espinacas?" en el área de texto y lleva el foco allí, sin enviarla. Sin inventario o vacío: "Tu inventario está vacío: dime qué tienes y te ayudo."
  - **Preguntas rápidas**, en el pie, encima del área de texto: una fila que se desliza con "¿Qué hago en 20 minutos?", "Cocina con lo que caduca", "Una cena ligera" y "Planifica mi semana" (chips de 44 px con borde marino). Cada una **se envía** al momento, como si la escribieras (gasta uno de la cuota); mientras responde, se deshabilitan con el área. No salen con la conversación llena ni sin cuota.
  - **Tarjeta de receta:** bajo el nombre, "40 min · Fácil · Para 2 personas" (lo que tenga) y "Tienes los 6 ingredientes" (`exito`) o el resumen de lo que falta; en el pie, `[Cocinar esta →]` (principal), `[Guardar receta]°` (secundario) y `‹Descartar›`. "Cocinar esta" guarda (como Guardar) y abre `/receta/:id/cocinando` (P-31); una vez guardada, el pie dice "✓ Guardada en Recetas", `‹Ver receta›` y `[Cocinar esta →]`, que ya no guarda otra vez.
- **El pie** (como en E-2, pegado encima de la navegación): `<textarea>` de 1 a 4 líneas que crece al escribir, con la etiqueta flotante "Escribe tu pregunta"; contador "1980 / 2000" solo a partir de 1800 caracteres; botón Enviar de 44 × 44 px con `aria-label="Enviar"`. **Intro** hace un salto de línea (en el iPhone no hay Mayús + Intro cómodo); se envía con el botón. Debajo, "Te quedan N mensajes hoy." en tono tenue.
- **Mientras responde:** el área y Enviar se deshabilitan ("Respondiendo…"), la página baja sola mientras llega texto **solo si ya estabas abajo** (si has subido a leer, no te mueve) y, al acabar, un `role="status"` oculto dice "Respuesta lista" (el texto que llega a trozos no se anuncia: el lector lo leería palabra a palabra).
- **Al guardar una tarjeta:** el botón pasa a "Guardando…" y después la tarjeta cambia a su estado final. Las demás tarjetas y el chat siguen usables.
- `[+]` (icono de bocadillo con "+", `aria-label` "Nueva conversación") → `confirmar()` "¿Empezar una conversación nueva? La de ahora se borrará y no se puede recuperar." `[Empezar de nuevo]` (peligro) → `DELETE /api/chat` → vacía.
- **Conversación llena** (40 preguntas): el pie se sustituye por "Esta conversación ha llegado al máximo." + `[Nueva conversación]`.

#### P-16 · Perfil — `/perfil` · E-2 (D-52; sustituye a Ajustes)
```
┌──────────────────────────────┐
│  ‹                Perfil      │
│            (•‿•)              │  avatar VIVO de 96 px
│            Álvaro             │  (h2)
│      alvaro@ejemplo.es        │  tenue
│ ┌──────────────────────────┐ │
│ │ Datos personales       › │ │  FilaLista con su resumen
│ │ Tu nombre y tu avatar    │ │
│ ├──────────────────────────┤ │
│ │ Seguridad              › │ │
│ │ Contraseña y sesiones    │ │
│ ├──────────────────────────┤ │
│ │ Hogar                  › │ │
│ │ Casa de Álvaro · 2 pers. │ │
│ ├──────────────────────────┤ │
│ │ Avisos                 › │ │
│ │ Activados · plan 21:00   │ │
│ ├──────────────────────────┤ │
│ │ Alimentación           › │ │  D-79
│ │ Vegana y sin gluten      │ │  ("Sin preferencias")
│ ├──────────────────────────┤ │
│ │ Inteligencia artificial › │ │
│ │ Te quedan 9 tickets y 28 │ │
│ │ mensajes hoy             │ │
│ ├──────────────────────────┤ │
│ │ Privacidad             › │ │
│ ├──────────────────────────┤ │
│ │ Condiciones            › │ │  D-84
│ ├──────────────────────────┤ │
│ │ Contar un fallo        › │ │  D-87: mailto a hola@
│ │ Escríbeme a hola@stock…  │ │
│ └──────────────────────────┘ │
│  Stockpot app-v93 · Animac…  │  tenue
└──────────────────────────────┘
```
**D-87:** "Contar un fallo" es la última fila: un `mailto:` a `hola@stockpot.es` con el asunto "Fallo en Stockpot (app-vNN)" (la versión, de la caché del Service Worker; sin ella, solo "Fallo en Stockpot") y en el texto "Qué estabas haciendo / Qué ha pasado / Tu móvil (iPhone o Android)". El router no lo toca (otro origen) y lo abre la app de correo. Maqueta aprobada por el autor el 2026-12-19.
Sin barra de pestañas (es una pantalla secundaria). El avatar grande es el **vivo**: parpadea y mira hacia donde toques en la pantalla (`mirarAlToque`). Cada fila lleva a su apartado; el resumen se calcula con lo que ya devuelve `GET /api/yo` y va en gris, no como etiqueta de estado (`crearFila({ tono: null })`). El resumen de Avisos depende de **este dispositivo** (§7.6): "Activados", "Desactivados", "Instala la app para recibir avisos"…

#### P-37 · Alimentación — `/perfil/alimentacion` · E-2 (D-79)
```
┌──────────────────────────────┐
│  ‹            Alimentación    │
│  Productos de temporada y el  │
│  Recetario típico te marcan   │
│  lo que no encaja, y el       │
│  Ayudante lo tiene en cuenta. │
│  Tu alimentación              │
│  [✓] Vegetariana              │
│      La vegana ya lo incluye. │
│  [✓] Vegana                   │
│      Sin nada de origen animal│
│  [✓] Sin gluten               │
│      Para celíacos: …         │
│  [ ] Sin lactosa              │
│  Lo que no encaje             │
│  (•) Marcarlo al final        │
│      Atenuado y con el motivo.│
│  ( ) Ocultarlo                │
│      No sale en Productos de  │
│      temporada ni en el …     │
│  Sin gluten y sin lactosa: …  │
│  mira siempre la etiqueta.    │
│───────────────────────────────│
│  [        Guardar         ]   │
└──────────────────────────────┘
```
Las dietas, casillas nativas en un `<fieldset>` con su `<legend>` "Tu alimentación" (regla de diseño: casillas, no interruptores, porque se guarda con un botón). Qué hacer con lo que no encaja es otra decisión y va en otro `<fieldset>`, "Lo que no encaje", con dos radios: "Marcarlo al final" (por defecto) u "Ocultarlo"; así no parece una dieta más (lo pidió el autor tras probarlo, `app-v87`). Cada casilla lleva su ayuda debajo, dentro del `<label>` (`.casilla--con-ayuda`). Vegana marca y bloquea vegetariana ("La vegana ya lo incluye."); al desmarcarla, vegetariana vuelve a como estaba. `PATCH /api/yo/alimentacion`; al guardar sale "✓ Guardado." y te quedas (como en Datos personales). Debajo, siempre: "Sin gluten y sin lactosa: lo que dice la app es orientativo. Mira siempre la etiqueta de lo que compras." En Perfil, la fila resume "Vegana y sin gluten" (con " · ocultando lo demás" si ocultas) o "Sin preferencias".

#### P-38 · Aviso de estadísticas — ventana sobre cualquier pantalla · pública (D-82)
```
┌──────────────────────────────┐
│░░░░░░░░ velo ░░░░░░░░░░░░░░░░│
│ ┌──────────────────────────┐ │
│ │ (gorro) ¿Me dejas contar │ │
│ │         las visitas?     │ │
│ │ Uso Google Analytics para│ │
│ │ saber cuánta gente usa   │ │
│ │ Stockpot y qué pantallas │ │
│ │ se usan más. No ve lo que│ │
│ │ guardas, ni tus productos│ │
│ │ ni tus recetas.          │ │
│ │ Puedes cambiarlo cuando  │ │
│ │ quieras en Perfil ›      │ │
│ │ Privacidad.              │ │
│ │ ‹Más información›        │ │
│ │ [ Rechazar ] [ Aceptar ] │ │
│ └──────────────────────────┘ │
└──────────────────────────────┘
```
La misma ventana que los avisos de la IA (`.dialogo`, D-57; en el móvil, abajo como una hoja), con la cara del gorro (`gorro-cara.webp`, 52 px, decorativa: `alt=""`) a la izquierda del título. **"Rechazar" y "Aceptar", los dos `boton--secundario`**, del mismo tamaño y en la misma fila (AEPD: rechazar tan fácil como aceptar); el foco empieza en "Rechazar". "Más información" abre `/privacidad` (P-18) y cierra la ventana sin decidir. **Escape o "Más información" no deciden:** no se mide y la ventana vuelve a salir la próxima vez que se abra la app. Sale al abrir la app si no hay decisión (o tiene más de 24 meses), en cualquier pantalla, también la landing (P-36) y Entrar; en `/privacidad` no. Encima de una ventana de la IA no: si las dos tocan, primero esta. Maqueta aprobada por el autor el 2026-12-11.

#### P-22 · Datos personales — `/perfil/datos` · E-2 (D-52)
```
┌──────────────────────────────┐
│  ‹ Perfil   Datos personales  │
│            (◕‿◕)              │
│      ‹Otro avatar›            │  botón secundario
│  Nombre                       │
│  [Álvaro__________________]   │
│ [     Guardar nombre      ]   │
│  EMAIL                        │
│  alvaro@ejemplo.es            │
│  ‹Cambiar email›              │  abre el formulario (fase 10, D-53)
│  Email nuevo                  │
│  [________________________]   │
│  Tu contraseña                │
│  [••••••••••••] Mostrar       │
│  [ Enviar enlace ]  ‹Cancelar›│
└──────────────────────────────┘
```
- **Cambiar email (D-53):** `‹Cambiar email›` despliega el formulario (email nuevo con `type="email"` y `autocomplete="email"`, y la contraseña actual). "Enviando…" → "Te hemos enviado un enlace a nuevo@…: ábrelo para confirmar. Hasta entonces sigues entrando con alvaro@…". Errores en su campo: contraseña incorrecta, email en uso, el mismo que ya tienes.
- "Otro avatar" → `POST /api/yo/avatar` y el avatar cambia al momento (también el de la cabecera). Sin confirmar: si no gusta, se pulsa otra vez.
- Nombre con `crearCampo()` y la misma validación que en el registro. "Guardando…" → "✓ Nombre guardado." (`role="status"`).

#### P-23 · Seguridad — `/perfil/seguridad` · E-2 (D-52)
```
┌──────────────────────────────┐
│  ‹ Perfil       Seguridad     │
│  CAMBIAR LA CONTRASEÑA        │
│  Contraseña actual            │
│  [••••••••••••] Mostrar       │
│  Contraseña nueva             │
│  [••••••••••••] Mostrar       │
│  De 10 a 128 caracteres.      │
│  [  Cambiar contraseña   ]°   │
│  SESIONES                     │
│  Cierra la sesión en tus      │
│  otros dispositivos.          │
│  ‹Cerrar las demás sesiones›  │
│  ‹Cerrar sesión›              │
│  ‹Borrar cuenta›   (peligro)  │
└──────────────────────────────┘
```
- Cambiar la contraseña: `autocomplete="current-password"` y `"new-password"` (el llavero de iOS propone una). Contraseña actual mal → error en su campo ("La contraseña actual no es correcta."). Bien → "✓ Contraseña cambiada. Hemos cerrado la sesión en tus otros dispositivos." y se vacían los campos.
- "Cerrar las demás sesiones" → `confirmar()` → "✓ Hemos cerrado 2 sesiones." (o "No había otras sesiones abiertas.").
- "Cerrar sesión" y "Borrar cuenta" como estaban en Ajustes; "Borrar cuenta" lleva a `/cuenta/borrar`.

#### P-24 · Hogar — `/perfil/hogar` · E-2 (D-52)
Lo que era la sección "Tu casa" de Ajustes: nombre de la casa con `‹Cambiar nombre›`, las personas (**cada una con su avatar de 24 px**, "(tú)" y su rol), `[Invitar a alguien]`, `‹Tengo un código›` y `‹Salir de esta casa›`.

**Fase 20 (D-67): sección "Calendario"**, después de "Tu casa" (`componentes/seccionCalendario.js`):
```
│  CALENDARIO                   │
│  Las citas a la hora de comer │  tenue
│  o cenar salen solas en la    │
│  semana como "Fuera de casa". │
│  [ Dirección iCal privada   ] │  sin calendario: el campo y
│  ‹Dónde la encuentro›         │  [Conectar] (principal)
│  [Conectar]                   │
│  — con calendario —           │
│  ✓ Calendario conectado.      │  tono éxito
│  Sincronizado hace 5 minutos. │  tenue ("Aún no se ha sincronizado")
│  [Sincronizar ahora] [Quitar] │  secundario · fantasma peligro
│  HORAS DE COMER               │  (legend)
│  Comida de [13:00] a [16:00]  │  <input type="time">
│  Cena   de [20:00] a [23:00]  │
│  [Guardar horas]              │
```
- **Sin calendario:** un campo de texto (`type="url"`, `inputmode="url"`, `autocomplete="off"`, `spellcheck="false"`) con la etiqueta "Dirección iCal privada" y el botón `[Conectar]`. `‹Dónde la encuentro›` despliega (un `<details>`) los pasos: Google Calendar en el ordenador › Configuración › tu calendario › "Dirección secreta en formato iCal", y el aviso de que **es privada como una contraseña**.
- **Conectar:** "Comprobando…" en el botón (la leo una vez); si va bien, el campo se vacía y sale "✓ Calendario conectado: 12 eventos en las próximas 8 semanas."; si no, el error en el campo ("Esa dirección no es de Google Calendar." / "Google no ha respondido. Prueba otra vez.").
- **Con calendario:** nunca se enseña la dirección (ni un trozo): solo que está conectado, cuándo se sincronizó (`textoHace()`: "hace 5 minutos", "hoy a las 9:30") y, si la última vez falló, el motivo en tono aviso ("La última vez Google no respondió."). `[Sincronizar ahora]` (secundario, `data-escribe`) dice al acabar "✓ 2 citas nuevas, 1 quitada." o "Todo estaba al día." `[Quitar el calendario]` (fantasma de peligro) pide confirmación: "Se dejará de leer tu calendario y se quitarán de la semana las citas que vinieron de él (de hoy en adelante), salvo las que hayas cambiado."
- **Horas de comer** (un `<fieldset>`): la franja de la comida y la de la cena, con `<input type="time">` (como la hora del aviso, D-50: `appearance: none` y `min-width: 0` en el iPhone). "Desde" tiene que ser antes que "hasta". Se guardan con `[Guardar horas]` (`PATCH /api/hogar`) y valen aunque no haya calendario.


#### P-25 · Avisos — `/perfil/avisos` · E-2 (D-52)
Lo que eran las secciones "Avisos en este dispositivo" y "Aviso del plan" de Ajustes, con sus estados (§7.6): "Instala la app para recibir avisos", "Activar avisos", "Has bloqueado los avisos: actívalos en Ajustes del iPhone › Notificaciones › Stockpot" **[sin verificar]** la ruta exacta, `‹Enviar prueba›`, `‹Desactivar›` y la hora del aviso del plan.

#### P-26 · Inteligencia artificial — `/perfil/ia` · E-2 (D-52)
Lo que era la sección de IA de Ajustes: "Tickets: te quedan 9 de 10 hoy." · "Ayudante: te quedan 28 de 30 mensajes hoy." · "Las fotos de los tickets y los mensajes del Ayudante se envían a Anthropic para leerlos." y `‹Privacidad›`.

#### P-27 · Recuperar contraseña — `/recuperar` · E-3 (D-53)
```
┌──────────────────────────────┐
│  ‹ Entrar  Recuperar contraseña
│  Escribe el email de tu       │
│  cuenta y te enviaremos un    │
│  enlace para poner una nueva. │
│  Email                        │
│  [__________________________] │
│  [      Enviar enlace      ]  │
└──────────────────────────────┘
          ↓ al enviar
│  ✓ Te hemos enviado un enlace │
│  a ana@ejemplo.es. Caduca en  │
│  30 minutos. Mira también en  │
│  la carpeta de spam.          │
│  ‹Volver a Entrar›            │
```
Pública. Si en Entrar ya habías escrito tu email, sale puesto (se pasa en memoria con `recordarEmail()`, nunca en la URL: acabaría en el historial y en los logs). Si el email no tiene cuenta (404, decisión del autor en D-53): error en el campo y aviso "No hay ninguna cuenta con ese email. Revisa que esté bien escrito o crea una cuenta." con `[Crear cuenta]`. Con 429: "Has pedido demasiados enlaces. Espera un rato."; con 502: "No se ha podido enviar el correo. Inténtalo dentro de un rato."

#### P-28 · Contraseña nueva — `/restablecer#t=…` · E-3 (D-53)
```
┌──────────────────────────────┐
│  Contraseña nueva             │
│  Contraseña nueva             │
│  [••••••••••••] Mostrar       │
│  De 10 a 128 caracteres.      │
│  [   Guardar contraseña    ]  │
└──────────────────────────────┘
```
Pública; la abre el enlace del correo. El token se lee de `location.hash` y se borra de la barra de direcciones (`history.replaceState`) al llegar. `autocomplete="new-password"`. Al guardar: se cierran todas las sesiones y va a **Entrar**, con el email puesto y "✓ Contraseña cambiada. Entra con tu contraseña nueva. Hemos cerrado la sesión en todos tus dispositivos." (decisión del autor en D-53: no se entra directamente). Enlace que no sirve (usado, caducado o mal copiado): "Este enlace ya no sirve: puede que ya lo hayas usado o que hayan pasado más de 30 minutos." + `[Pedir otro enlace]` (→ `/recuperar`). El token se guarda en memoria por si la pantalla se vuelve a pintar (al volver la conexión).
- **En el iPhone, el enlace del correo se abre en Safari, no en la app instalada** (iOS no deja abrir una app web desde un enlace), y son sesiones distintas. Por eso, en Safari de iOS y fuera de la app, sale en tono tenue: "Si usas Stockpot instalada en la pantalla de inicio, entra también en ella con tu contraseña nueva."

#### P-29 · Confirmar email — `/confirmar-email#t=…` · E-3 (D-53)
Pública; la abre el enlace del correo. Al cargar, `POST /api/auth/confirmar-email` con el token (y lo borra de la barra de direcciones). "Confirmando…" → "✓ Tu email ahora es nuevo@….", con `[Ir a Stockpot]`; o "Este enlace ya no sirve. Vuelve a pedir el cambio desde Perfil › Datos personales." / "Ese email ya lo usa otra cuenta."

#### P-30 · Lista de la compra — `/lista` · E-1 (D-54)
```
┌──────────────────────────────┐
│  Lista                   (◉›) │
│  [Leche entera_____________]  │  (autocompletado, D-42)
│  [6______] [l ▾]  [ Añadir ]  │  (cantidad y unidad opcionales)
│ ┌──────────────────────────┐ │
│ │ ○ Leche entera      6 l ✗│ │
│ │   Añadida sola           │ │  (origen auto, tenue)
│ ├──────────────────────────┤ │
│ │ ○ Pan                   ✗│ │
│ └──────────────────────────┘ │
│  COMPRADOS (2)                │
│ ┌──────────────────────────┐ │
│ │ ● Huevos         12 ud. ✗│ │  (tachado, tenue)
│ └──────────────────────────┘ │
│  [ Borrar comprados ]         │
├──────────────────────────────┤
│[▢]Inv [☰]Lis [⑂]Rec [▦]Sem [◌]Ayu│
└──────────────────────────────┘
```
- **Quinta pestaña**, detrás de Inventario (icono de lista con marcas, en `index.html` como los de las otras pestañas). En la cabecera, el botón del avatar como en las demás pestañas.
- **Añadir arriba**, no en el pie: es lo que más se hace y así el teclado no tapa el botón. Nombre con el autocompletado de D-42 (al elegir un nombre del historial **no** se rellena la cantidad: es opcional); cantidad y unidad en una fila, las dos o ninguna (el mismo error que en P-05 si solo hay una). Enter en el nombre añade. Tras añadir, el campo se vacía y **mantiene el foco** para apuntar otra cosa seguida. Si ya está sin tachar, aviso suave "«Pan» ya está en la lista." (no es un error).
- **Cada línea:** un botón grande a la izquierda (todo el ancho del nombre, 44 px de alto) que tacha o destacha, con `aria-pressed` y el nombre en su `aria-label` ("Leche entera, comprado"); la cantidad a la derecha con `formatearCantidad()`; y `[✗]` (`.boton-icono`, `aria-label="Quitar «Leche entera»"`) que la borra sin preguntar (se puede volver a añadir). Las automáticas llevan debajo "Añadida sola" (tono tenue), para saber por qué está ahí.
- **Fase 18 (D-65): agrupada por categoría.** Lo que falta por comprar va en grupos (un `h2` con el dibujo y el nombre: "Verduras", "Lácteos"…; `h2` y no `h3`, porque son hermanos de "Comprados"), en el orden de `CATEGORIAS_PRODUCTO`; dentro de cada grupo, las más nuevas arriba. Comprados, abajo y sin agrupar.
- **Orden:** sin tachar, las más nuevas arriba; **Comprados (N)** debajo, con `text-decoration: line-through` y tono tenue, los últimos tachados arriba. Al tachar, la fila sale (`salir`) y entra en Comprados (`entrar`), D-56. Las que se tacharon solas porque el producto entró en el inventario se ven igual.
- `[Borrar comprados]` (secundario, ajustado) solo si hay alguna; sin confirmar (son cosas ya compradas). Las de más de 7 días desaparecen solas (D-54).
- **Compartida:** la lista es del hogar. Se recarga al entrar en la pestaña y al volver a la app (`visibilitychange`); no hay tiempo real.
- **Vacía:** `EstadoVacio` "La lista está vacía" / "Apunta lo que te falta. Cuando algo se esté acabando en casa, Stockpot lo añadirá solo." (el formulario de arriba sigue visible).
- **Sin red:** se ve la última copia (SW, §8.1) con la franja de "datos de las…"; añadir y tachar dan el error de siempre.

#### P-33 · Temporada — `/temporada` · E-2 (fase 19, D-66)
```
┌──────────────────────────────┐
│  ‹              Temporada     │
│  Diciembre · Navidad en 9 días│  tenue
│ ┌──────────────────────────┐ │
│ │ [ foto: puesto de fruta ]│ │  → /temporada/productos
│ │ Productos de temporada   │ │
│ │ Explora los productos de │ │
│ │ temporada para estas fechas│
│ └──────────────────────────┘ │
│ ┌──────────────────────────┐ │
│ │ [ foto: la receta del    │ │  → /temporada/recetas
│ │   momento, p. ej. roscón]│ │
│ │ Recetario típico         │ │
│ │ Roscón de Reyes, lombarda…│ │
│ └──────────────────────────┘ │
└──────────────────────────────┘
```
- Se llega desde la tarjeta de Inicio (P-32). La cabecera es de pantalla de detalle, con la flecha Atrás a `/`.
- Debajo del título, el momento: "Diciembre · Navidad en 9 días" mientras falta para la fiesta, "Navidad y Reyes" del 25 de diciembre al 6 de enero, y en el resto del año la estación ("Otoño · noviembre").
- **Dos banners**: cada uno es una tarjeta entera que es un enlace (como la de Inicio), con la foto arriba (2:1) y el texto debajo: un título (`h2`) y una línea en tenue. El de productos usa una foto fija (un puesto de fruta); el del recetario, la foto de la primera receta típica del momento, y debajo los nombres de las primeras.

#### P-34 · Productos de temporada — `/temporada/productos` · E-2 (fase 19, D-66)
```
┌──────────────────────────────┐
│  ‹   Productos de temporada   │
│  PARA NAVIDAD                 │  solo si hay fiesta
│  (◯) Turrón          + Lista  │
│  (◯) Roscón de Reyes En la lista│
│  FRUTA                        │
│  (◯) Mandarina        En casa │
│  (◯) Granada         + Lista  │
│  VERDURA · PESCADO …          │
└──────────────────────────────┘
```
- Grupos con su `h2` (estilo `titulo-seccion`): lo de la fiesta, con el título "Para Navidad", "Para Semana Santa"… (si hay), **Fruta**, **Verdura** y **Pescado**, en ese orden; dentro, el orden de la lista fija.
- Cada fila: el **dibujo** de su categoría (D-65, `categoriaPorNombre()`), el nombre y, a la derecha, uno de tres estados:
  - **En casa** (tono éxito, sin botón) si hay un producto con ese nombre en el inventario (`claveNombre()`, como la Lista);
  - **En la lista** (tenue, sin botón) si ya está apuntado sin tachar;
  - **+ Lista**: un botón (`.boton` secundario pequeño, `aria-label` "Apuntar «Granada» en la lista") que hace `POST /api/lista` y pasa a "En la lista" al momento. Nunca se repite una línea (D-54).
- Se piden a la vez el inventario y la lista (`Promise.allSettled`); si falla uno, las filas salen sin ese estado y con "+ Lista" (el servidor no repite).
- **Alimentación (D-79):** lo que no encaja con tus preferencias (`compartido/dietas.js`) sale **al final de su grupo**, atenuado (`.fila--no-encaja`: el nombre en `--color-texto-secundario`, el dibujo al 55 %), con su motivo debajo en pequeño: "Lleva huevo y miel", "Lleva gluten"; en el grupo del pescado, "Es pescado". Sigue teniendo "+ Lista". Arriba, una línea tenue (`.nota-alimentacion`): "Según tu alimentación (vegana y sin gluten), lo que no encaja sale al final. Mira siempre la etiqueta. ‹Cambiar›" (a P-37); con "Ocultarlo" (P-37), no sale y la línea dice "se ocultan 7". Si un grupo se queda vacío, no sale su título.

#### P-35 · Recetario típico — `/temporada/recetas` · `/temporada/recetas/:clave` · E-2 (fase 19, D-66)
```
┌──────────────────────────────┐       ┌──────────────────────────────┐
│  ‹      Recetario típico      │       │  ‹      Roscón de Reyes       │
│ ┌ [foto] ──────────────────┐ │       │  [ foto, 2:1 ]               │
│ │ Roscón de Reyes          │ │  →    │  2 h 30 min · Difícil · 8 rac.│
│ │ 2 h 30 min · Difícil     │ │       │  Tienes 4 de 9                │
│ └──────────────────────────┘ │       │  INGREDIENTES / PASOS         │
│ ┌ [foto] ──────────────────┐ │       │ [ Guardar en mi recetario ]   │  principal
│ │ Lombarda con manzana     │ │       │ [ Adaptarla con el Ayudante ] │  secundario
└──────────────────────────────┘       └──────────────────────────────┘
```
- **Lista**: las recetas típicas del momento (de 2 a 4), cada una una tarjeta-enlace con su foto (2:1, `loading="lazy"`), el nombre y "2 h 30 min · Difícil" (`textoMinutos()`, `ETIQUETAS_DIFICULTAD`).
- **Una receta** (`:clave`, una de las claves de `temporada.js`; si no existe, P-19): la foto, los datos, "Tienes N de M" (`ingredientesQueFaltan()`, sin los básicos, D-61) y los ingredientes y pasos como en P-11, de solo lectura. En el pie:
  - **Guardar en mi recetario** (principal): `POST /api/recetas` con los datos de la receta (origen `manual`) y lleva a la receta guardada (P-11) con el aviso "«Crema de calabaza» guardada en tu recetario." (el tick de D-58 solo sale en el Inventario). Si ya hay en el recetario una con el mismo nombre (`claveNombre()`), el botón dice **Ver en mi recetario** y lleva a ella, sin copiar.
  - **Adaptarla con el Ayudante** (secundario): abre el Ayudante con "¿Me adaptas la receta de roscón de Reyes a lo que tengo?" escrito y sin enviar (`tomarMensaje()`, como "Usar pronto", D-61).
- Las fotos de las recetas no van en `ARCHIVOS` del SW: se guardan en la caché la primera vez que se ven. Sin red y sin foto, se ve el fondo `--color-superficie-2`.
- **Alimentación (D-79):** en la lista, igual que P-34 (al final, atenuadas y con su motivo, u ocultas con la línea de arriba). En la tarjeta, la foto al 55 % y el motivo en `--color-aviso` (`.tarjeta-foto__nota`). En una receta que no encaja, arriba un aviso (`crearAviso`, tono aviso): "No encaja con tu alimentación (vegana): lleva huevos y mantequilla." Se puede guardar igual (en tu recetario es tuya) o pedir al Ayudante que la adapte.

#### P-36 · Landing — `/` sin sesión · pública (fase 24, D-71, D-73 y D-74)

**Desde D-74 (2026-12-04), la portada y "Cómo funciona" son una cocina
ilustrada con el Ayudante andando** (sustituye a la nevera de D-73, que
queda debajo como historia; siguen los textos de los 5 pasos, sus
sus capturas, "Instálala" y el final):
```
MÓVIL (la maqueta)                  ORDENADOR (≥ 860 px en la maqueta)
┌──────────────────────────────┐    ┌───────────────────────────────────────────┐
│ cocina a pantalla completa,  │    │ cocina a pantalla completa (sticky)       │
│ fija (sticky), zoom a la     │    │ zoom a la parada en la parte libre        │
│ parada en la parte de arriba │    │      (¡Caducan hoy!)   ┌────────────────┐ │
│      (¡Caducan hoy!)         │    │          gorro ▲       │ 2 Te avisa de  │ │
│          gorro ▲             │    │                        │ lo que caduca  │ │
│ ┌──────────────────────────┐ │    │                        │ texto          │ │
│ │ 2 Te avisa de lo que     │ │    │                        └────────────────┘ │
│ │ caduca · texto (tarjeta) │ │    └───────────────────────────────────────────┘
│ └──────────────────────────┘ │
└──────────────────────────────┘
```
Cada parada ocupa una pantalla de scroll; la tarjeta (crema, borde y sombra
dura azul noche) va encima de la escena: abajo en el móvil y a la derecha
en el ordenador.
- **Estilo:** ilustración retro plana (colores planos, líneas gruesas y
  finas, sombras de puntos) con la paleta v4: azul noche `#0f2f45`, arena
  `#f6ead2`, cielo `#8fb3c9`, rojo `#a3121b`, coral `#e8877b`, mostaza
  `#eab54a` y crema `#fffbf3`. Cocina isométrica sin paredes, sobre un
  fondo de rayos de sol. Títulos en Fraunces 700.
- **Arriba:** la portada es la cocina entera con el gorro sentado en la
  mesa, con "Tu cocina, bajo control", el texto y los botones en una
  tarjeta azul noche con la marca en coral.
- **Al bajar:** el gorro de pie sale donde estaba el sentado y del mismo
  tamaño (la portada se cambia por la cocina vacía en un instante), baja de
  la mesa de un salto y echa a andar, encogiéndose hasta su tamaño (175 px
  de imagen) mientras se aleja. La cámara (`translate`
  y `scale` sobre la imagen de 1024 × 1024, con `transform-origin: 0 0`)
  encuadra cada parada en lo que deja libre la tarjeta (arriba en el
  móvil, a un lado en el ordenador), con el zoom en escala logarítmica y
  como mucho ×2,6 (las imágenes son de 1024 px).
- **El gorro:** anda por el suelo alternando `anda1` y `anda2` cada 150 ms,
  mirando hacia donde va (`scaleX(±1)`); rodea la mesa por un punto de paso
  (`via`) y, si pisa por detrás de ella, la mesa (otra capa) lo tapa. En la
  parada se queda con su postura (`saluda`, o `espinacas` en la nevera).
- **El bocadillo:** fuera de la cámara (se lee igual con cualquier zoom),
  a la derecha del gorro y sin salirse de la pantalla; solo con el gorro
  parado. Textos: "¡Hola!", "¡Apuntado!", "¡Caducan hoy!", "¡Sale una
  crema!", "Lunes: lentejas", "Falta café" y "¡A cocinar!".
- **Las 5 paradas:** 1 la encimera (compra), 2 la nevera (caduca), 3 los
  fogones (Ayudante: la olla sale de un salto en el fuego de delante, con
  rebote), 4 la mesa (semana), 5 la vitrina (lista). **El final:** la
  cámara va a la olla y el círculo de las películas antiguas (un
  `radial-gradient`) se cierra sobre ella, sin tarjeta y con "¡A
  cocinar!". Después, "Instálala", "¿Empezamos?" y el pie (desde el paso
  4; antes "¿Empezamos?" iba encima del círculo).
- **Accesibilidad:** las imágenes y el bocadillo son decorativos; los pasos
  son un `<ol>` que se lee en orden.
- **"Reducir movimiento":** la cámara salta a cada parada sin recorrido, el
  gorro no anda, no hay líneas de velocidad ni círculo.
- **Paso 2 (2026-12-05):** movimiento "Encaja" (la página se clava en
  cada parada y la cámara va sola; sin snap en "Instálala" ni en el final);
  cada paso con su captura en el iPhone pequeño (dónde va en la tarjeta,
  en el paso 3); las imágenes se rehacen con Gemini, con una
  segunda postura de andar y la portada igual a la cocina salvo el gorro.
- **Paso 3 (2026-12-05, falta el "ok"):** el autor eligió "Como la
  maqueta" y "Tarjetas de la app". Las tarjetas (la portada, los pasos y
  "¿Empezamos?") son las de la app: `--color-superficie`, borde, radio de
  20 px y sombra, en claro y oscuro, de 440 px como mucho (420 desde 48em).
  La de la portada lleva la marca, el titular, el lema y los botones; la de
  cada paso, número, título y texto con el iPhone pequeño (112 px, 140 px
  desde 48em) a la derecha. Solo la escena es retro: rayos arena en claro
  y azul noche en oscuro. "¿Empezamos?" va en la séptima parada, encima del
  círculo; después vienen "Instálala" y un pie con "Privacidad". Con
  `mandatory`, "Instálala" y el pie también tienen snap (si no, no se podría
  llegar a ellos); si "Instálala" no cabe en la pantalla se baja libre por
  dentro.
- **Paso 4 (2026-12-05), tras probarlo en el iPhone:** "Instálala" va
  antes de "¿Empezamos?" (en el iPhone, Safari y la app instalada no
  comparten la sesión: mejor instalar y crear la cuenta dentro). La última
  parada no lleva tarjeta; "¿Empezamos?" es una sección sobre el fondo de la
  página, centrada, con el botón de 360 px como mucho y sin snap propio
  (se ve al clavarse el pie).
- **"Siguiente ⌄" (paso 4, píldora desde el 2026-12-06):** abajo en cada
  tarjeta (la portada, con "Cómo funciona ⌄", y los 5 pasos), centrada,
  una píldora de 44 px de alto en `--color-primario` con
  `--color-sobre-primario`, texto en peso fuerte y el ⌄ de 20 px, que lleva
  a la parada siguiente. La flecha bota 6 px cada 1,6 s; con "Reducir
  movimiento", quieta. En los pasos va en una fila propia, debajo del texto
  y del iPhone.
- **"¡Instálala en tu smartphone! ⌄" (2026-12-06):** en la última parada,
  abajo y centrado (también en el ordenador), aparece cuando el círculo ya
  se ha cerrado sobre la olla (sube 12 px y se enciende en 300 ms) y baja
  a la guía. Estilo de la escena: crema `#fffbf3`, borde de 2,5 px y texto
  azul noche, sombra dura cielo `#8fb3c9`, 48 px de alto.
- **La guía, para no entrar dos veces (2026-12-06):** bajo la entradilla,
  "Instálala antes de crear tu cuenta: así solo tienes que entrar una vez"
  en un recuadro `--color-superficie-2` en peso fuerte; el paso 3, "Ábrela
  desde su icono y, en «¿No tienes cuenta?», toca «Créala»"; y en
  "¿Empezamos?", "En el móvil, crea la cuenta desde la app ya instalada".
  La app instalada sin sesión abre "Entrar" (no la landing).
- **Cambios del 2026-12-06 (tras verlo en el iPhone):**
  - el cierre, sin bocadillo; el círculo, de radio 0,3 del lado más corto
    de la pantalla, con la olla entera dentro; y el botón de "Instálala",
    24 px debajo del círculo, con los dos centrados en la pantalla;
  - la primera tarjeta: "Cómo funciona ⌄" (primario, el primero) y "Crear
    cuenta" (secundario); sin "Entrar";
  - "Instálala", "¿Empezamos?" y el pie, sobre los rayos de sol de la
    cocina (más claros en claro, azul noche en oscuro). Tarjetas retro,
    iguales en claro y en oscuro: crema `#fffbf3`, borde de 2,5 px azul
    noche, radio 16 px y sombra dura de 4 px (azul noche en claro, cielo
    `#8fb3c9` en oscuro), con el texto, los botones y los enlaces en azul
    noche. Cada paso de instalar: número en Fraunces rojo `#a3121b`, dibujo
    de 64 px y texto en fila (una debajo de otra en el móvil, tres en fila
    en el ordenador). El aviso, una nota mostaza `#f5d38f`. iPhone o
    Android: píldora crema con borde y sombra; la elegida, azul noche con
    texto crema;
  - las ilustraciones, a 2048 px (escaladas ×4 con Upscayl y bajadas a ×2);
  - volver atrás: en cada paso, "⌃ Anterior" (píldora en blanco con el
    borde y el texto del primario, la flecha quieta) a la izquierda de
    "Siguiente ⌄", los dos centrados; en el pie, "⌃ Volver arriba" con el
    mismo estilo, encima de "Privacidad".
- **Cerrada el 2026-12-06** con el "ok" del autor en el iPhone (`app-v77`):
  P-36 queda así, con el snap también en "Instálala" y el pie.

Lo que había antes de D-74 (D-73):

**Desde D-73 (2026-12-04), la portada y "Cómo funciona" son una nevera
con scroll** (lo de debajo, hasta "Instalar", queda como historia de D-71;
"Instalar", el final, los textos de los pasos 1 a 3 y el trazo siguen):
```
MÓVIL                               ORDENADOR (≥ 48em)
┌──────────────────────────────┐    ┌───────────────────────────────────────────┐
│ Stockpot                      │    │  ┌─────────┐   Tu cocina, bajo control    │
│ ┌──────────┐  nevera fija     │    │  │ nevera  │   [Crear cuenta] [Entrar]    │
│ │ (nevera) │  (sticky), arriba│    │  │ fija    │                              │
│ │  cerrada │                  │    │  │(sticky) │   2  Te avisa de lo que      │
│ └──────────┘                  │    │  │ zoom al │      caduca  ┌────┐ iPhone   │
│ 2 Te avisa de lo que caduca   │    │  │producto │      texto   │capt│ pequeño  │
│ ¿Esas espinacas…   ┌────┐     │    │  └─────────┘              └────┘          │
│                    │capt│     │    └───────────────────────────────────────────┘
└──────────────────────────────┘
```
- **Arriba:** la nevera cerrada (azul por fuera, el tirador a la izquierda,
  la bisagra a la derecha, imanes y la lista pegada) con "Tu cocina, bajo
  control", el texto y los botones.
- **La puerta:** al empezar a bajar, gira sobre la bisagra hacia quien mira
  (`rotateY(~110deg)` con `perspective`, 1 s, `--curva-suave`); tiene dos
  caras (`backface-visibility: hidden`): por fuera la de arriba, por dentro
  sus baldas con botellas y **el menú de la semana** con un imán.
- **La cámara:** el dibujo entero se acerca (`translate` + `scale`, unos
  0,8 s, `--curva-suave`) a cada producto; si la puerta se está abriendo o
  cerrando, espera a que acabe.
- **Los 5 productos**, en orden: 1 los huevos y el ticket (balda de
  arriba), "Apunta lo que compras", captura Nuevo producto; 2 la bolsa de
  espinacas con la campana (balda del medio), "Te avisa de lo que caduca",
  Usar pronto y la notificación; 3 la calabaza y el tomate (cajón), "Cocina
  con lo que tienes", Ayudante; 4 el menú por dentro de la puerta,
  "Planifica la semana" ("Decide qué coméis cada día con las recetas que ya
  tienes."), Semana; 5 **la puerta se cierra** y la cámara va a la lista
  pegada fuera, "Lo que falta, a la lista" ("Lo que se acaba y lo que piden
  las recetas de la semana va solo a la lista, compartida con tu casa."),
  captura de Lista. Después la cámara se aleja y sigue "Instálala" y
  "¿Empezamos?".
- **Cada paso:** número grande (Fraunces, `--color-tinte`), título, texto y
  el iPhone pequeño con la captura (`<picture>` claro/oscuro, como antes).
- **Accesibilidad:** la nevera es decorativa (`aria-hidden`); los pasos son
  un `<ol>` que se lee en orden; los textos de la lista y el menú del
  dibujo no cuentan (ya lo dice el paso).
- **"Reducir movimiento":** nada gira ni se acerca: la nevera sale abierta
  (cerrada en el paso de la lista) y el producto del paso se resalta quieto
  con un marco discontinuo coral (`.nevera__resalte`); con la puerta
  abierta, el dibujo se aleja lo justo para que quepa la puerta.
- **Medidas (paso 3):** móvil, la escena ocupa el 44 % de alto, de borde a
  borde, y el iPhone de cada paso mide 160 px debajo de su texto;
  ordenador, dos columnas (la escena centrada, hasta 560 px, con esquinas
  de 24 px) y en cada paso el número y el título arriba, el texto debajo y
  el iPhone a la derecha. El zoom deja el producto en el 75 % de la escena,
  como mucho ×2,4.

Lo que había antes de D-73:
```
┌──────────────────────────────┐
│ (olla) Stockpot               │  sin cabecera de la app ni pestañas
│                               │
│ Tu cocina, bajo control       │  h1, Fraunces
│ ¿Quedan huevos? ¿Caduca el    │  el texto, tenue
│ yogur? Stockpot lo sabe antes │
│ que tú, y te dice qué cocinar │
│ con lo que hay en casa.       │
│ [ Crear cuenta ] [  Entrar  ] │  principal / secundario
│   (dibujo)  ┌──────┐ (dibujo) │
│             │iPhone│          │  captura de Inicio
│             │Inicio│          │
│             └──────┘          │
│ CÓMO FUNCIONA                 │  h2
│ (1) Apunta lo que compras     │  h3 + texto
│     Vuelves del súper, le     │
│     haces una foto al ticket… │
│   (ticket)  ┌──────┐          │  captura de Nuevo producto (o del ticket)
│             └──────┘          │
│ (2) Te avisa de lo que caduca │  captura de Usar pronto + notificación · (nevera y campana)
│ (3) Cocina con lo que tienes  │  captura del Ayudante · (el ayudante con gorro)
│ (4) Planifica la semana       │  captura de Semana · (calendario y pósit)
│ INSTÁLALA EN TU SMARTPHONE    │  h2
│ Funciona desde el navegador…  │
│ [ iPhone (iOS) ][ Android ]   │  dos botones (aria-pressed)
│ (⬆) Compartir  (+) Añadir a   │  tres dibujos con su texto
│     pantalla de inicio  (▢)   │  (Android: menú ⋮ › Instalar
│     Ábrela                    │   aplicación › Ábrela)
│ [      Crear cuenta      ]    │  principal
│ Privacidad                    │  enlace a /privacidad
└──────────────────────────────┘
```
- Pantalla **pública** (`app--publica`, como Entrar): sin barra de pestañas ni cabecera de la app. Desde 48em, el titular y la olla del principio van uno al lado del otro.
- **"Cómo funciona" desde 48em (segunda demo, 2026-12-03):**
  ```
  ┌──────────────────────────────────────────────────────┐
  │ 1                      ┌──────┐                      │
  │ Apunta lo que          │      │      (bolsa y        │
  │ compras                │iPhone│       ticket)        │
  │ Vuelves del súper…     │ fijo │                      │
  │                        │      │                      │
  │      (nevera y         │      │                    2 │
  │       campana)         └──────┘   Te avisa de lo que │
  │                                   caduca…            │
  └──────────────────────────────────────────────────────┘
  ```
  el iPhone, fijo (`sticky`) en el centro; los pasos pasan alternando de lado (impares a la izquierda, pares a la derecha) y el dibujo del paso activo aparece y se traza al otro lado del iPhone; el número de cada paso, grande, en Fraunces y `--color-tinte`.
- **iPhone dibujado** con CSS (borde redondeado y la isla), con la captura dentro: `<picture>` con la de claro y, con `media="(prefers-color-scheme: dark)"`, la de oscuro; WebP de 375 px de ancho (y 750 para pantallas 2x), `loading="lazy"` salvo la primera; `alt` que dice qué enseña ("Inicio de Stockpot: lo que comes hoy y lo que caduca pronto").
- **Dibujos estilo doodle:** SVG propios de trazo, como hechos a mano (`stroke-linecap: round`), con rellenos planos de la paleta de marca (D-59), `aria-hidden`, al lado de cada iPhone.
- **Animación (D-71, excepción a D-56 solo aquí):**
  - cada dibujo **se traza solo** (`stroke-dasharray` + `stroke-dashoffset`, unos 800 ms) la primera vez que entra en pantalla; los rellenos aparecen con `opacity` al final; sin bucles;
  - **narrativa con scroll desde 48em:** el iPhone fijo del centro (arriba); al llegar a cada paso (la mitad a la vista), su captura aparece encima de la anterior (`opacity`, 300 ms) y su dibujo, al otro lado; en el móvil, cada paso lleva su iPhone, que aparece (`opacity` + `translateY` de 24 px, 300 ms) al entrar;
  - **paso 2, zoom a la notificación (móvil):** el iPhone va dentro de una caja con `overflow: hidden`; medio segundo después de aparecer, `scale(1.8)` con `transform-origin` arriba en el centro, cae la notificación (una tarjeta con el icono, "STOCKPOT · AHORA", "Las espinacas caducan hoy" y "¿Una crema para cenar?", que baja con `translateY` y `opacity`, 350 ms, `--curva-salida`) y vuelve a `scale(1)`; unos 3,4 s en total, con `--curva-suave`; en el ordenador, la notificación baja en el iPhone fijo al llegar al paso 2, sin zoom;
  - con `animation-timeline: view()` donde lo haya (Safari 26) y, si no, un IntersectionObserver que añade la clase `--visto`; sin paquetes;
    *paso 3 (aprobado por el autor al cerrar D-74, 2026-12-06): solo el IntersectionObserver, que pone `.visto` una vez; `view()` ataría la animación al scroll y aquí cada una pasa una vez (ARQUITECTURA §10, fase 24);*
  - con "Reducir movimiento", todo sale ya dibujado y en su sitio, sin zoom y con la notificación ya encima.
- **El ayudante del paso 3:** un blob con ojos (como los avatares de D-52), relleno verde, con gorro de cocinero, mofletes coral y una cuchara; en un bocadillo, "¡Con lo que tienes sale una crema!" (texto del SVG, decorativo: el párrafo del paso dice lo mismo).
- **Paso 4, la semana:** el dibujo es un calendario grande (L a D, comida y cena, un plato en cada hueco) con la lista como un pósit pequeño en la esquina; la captura es Semana, y la lista solo asoma en una etiqueta pequeña ("Lista de la compra · 4").
- **Los pasos** son una lista ordenada (`<ol>`); su número va grande, en Fraunces y `--color-tinte` (decorativo: el `<ol>` ya numera).
- **Instalar:** dos botones (`aria-pressed`) con iPhone (iOS) y Android; sale marcado el del móvil con el que entras (por el `userAgent`; en el ordenador, iPhone) y el otro queda a un toque.
- **Títulos** (`h1`–`h3`) con `--color-texto`, que se lean en claro y en oscuro.
- **Textos cercanos, con ejemplos de casa** (aprobados en la segunda vista previa): paso 2 "¿Esas espinacas del fondo? Te avisa a tiempo, para que acaben en el plato y no en la basura."; paso 3 "Abres la nevera y no se te ocurre nada: el Ayudante mira lo que hay y te propone un plato."; paso 4, "Planifica la semana": "Decide qué coméis cada día y Stockpot apunta en la lista lo que falta."

#### P-17 · Invitar / unirse — `/hogar/invitar` · `/hogar/unirse` · E-2
```
INVITAR                             UNIRSE
┌──────────────────────────────┐   ┌──────────────────────────────┐
│  ‹ Hogar        Invitar       │   │  ‹ Hogar     Unirse a una casa│
│  Dale este código a quien     │   │  Código de invitación         │
│  viva contigo. Caduca en 48 h │   │  [K7M2-QX9P______________]    │
│  y solo sirve una vez.        │   │ ┌──────────────────────────┐ │
│                               │   │ │ ! Tu casa actual y todo  │ │
│      K 7 M 2 - Q X 9 P        │   │ │ su contenido se borrarán │ │
│                               │   │ │ porque te quedarías fuera│ │
│  [   Copiar código   ]        │   │ │ y no queda nadie en ella.│ │
│  [ Compartir… ]°              │   │ └──────────────────────────┘ │
│                               │   │ [      Unirme       ]        │
└──────────────────────────────┘   └──────────────────────────────┘
```
"Compartir…" usa `navigator.share()` si existe.

#### P-18 · Privacidad — `/privacidad` · E-3
Texto: qué datos se guardan y dónde (Neon y Render), que **las fotos de los tickets se envían a Anthropic** para leerlas y no se guardan, que **los mensajes del Ayudante** (y lo que lee de tu inventario, tus recetas y tu plan) también se envían a Anthropic y la conversación se guarda 30 días, solo la ve quien la escribe y se borra con "Nueva conversación" o al borrar la cuenta (D-51), que **los correos** (recuperar la contraseña, cambiar el email) se envían con **Resend**, que recibe tu email y el texto del correo (D-53), la cuota de IA, cómo borrar la cuenta y el contacto. Se puede abrir sin sesión. **Fase 20 (D-67):** si conectas un calendario, se guarda su dirección privada **cifrada** (nunca se enseña ni se escribe en los registros), el servidor la lee directamente de Google (como mucho cada 30 minutos, al abrir Semana) y solo se guardan los títulos de las citas que caen en la hora de la comida o de la cena, como nota de "Fuera de casa"; "Quitar el calendario" la borra.
**D-82:** arriba del todo, antes del primer apartado, una tarjeta "Estadísticas de uso" con un interruptor (`<input type="checkbox" role="switch">`, se guarda al tocarlo, sin botón): "Contar mis visitas con Google Analytics", y debajo, tenue, "Ahora: sí" o "Ahora: no" (o "Aún no has contestado"). Al apagarlo se borran sus cookies y deja de medirse al momento. Más abajo, el apartado "Estadísticas de uso": qué se mide (las pantallas que se abren, cuánto tiempo, y si se crea la cuenta, se escanea un ticket, se escribe al Ayudante o se cocina una receta) y qué no (ni tus productos, ni tus recetas, ni lo que escribes), que Google está en EE. UU., cuánto se guarda y que solo se mide si aceptas. La frase "ni estadísticas de uso" se corrige.

**D-84:** el texto completo del RGPD: quién es el responsable (Alvaro Almecija) y su contacto (`hola@stockpot.es`, en vez del perfil de GitHub), la base legal de cada uso, cuánto se guarda cada cosa, los derechos y cómo pedirlos, la reclamación ante la AEPD, las transferencias a EE. UU. (Anthropic, Resend, Google) y la edad mínima (14 años). "Dónde están" pasa del servidor de Render al de clouding.io en España. Enlace a P-39 al final.

#### P-39 · Condiciones — `/condiciones` · E-3 (D-84)
Pública y sin llamadas a la API, como P-18. Arriba, el **aviso legal**: quién está detrás (Alvaro Almecija, proyecto personal y gratuito) y cómo contactar (`hola@stockpot.es`). Luego las **condiciones de uso**: qué es Stockpot, que es gratis y puede cambiar o cerrar, el uso razonable (cuotas de la IA), que las caducidades y las recetas de la IA son orientativas y **no tienen en cuenta alergias ni intolerancias**, la cuenta y la casa compartida, y la ley española. Enlace a P-18 al final. Se llega desde la casilla de P-02 y desde Perfil.

#### P-19 · No existe — cualquier ruta desconocida · E-1/E-3
`EstadoVacio` centrado: "Esta pantalla no existe" + `[Ir al inventario]°`. Igual para los parámetros no válidos ("Día no válido", "Este producto ya no existe").

---

## 5. Navegación y rutas

### 5.1 Pestañas
**Inventario** (`/`), **Recetas** (`/recetas`), **Semana** (`/semana`) y **Ayudante** (`/ayudante`, fase 8, D-51); en la fase 12, **Lista** (`/lista`, D-54) detrás de Inventario. **Ajustes ya no es una pestaña:** pasa a Perfil, que se abre con el avatar de la cabecera (D-52). Barra inferior en el móvil y lateral desde 48em (D-27). **Desde D-59:** en el móvil, una barra flotante con Inventario, Lista, Recetas y Semana (la activa, una pastilla marino que crece y muestra su nombre; las demás, solo el icono) y el Ayudante aparte, como botón redondo de 60 px a la derecha. **Desde D-62 (fase 15):** seis pestañas dentro de la píldora: **Inicio** (`/`, P-32), **Inventario** (`/inventario`), **Lista**, **Recetas**, **Semana** y **Ayudante**, sin botón aparte. La activa enseña su nombre solo desde 390 px (24.375em); por debajo, las seis son iconos iguales (unos 53 px a 375 px) y la activa se distingue por la pastilla, con el nombre en la página para el lector. **Fondo (2026-11-28, opción A del autor):** el hueco alrededor de la píldora lleva `--color-fondo`, igual que el pie: si era transparente, la página se veía por detrás, entre el pie y la píldora y a sus lados (se probaron también un degradado y un cristal esmerilado).

### 5.2 Rutas (History API: URLs normales, sin `#`)

Express devuelve `index.html` para cualquier ruta que no sea `/api/*` ni un archivo, y el Service Worker hace lo mismo sin red. `router.js` valida **cada parámetro** antes de pintar (SEC-06).

| Ruta | Pantalla | Pestaña activa | Validación del parámetro | "Atrás" por defecto |
|---|---|---|---|---|
| `/entrar`, `/registro` | P-01, P-02 | — | `?volver=` solo si empieza por `/` y no por `//` (contra redirecciones abiertas) | — |
| `/bienvenida` | P-03 | — | — | — |
| `/` | P-32 (desde la fase 15, D-62; antes P-04) | Inicio | — | — |
| `/inventario` | P-04 (fase 15, D-62) | Inventario | `?ubicacion` (repetible) ∈ `UBICACIONES`, las demás no cuentan; `?filtro` = `pronto` o nada (D-61) | — |
| `/producto/nuevo` | P-05 | Inventario | `?ubicacion` ∈ `UBICACIONES` o nada | `/` |
| `/producto/:id` | P-05 | Inventario | `id` entero > 0 | `/` |
| `/tupper/nuevo` | P-06 | Inventario | igual que producto | `/` |
| `/tupper/:id` | P-07 | Inventario | `id` entero > 0 | `/` |
| `/ticket` | P-08 | Inventario | — | `/` |
| `/lista` | P-30 | Lista | — | — |
| `/recetas` | P-09 | Recetas | `?filtro=favoritas\|puedo\|ayudante` y `?orden=rapidas\|az` (D-63); lo que no vale, como si no viniera | — |
| `/receta/nueva` | P-20 | Recetas | — (va antes que `/receta/:id`) | `/recetas` |
| `/receta/:id` | P-11 | Recetas | `id` entero > 0 | `/recetas` |
| `/receta/:id/editar` | P-20 | Recetas | `id` entero > 0 | `/receta/:id` |
| `/receta/:id/cocinando` | P-31 | Recetas | `id` entero > 0; `?raciones` entero de 1 a 20 o nada (D-61) | `/receta/:id` |
| `/cocinar` | P-12 | Recetas | `?receta` entero > 0; `?raciones` entero de 1 a 20 o nada (D-61) | `/receta/:id` |
| `/semana` | P-13 | Semana | — (la semana de hoy) | — |
| `/semana/:lunes` | P-13 | Semana | `lunes`: fecha ISO, lunes, dentro del margen de un año (D-50) | — |
| `/plan/:fecha` | P-15 | Semana | `fecha`: fecha ISO dentro del margen | `/semana/:lunes` de esa fecha |
| `/plan/:fecha/:tipo` | P-14 | Semana | `fecha` igual, `tipo` ∈ `TIPOS_COMIDA` | `/semana/:lunes` de esa fecha |
| `/ayudante` | P-21 | Ayudante | — | — |
| `/temporada` | P-33 (fase 19, D-66); las cuatro, sin pestaña (pantallas de detalle: en el móvil se oculta la barra, como Receta) | Inicio | — | `/` |
| `/temporada/productos` | P-34 | Inicio | — | `/temporada` |
| `/temporada/recetas` | P-35 | Inicio | — | `/temporada` |
| `/temporada/recetas/:clave` | P-35 | Inicio | `clave`: una de las recetas típicas de `temporada.js`; si no, P-19 | `/temporada/recetas` |
| `/perfil` | P-16 | — (el avatar de la cabecera, D-52) | — | `/` |
| `/perfil/datos` | P-22 | — | — | `/perfil` |
| `/perfil/seguridad` | P-23 | — | — | `/perfil` |
| `/perfil/hogar` | P-24 | — | — | `/perfil` |
| `/perfil/avisos` | P-25 | — | — | `/perfil` |
| `/perfil/ia` | P-26 | — | — | `/perfil` |
| `/ajustes` | Lleva a `/perfil` (`reemplazar`): avisos y enlaces antiguos (D-52) | — | — | — |
| `/hogar/invitar`, `/hogar/unirse` | P-17 | — | `?codigo` opcional, formato del código | `/perfil/hogar` |
| `/cuenta/borrar` | Borrar cuenta (fase 2): aviso de lo que se borra + contraseña | — | — | `/perfil/seguridad` |
| `/privacidad` | P-18 | — | — | página anterior o `/` |
| `/condiciones` | P-39 | — | — | página anterior o `/` |
| `/recuperar` | P-27 | — (pública) | — | `/entrar` |
| `/restablecer#t=…` | P-28 | — (pública) | el token (`#t=`): 43 caracteres base64url; si no, "Este enlace ya no sirve" | `/entrar` |
| `/confirmar-email#t=…` | P-29 | — (pública) | igual que `/restablecer` | `/` |
| otra | P-19 | — | — | `/` |

### 5.3 Reglas de navegación
- **Enlaces internos:** `router.js` intercepta los clics en `<a href="/…">` del propio origen y usa `history.pushState`. Los enlaces se pueden abrir en otra pestaña y el gesto de volver de iOS funciona.
- **Atrás (la flecha y el gesto de deslizar):** cada entrada del historial que crea la app lleva `profundidad` (cuántas pantallas de la app hay detrás); al pasar de una pantalla pública (Entrar, Crear cuenta) a la app, empieza en 0, así Atrás nunca te devuelve a Entrar con la sesión abierta (2026-11-18). Si la profundidad es mayor que 0, `history.back()`; si se ha llegado desde un aviso o un enlace directo (no hay anterior), va a la ruta "Atrás por defecto" de la tabla. Así nunca se sale de la app al pulsarlo.
- **Tras guardar** (equivale a `router.back()` + `Alert` en Expo): se vuelve a la pantalla anterior con un **mensaje de éxito** pasado en `history.state`, que la pantalla de destino muestra como `Aviso` `--exito` ("Ticket guardado. Se han añadido 5 productos al inventario."). Se usa `history.replaceState`, para que "Atrás" no lleve de nuevo al formulario.
- **Sin sesión:** cualquier ruta privada → `/entrar?volver=/tupper/12` → al entrar, a la ruta original.
- **Cambio de pantalla:** foco a `<main>`, `document.title` actualizado y scroll arriba (salvo al volver atrás, que restaura la posición).

### 5.4 Qué pantalla abre cada notificación

| Aviso | Título | URL (`navigate`) | Pantalla |
|---|---|---|---|
| Tupper | "Tu tupper de Cocido caduca pronto" | `/tupper/12` | P-07, con "Marcar como consumido" como acción principal |
| Plan | "Mañana comes lentejas y cenas tortilla" | `/plan/2026-11-24` | P-15, con lo que tienes y lo que te falta |
| Prueba | "Los avisos funcionan" | `/perfil/avisos` (D-52) | P-25 |

---

## 6. Diseño responsive (mobile-first)

### 6.1 Puntos de corte

| Ancho | Navegación | Layout | Por qué este punto |
|---|---|---|---|
| **< 48em** (< 816 px con letra por defecto, 1em = 17 px) | Barra inferior; oculta en las páginas secundarias | Columna a todo el ancho con 16 px de margen | Todos los iPhone en vertical |
| **≥ 48em** | Barra lateral de 88 px, siempre visible | Columna de 640 px centrada en el espacio restante | 640 de columna + 88 de barra + 2 × 16 de margen = 760 px: a partir de ahí cabe la barra sin estrechar la columna. Incluye el iPad y el iPhone grande en horizontal, donde la barra lateral ahorra altura |
| **Altura < 30em** (horizontal) | La de su ancho | El pie deja de ser fijo y va al final del contenido | En horizontal un pie fijo taparía media pantalla |

El código CSS es *mobile-first*: los estilos base son los del móvil y `@media (min-width: 48em)` añade la barra lateral. No hace falta un tercer punto: la columna ya está limitada a 640 px.

### 6.2 Cómo cambia cada zona

| Zona | Móvil | ≥ 48em |
|---|---|---|
| Navegación | `position: fixed; bottom: 0`, 4 columnas iguales, icono encima del texto | Columna izquierda fija, icono encima del texto, `aria-current` con una barrita a la izquierda |
| Cabecera | Pegada arriba; título centrado en las secundarias, a la izquierda en las pestañas | Igual, alineada con la columna |
| Pie | `position: sticky; bottom: 0` por encima de la navegación (en las pestañas) o del borde inferior | Pegado abajo dentro de la columna de 640 |
| Listas (inventario) | De borde a borde (`--sin-margen`) | Dentro de la columna, con borde y radio |
| `<dialog>` | Ancho completo menos 16 px por lado, abajo (como una hoja de iOS) | 440 px centrado |

### 6.3 Ancho máximo
`.pantalla__contenido`, `.pie__interior` y `.cabecera__interior` tienen `max-width: var(--ancho-maximo); margin-inline: auto`. `--ancho-maximo` es 640 px y, desde 64em, 800 px (fase 13: con 640 se veía una columna estrecha en un ordenador). Nada usa anchos fijos de pantalla: `flex`, `gap` y porcentajes, como en Expo.

### 6.4 Zonas seguras del iPhone
- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`. `viewport-fit=cover` hace que la página ocupe también las zonas de la isla y del indicador de inicio, y los `env(safe-area-inset-*)` dejan de ser 0 (**[sin verificar]** en documentación oficial: MDN no lo menciona en la página de `env()`; fase 3).
- **Arriba:** `.cabecera { padding-top: env(safe-area-inset-top, 0px) }` (solo importa en la PWA instalada, sin barra de Safari).
- **Abajo:**
  - la navegación inferior lleva `padding-bottom: env(safe-area-inset-bottom, 0px)`;
  - en las páginas secundarias, el pie lleva `padding-bottom: max(var(--espacio-l), env(safe-area-inset-bottom))`, como `Math.max(insets.bottom, ESPACIO.l)`.
- **Lados (iPhone en horizontal):** `padding-inline` con `env(safe-area-inset-left/right)` en la cabecera, la navegación y el pie.
- **El teclado del iPhone** sobre un pie *sticky*: comprobado en el iPhone (fases 5 y 3, 2026-11-11/12): no tapa los campos, así que no hace falta el plan B. Plan B, por si cambia: ocultar el pie mientras haya un campo enfocado y mostrar el botón al final del formulario.

---

## 7. Flujos de UX paso a paso

### 7.1 Escanear ticket → revisar → guardar
1. **Inventario** → "+ Producto" → "Escanear ticket" → `/ticket`.
2. **Primera vez** (`avisoIaAceptado = false`): al entrar se abre una **ventana** (D-57, `avisoPrivacidad.js`) "Antes de escanear" con "La foto o el PDF del ticket se envía a Anthropic (Claude) para leer los productos. No la guardamos. Te recomendamos recortar la foto para que solo salga la lista de productos." + `‹Leer la política de privacidad›` (abre `/privacidad`) + `[Ahora no]` `[Aceptar]` → `POST /api/ia/aviso-aceptado`. Con "Ahora no", la pantalla dice "Para escanear tickets con la IA tienes que aceptar antes el aviso de privacidad." y el pie `[Ver el aviso]`. Sin aceptar no se puede elegir el ticket.
3. **Elegir:** muestra "Te quedan N de 10 consultas de IA hoy". Si es 0, el botón queda deshabilitado con el motivo "Has usado tus 10 consultas de hoy. Vuelve mañana."
   - Un solo botón, "Elegir el ticket", que abre un `<input type="file" accept="image/*,application/pdf">` **sin `capture`** (R-08: `capture` no funciona en todos los navegadores y, si funciona, solo abre la cámara). En iOS el propio menú del sistema ofrece hacer una foto, la fototeca o un archivo (comprobado en el iPhone el 2026-11-11).
4. **Preparar** (`web/js/archivoTicket.js`): si es una foto, se reduce en el navegador con `<canvas>` (lado mayor 2000 px, JPEG al 0,8; comprobado en el iPhone el 2026-11-11 que Claude la lee bien) para no pasar de los 5 MB. Si es un PDF de más de 20 MB (D-47) → "El PDF es demasiado grande (máximo 20 MB)." sin llamar al servidor.
5. **Leyendo:** `EstadoCarga` a pantalla completa "Leyendo el ticket…" / "Puede tardar unos segundos." Claude espera como mucho 60 s y `api.js` 75 s (D-47): si se pasa, error reintentable.
6. **Error** (en la misma pantalla de elegir): `Aviso` "No se ha podido leer el ticket" + el mensaje del servidor (los de `ticket.ts`/`claude.ts`) + `[Reintentar con el mismo ticket]` si es reintentable. El archivo se guarda en memoria para reintentar sin repetir la foto.
7. **Revisar:** una `LineaTicket` por producto. La ubicación viene del diccionario si la conoce y si no de Claude; **solo se propone si hay una**; con varias, la línea pregunta (§7.2). Cualquier cambio desconfirma la línea. El pie dice "Faltan N por confirmar" (deshabilitado con el motivo) → "Guardar N productos".
8. **Guardando:** botón "Guardando…" → `POST /api/productos/lote` con su `clave`.
9. **Éxito:** vuelve a Inventario con "✓ Ticket guardado. Se han añadido N productos al inventario."
10. **Fallo:** `Aviso` "No se ha guardado nada. Ha fallado el guardado. Inténtalo de nuevo." + `[Reintentar]` con **la misma `clave`**: si el primer intento sí llegó a guardarse, no se duplica.
11. **Todas las líneas eliminadas:** `EstadoVacio` "No queda ningún producto" + `[Escanear otro ticket]°`.

### 7.2 Preguntar la ubicación
1. En `FormularioProducto` (o `LineaTicket`), cada cambio del nombre recalcula `ubicacionesPosibles(nombre)`.
2. **Una posible** → se marca sola (se puede cambiar). **Ninguna** → la de la pestaña desde la que se abrió. **Varias y es un alta** → ninguna marcada; aparece el recuadro "¿Dónde lo guardas? «Pechuga de pollo» puede ir en Nevera o Congelador." y esas opciones se resaltan.
3. El recuadro tiene `role="status"`, así que se anuncia **una vez** cuando aparece, no con cada letra (la región ya está en el DOM y solo cambia su contenido cuando cambia la pregunta).
4. **Si se pulsa Guardar sin elegir:** "✗ Elige dónde guardas «Pechuga de pollo»." bajo el selector y el foco va al primer chip recomendado.
5. **Al editar** no se pregunta (ya tiene ubicación), como en Expo.

### 7.3 Escribir una receta → ver qué me falta → "La he cocinado" (fase 6, sin IA, D-48)
1. **Recetas** → `[+ Receta]` → **P-20**: nombre, raciones (opcional), filas de ingredientes y pasos (uno por línea). Errores por campo con `validarReceta()`.
2. **Guardar** → `POST /api/recetas` → reemplaza el formulario por `/receta/:id` con "✓ Receta guardada." (Editar: `PUT`, "✓ Cambios guardados.")
3. **Receta (P-11)** → `VistaReceta`: "Para 4 personas · Te faltan 2 ingredientes", y cada ingrediente con "✓ Tienes…", "Solo tienes…", "Tienes «X» en otra unidad: revísalo.", "Tienes el tupper «…»" o "✗ Te falta", calculado **en el momento** con el inventario y los tuppers recién pedidos.
4. Las recetas son del hogar: se ven también desde el otro móvil de la casa. (Las propuestas por la IA llegan en la fase 8.)
5. `[La he cocinado]` → `/cocinar?…`: una `FilaCocinar` por ingrediente, con la propuesta automática (`cantidadPropuesta()`): el producto que antes caduca, la cantidad convertida a su unidad y "Quedarán 200 g." / "«Leche» quedará agotado." Si las unidades no cuadran, campo vacío y la pregunta "¿Cuánto has gastado?". Los tuppers aparecen como casilla "Marcar el tupper «Lentejas» como consumido". "No descontar" deja la fila tenue. Lo que no está en el inventario: "No está en tu inventario: no se descuenta nada."
6. **El pie** dice "Revisa N ingredientes" (deshabilitado con el motivo) o `[Descontar del inventario]`.
7. **Guardando:** "Actualizando…" → `POST /api/cocinar` (con `clave`).
8. **Éxito:** vuelve a la receta con "✓ ¡Que aproveche! Inventario actualizado. Se han agotado: Leche, Huevos."
9. **409** (alguien de la casa gastó algo): `Aviso` "Alguien de tu casa ha cambiado el inventario. Revisa las cantidades." → se recargan las filas con el inventario nuevo y se mantiene lo que el usuario ya había decidido cuando sigue siendo válido.
10. **Otro fallo:** "No se ha descontado nada. Ha fallado la actualización del inventario. Inténtalo de nuevo." + `[Reintentar]`.

### 7.4 Tupper → aviso → "Marcar como consumido"
1. Inventario → `[+ Tupper]°` → `/tupper/nuevo`: nombre, ubicación y días (3 por defecto).
2. **Vista previa** en directo: "Fecha límite: 22/10/2026 · Te avisaremos el 21/10/2026 a las 10:00." Si el límite es mañana: "Como el límite es mañana, el aviso llegará en unos minutos." (en Expo eran segundos; aquí ≤ 5 min, DIF-02).
3. **Si este dispositivo no tiene los avisos activos:** aviso con `‹Activar avisos›` (va a Perfil › Avisos, §7.6).
4. `[Guardar tupper]` → "Guardando…" → vuelve a Inventario con "✓ Tupper guardado." Si `avisoActivo = false`: "Tupper guardado sin aviso: nadie de tu casa tiene los avisos activados." (como el `Alert` de Expo).
5. **El día anterior, entre las 10:00 y las 10:05:** llega "Tu tupper de Cocido caduca pronto" / "Cómetelo antes del 22/10/2026. Toca para marcarlo como consumido." a todos los dispositivos de la casa.
6. **Toque** → la PWA se abre en `/tupper/12` → ficha con "Caduca mañana" → `[Marcar como consumido]` → "Guardando…" → vuelve a Inventario con "✓ Cocido marcado como consumido."
7. **Si otra persona ya lo consumió:** la ficha muestra "✓ Consumido" sin botón.

### 7.5 Planificar → aviso → "¿Tienes todo?" (fase 7, D-50)
1. **Semana** (`/semana`, la de hoy; ‹ › para cambiar) → hueco "Martes 24 · Cena" → `/plan/2026-11-24/cena`.
2. Elige "Una receta guardada" y pulsa una, o "Escribir un plato" ("Lentejas con chorizo"), o "Fuera de casa" (con una nota, si quiere: "Comida aniversario"); si quiere, el grupo de alimentos → `[Guardar]` → "Guardando…" → vuelve a esa semana con el hueco relleno y el equilibrio recalculado.
3. **Si este dispositivo no tiene avisos:** "Plan guardado. Activa los avisos en Perfil › Avisos para que te lo recordemos la noche antes."
4. **El lunes 23 a las 21:00** (hora de Perfil › Avisos; ≤ 5 min tarde): "Mañana cenas tortilla de patatas" / "¿Tienes todos los ingredientes? Toca para comprobarlo." Solo una vez; "fuera de casa" no avisa.
5. **Toque** → `/plan/2026-11-24` → título "Mañana (martes 24)" → por cada plato: receta con "Tienes todo" / "Te faltan 2 ingredientes" y la lista con ✓/✗; o, si es un plato escrito a mano, "Esto es lo que hay en casa para este plato:" + ✓ o "✗ No hay nada para este plato en el inventario."
6. **Nada planificado** (por ejemplo, alguien vació el hueco o borró la receta): "Nada planificado · No hay comida ni cena para el martes 24." + `[Planificar comida]°`.

### 7.6 Primer uso: cuenta, instalación y permiso de avisos
1. **Abrir la URL en Safari** → `/entrar`. Sin cuenta → `‹Créala›` → `/registro` → `[Crear cuenta]` → el servidor crea la cuenta, la casa "Casa de {nombre}" y la sesión → `/bienvenida`.
2. **Paso 1, este eres tú (D-56):** tu avatar nace (una ruleta de avatares que se para en el tuyo) · `‹Otro avatar›`.
3. **Paso 2, tu casa:** nombre editable · `‹Tengo un código›` → `/hogar/unirse` · `‹Invitar más tarde›`.
4. **Paso 3, instalar** (solo si **no** está en modo `standalone`):
   - **iPhone/iPad (Safari):** "Para recibir avisos en el iPhone tienes que añadir la app a la pantalla de inicio: 1. Pulsa Compartir [icono]. 2. Elige «Añadir a pantalla de inicio». 3. Abre Stockpot desde el icono nuevo." **[sin verificar]** los nombres exactos de los menús en el iOS actual (fase 3). Safari no tiene un botón de instalar que se pueda programar.
   - **Chrome/Edge (PC, Android):** botón `[Instalar la app]` si llega el evento `beforeinstallprompt` (**[sin verificar]**, fase 3). Si no, se explica que se puede instalar desde el menú del navegador.
   - **Ya instalada:** se salta el paso.
5. **Paso 4, avisos** (solo dentro de la PWA instalada o en navegadores con `PushManager`):
   - Texto: "Te avisaremos el día antes de que caduque un tupper (a las 10:00) y la noche antes de lo que tengas planificado (a las 21:00)."
   - `[Activar avisos]` → **en ese mismo toque**, `Notification.requestPermission()` (R-02) → el sistema pregunta → si se acepta: suscripción + `POST /api/push/suscripciones` + "✓ Avisos activados" + `‹Enviar un aviso de prueba›`.
   - **Si se rechaza:** "No pasa nada: puedes activarlos más tarde desde Perfil › Avisos." Si el permiso queda bloqueado, Perfil › Avisos explica cómo desbloquearlo en el sistema.
   - **No compatible:** "Este navegador no puede recibir avisos."
6. **`‹Saltar›`** en cualquier paso → Inventario. Lo pendiente se recuerda con un aviso *info* en Perfil › Avisos, no con ventanas emergentes.
7. **Un dispositivo nuevo de la misma persona** (por ejemplo, el PC): tras entrar, Perfil › Avisos muestra el estado de los avisos **de ese dispositivo**.

### 7.7 Preguntar al Ayudante → tarjeta → guardar (fase 8, D-51)
1. **Ayudante** (`/ayudante`) → la primera vez, la ventana del aviso de privacidad (D-57) → `[Aceptar]` (con "Ahora no", el pie dice `[Ver el aviso]`).
2. Escribe "Rellena las cenas de esta semana" → Enviar → aparece su mensaje y, debajo, "Mirando tu semana…", "Mirando tu inventario…" mientras el ayudante usa las herramientas.
3. La respuesta llega a trozos y termina con una `TarjetaHuecos`: los días que faltan, con grupos distintos, lo que caduca antes primero y nunca un hueco "fuera de casa".
4. Desmarca uno → `[Añadir 3 al cuadrante]` → "Guardando…" → "✓ Añadidos 3 huecos" + `‹Ver la semana›` (→ P-13, con el equilibrio recalculado).
5. Si mientras tanto alguien de la casa marcó uno de esos huecos como "fuera de casa", se salta y la tarjeta lo dice: "Añadidos 2 huecos. El jueves 26 ya no se podía: fuera de casa."
6. **Al recargar** o desde otro dispositivo de la misma persona, la conversación y el estado de las tarjetas siguen ahí; otra persona de la casa ve **su** conversación, no esta.

---

## 8. Estados de cada pantalla

Comunes a todas:
- **Sin conexión con copia:** `FranjaConexion` "Sin conexión · datos de las HH:MM" + los botones que escriben con `aria-disabled` y el motivo "Necesitas conexión para guardar".
- **Sin conexión sin copia:** `EstadoVacio` "Sin conexión" / "Conéctate a internet para ver esta pantalla por primera vez." + `[Reintentar]°`.
- **Servidor despertando** (> 3 s sin respuesta): bajo el indicador, "Despertando el servidor… puede tardar un minuto."
- **Sesión caducada (401):** a `/entrar?volver=…` con "Tu sesión ha caducado. Vuelve a entrar."

| Pantalla | Cargando | Vacío | Error (+ acción) | Guardando → fallo al guardar | Con datos |
|---|---|---|---|---|---|
| Entrar / Registro | — | — | "Email o contraseña incorrectos." · "Ya existe una cuenta con ese email." · "Demasiados intentos. Espera unos minutos." | "Entrando…" / "Creando cuenta…" → "No se ha podido conectar. Inténtalo de nuevo." | Formulario |
| Inventario | "Cargando inventario…" | "{Nevera} vacía" / "Añade lo que tienes a mano o escanea el ticket desde «+ Producto»." + `[Añadir producto]°` | "No se ha podido cargar el inventario." + `[Reintentar]` | — | Tuppers + productos por caducidad |
| Nuevo/editar producto | (editar) "Cargando…" | (editar, no existe) "Este producto ya no existe" / "Puede que se haya borrado o agotado." + `[Volver]°` | Errores por campo (los de `FormularioProducto`) | "Guardando…" → "No se ha podido guardar el producto. Inténtalo de nuevo." · Mover: el botón del destino con "Moviendo…" · Borrar: confirmación → "No se ha podido borrar." | Formulario |
| Nuevo tupper | — | — | "Escribe qué hay en el tupper (ej. Cocido)." · "Debe ser un número entero entre 1 y 365." | "Guardando…" → "No se ha podido guardar el tupper. Inténtalo de nuevo." | Formulario + vista previa |
| Tupper | "Cargando…" | "Este tupper ya no existe" + `[Volver]°` | "No se ha podido cargar el tupper." + `[Reintentar]` | "Guardando…" → "No se ha podido marcar como consumido. Inténtalo de nuevo." | Ficha |
| Ticket | Aviso de privacidad / "Leyendo el ticket…" | Todas eliminadas: "No queda ningún producto" + `[Escanear otro ticket]°` | Mensajes de `ticket.ts` y `claude.ts` + `[Reintentar con el mismo ticket]` si es reintentable · "Sin permiso para usar la cámara…" **[sin verificar]** cómo se detecta en la web (fase 5) | "Guardando…" → "No se ha guardado nada…" + `[Reintentar]` | Lista de revisión |
| Recetas | "Cargando…" | "Aún no tienes recetas" / "Escribe las que cocinas a menudo y Stockpot te dirá qué te falta antes de ponerte." + `[+ Receta]` | "No se han podido cargar las recetas." + `[Reintentar]` | — | Lista de recetas |
| Receta | "Cargando…" | "Esta receta ya no existe" + `[Volver]°` | "No se ha podido abrir la receta." + `[Reintentar]` | Borrar: confirmación → "No se ha podido borrar la receta." | `VistaReceta` |
| Nueva / editar receta | Al editar: "Cargando…" | — | Por campo (`validarReceta()`) · "No se ha guardado. Ha fallado el guardado de la receta. Inténtalo de nuevo." | "Guardando…" | `FormularioReceta` |
| La he cocinado | "Preparando el descuento…" | "Esta receta ya no está disponible" + `[Volver]°` | Errores por fila · 409 "Alguien de tu casa ha cambiado el inventario…" | "Actualizando…" → "No se ha descontado nada…" + `[Reintentar]` | Filas |
| Semana | "Cargando el plan…" | No existe: los 7 días siempre se ven, con "+ Añadir" · Fecha mala: "Semana no válida" + `‹Ir a esta semana›` | "No se ha podido cargar el plan." + `[Reintentar]` | — | Cuadrante + equilibrio |
| Planificar hueco | Recetas: indicador en línea | "Aún no tienes recetas guardadas." + `‹Escribir una›` · Parámetro malo: "Hueco no válido" | — | "Guardando…" → "No se ha guardado. Ha fallado el cambio en el plan. Inténtalo de nuevo." | Formulario + recetas |
| Plan del día | "Comprobando ingredientes…" | "Nada planificado" + `[Planificar comida]°` · Fecha mala: "Día no válido" | `[Reintentar]` | — | Platos con ✓/✗ |
| Ayudante | "Cargando la conversación…" | "Pregúntame lo que quieras de cocina" + 3 ejemplos · Primera vez: el aviso de privacidad | Cuota: "Has usado los 30 mensajes de hoy. Mañana podrás seguir." · Respuesta cortada: "La respuesta se ha cortado. No se ha gastado el mensaje." + `[Reintentar]` (vuelve a enviar el mismo texto) si es reintentable · Rechazo: "No puedo ayudarte con eso." · Sin conexión: el pie con `aria-disabled` y "Necesitas conexión para hablar con el ayudante" | "Respondiendo…" · Tarjeta: "Guardando…" → "No se ha guardado. Inténtalo de nuevo." · 409: "Esta propuesta ya se había guardado." (y se recarga) | Mensajes y tarjetas |
| Perfil y sus apartados | Cada apartado con su indicador en línea | — | Hora: "Escribe la hora como HH:MM, por ejemplo 21:00." · Avisos: "No se han podido activar los avisos. Inténtalo de nuevo." | "Guardando…" → "Hora guardada: 21:30." / "No se ha podido guardar la hora." | Secciones |
| Invitar / Unirse | "Creando código…" | — | "Ese código no existe o ha caducado." · "Ese código ya se ha usado." | "Uniéndote…" → "No se ha podido unir. Inténtalo de nuevo." | Código / formulario |

**Mientras se guarda en el servidor:**
- solo se bloquea **el botón** de la acción ("Guardando…", con `aria-busy`); la pantalla se sigue viendo;
- los campos del formulario se deshabilitan para que no cambien a mitad;
- si tarda más de 75 s: "El servidor está tardando demasiado." + `[Reintentar]` (con la misma `clave` donde aplique);
- **nunca** se muestra "guardado" hasta que el servidor responde que sí.

---

## 9. Accesibilidad

| Requisito | Cómo se cumple | Cómo se comprueba |
|---|---|---|
| **Contraste AA** | Solo se usan los pares medidos de §2.1 (texto ≥ 4,5:1 en los dos modos, D-45). El texto verde usa `primario-texto`, nunca `primario`. Anillo de foco `primario` sobre `fondo` (≥ 3:1). Los campos y casillas se delimitan con `borde-control` (≥ 3:1); `borde` es solo decorativo | Herramienta de contraste del navegador en las dos combinaciones, en la fase 1 |
| **Zonas táctiles de 44 px** | `--tactil` como `min-height`/`min-width` en botones, filas, pestañas, casillas y enlaces de acción. Chips de 40 px + separación (**[sin verificar]**, §3.2) | Inspector: medir cada elemento pulsable |
| **Foco visible** | `:focus-visible` con 3 px y separación de 2 px en todo; **nunca `outline: none`** sin sustituto. Orden de foco = orden visual. Foco a `<main>` al cambiar de pantalla y de vuelta al botón al cerrar un `<dialog>` | Recorrer cada pantalla solo con el tabulador |
| **Lectores de pantalla** | HTML semántico (`<nav>`, `<main>`, `<header>`, `<h1>`/`<h2>`, `<button>`, `<a>`, `<fieldset>`/`<legend>`, `<ol>` para los pasos); un `<h1>` por pantalla; `aria-current` en la pestaña; `aria-invalid` + `aria-describedby` en los errores; `role="alert"` solo en errores y `role="status"` para cargas y avisos; `aria-busy` al cargar; iconos con `aria-hidden`; filas leídas como un solo elemento ("Leche, Caduca mañana, 1 l") | VoiceOver en el iPhone (rotor por encabezados y controles) en cada fase con pantallas nuevas |
| **Tamaño de texto del usuario** | §2.3: `-apple-system-body` en iOS y `rem` en todo el texto; contenedores sin altura fija, solo `min-height`; textos que saltan de línea; chips con `flex-wrap`; media queries en `em`. **No** se bloquea el zoom (sin `maximum-scale` ni `user-scalable=no`) | Ajustes del iPhone › Tamaño del texto al máximo (y tamaños grandes de accesibilidad): nada se corta ni se solapa |
| **Nada transmitido solo con color** | "✓ Tienes" / "✗ Te falta" / "Solo tienes…"; caducidad con texto ("Caduca mañana"); errores con "✗" y mensaje; pestaña activa en negrita + barrita; chip elegido con fondo relleno y recomendado con borde grueso + texto oculto; tarjetas destacadas con su texto ("· mañana", "✓ …") | Ver la app en escala de grises (filtro del sistema) |
| **Movimiento reducido** | `prefers-reduced-motion`: sin giros ni transiciones, sin View Transitions y el avatar nace directamente (§2.4, D-56) | Activar "Reducir movimiento" en el iPhone |
| **Formularios** | Etiqueta visible y asociada (`<label for>`) en cada campo, también en "Nombre del plato" (en Expo solo tenía `accessibilityLabel`); `autocomplete` correcto (email, contraseñas); `inputmode` adecuado; errores en texto y foco al primero | Rellenar cada formulario con VoiceOver |
| **Idioma** | `<html lang="es">` (la plantilla de Expo tenía `lang="en"`); notificaciones con `lang: "es-ES"` | Inspector |
