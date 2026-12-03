# Pruebas de la Versión 2 en el iPhone (fase 21)

El "Hecho cuando" de las fases 14 a 20 (ARQUITECTURA §10), para probarlo
en el iPhone con la app instalada y **`app-v66` o posterior** (Perfil, abajo).
Marca cada casilla con una `x` (`- [x]`) cuando lo hayas visto funcionar.
Si algo falla, apúntalo debajo de su casilla y lo arreglamos antes de cerrar.

**Resultado (2026-12-03):** el autor probó las fases 14 a 20 en el iPhone
con `app-v66` y dio el "ok" a todas. Versión 2 cerrada.

Lo que ya comprueban las pruebas automáticas (`npm.cmd test`, 341) o la
revisión de la fase 21 va marcado y dice dónde.

> Antes de empezar: cierra la app del todo y ábrela otra vez, para que el
> Service Worker cargue la versión nueva.

## Fase 14 — Usar pronto y modo cocina (D-61)
- [x] Inventario se abre en "Todo", con lo último que ha entrado arriba.
- [x] "Usar pronto · N" enseña lo caducado y lo que caduca en 3 días o menos (productos y tuppers), lo más urgente primero.
- [x] El filtro de "Todo" deja elegir varias ubicaciones (tocando el texto de la casilla), se ve debajo ("Nevera ✗") y se quita de un toque.
- [x] Con una sola ubicación filtrada, "+ Producto" llega con ella elegida.
- [x] "Atrás" desde un producto vuelve a la misma vista y al mismo filtro.
- [x] En una receta, pasar de 2 a 4 raciones dobla las cantidades, y "La he cocinado" descuenta eso.
- [x] El aceite y la sal que no tienes salen en "Despensa: …" y no como "Te falta".
- [x] El modo cocina pasa los pasos de uno en uno, el último lleva a "La he cocinado", "Atrás" vuelve a la receta y **la pantalla no se apaga** mientras está abierto.
- [x] Con "Reducir movimiento" (Ajustes del iPhone › Accesibilidad) no se desliza nada.
- [x] axe sin problemas en claro y oscuro, a 375 px (fase 21).

## Fase 15 — Portada "Hoy" y barra de seis pestañas (D-62)
- [x] Al abrir la app sale Inicio: la comida y la cena de hoy, lo que caduca pronto, el inventario en cifras y lo que falta comprar.
- [x] La cifra de la Nevera abre el inventario filtrado por la Nevera, y el "+" abre Nuevo producto.
- [x] El botón grande "Cocina con lo que caduca" solo sale si algo caduca pronto y deja la pregunta escrita en el Ayudante sin enviarla.
- [x] La barra tiene seis pestañas; se tocan bien con el dedo y no se ve la lista por detrás.
- [x] Un aviso del tupper o del plan sigue abriendo su pantalla.
- [x] axe sin problemas en Inicio e Inventario (fase 21).

## Fase 16 — Recetario con datos y filtros (D-63)
- [x] Una receta nueva a mano, de 20 minutos y "Fácil", se ve así en la lista y en su detalle.
- [x] La estrella la pone en "Favoritas" para toda la casa (míralo con la cuenta de otra persona de tu casa, si la hay).
- [x] "Más rápidas" ordena por el tiempo.
- [x] "Puedo hacerla ya" solo enseña las recetas en las que tienes todo, y cambia al gastar un ingrediente.
- [x] "Del Ayudante" enseña las guardadas desde una tarjeta del chat.
- [x] Las recetas de antes siguen abriéndose, sin tiempo ni dificultad.

## Fase 17 — Ayudante con contexto (D-64) · gasta IA
- [x] La cabecera del Ayudante dice cuántos ingredientes hay y qué caduca, sin gastar nada.
- [x] Una pregunta rápida se envía y gasta un mensaje de la cuota (Perfil › Inteligencia artificial).
- [x] La tarjeta de receta enseña "40 min · Fácil" y "Tienes los N ingredientes"; guardada, la receta lleva el tiempo y la dificultad.
- [x] "Cocinar esta" guarda la receta y abre el modo cocina.
- [x] La conversación que tenías de antes sigue respondiendo.

## Fase 18 — Categorías y dibujos (D-65)
- [x] Al escribir "Espinacas" en Nuevo producto se marca Verduras; un nombre que ya usasteis recuerda su categoría.
- [x] El filtro "Carne" solo enseña carne, y se combina con la ubicación y con "Usar pronto".
- [x] La Lista de la compra sale agrupada por categoría, con su dibujo.
- [x] Todos los productos que ya tenías tienen categoría (ninguno raro en "Otros" que no debiera).
- [x] Un ticket guarda sus productos con categoría (gasta IA).
- [x] Los dibujos se ven bien en claro y en oscuro, y VoiceOver no los lee.

## Fase 19 — Productos de temporada (D-66)
- [x] La tarjeta de Inicio enseña la foto del momento (invierno; desde el 4 de diciembre, Navidad) nítida.
- [x] Temporada › Productos: "+ Lista" apunta el producto sin repetirlo y pasa a "En la lista".
- [x] Temporada › Recetario típico: "Guardar en mi recetario" no la copia dos veces (la segunda dice "Ver en mi recetario").
- [x] "Adaptarla con el Ayudante" deja la pregunta escrita, sin enviarla.
- [x] En modo avión, la tarjeta, los banners y las fotos de recetas ya vistas se siguen viendo.
- [x] El Ayudante sabe qué está de temporada (pregúntale qué fruta es de temporada; gasta un mensaje).
- [x] Semana Santa de 2027 y 2028 cae en su fecha (`temporada.test.js`).
- [x] Cada foto tiene su autor y su licencia en `docs/creditos-fotos.md`.

## Fase 20 — Importar el calendario (D-67)
- [x] Al pegar la dirección iCal privada en Perfil › Hogar sale "Calendario conectado: N citas…".
- [x] En Semana, una cita a la hora de comer o cenar sale como "Fuera de casa" con su título y "Del calendario"; un hueco que ya tenía algo no cambia.
- [x] Un evento que se repite cada semana sale todas las semanas.
- [x] Si cambias de hora o borras la cita en Google y pulsas "Sincronizar ahora" (Google puede tardar unos minutos en actualizar), el hueco se mueve o se quita.
- [x] Un hueco importado que editas a mano ya no vuelve a cambiar al sincronizar.
- [x] Al cambiar las horas de comer, la próxima vez que abres Semana las citas se recolocan.
- [x] "Quitar el calendario" la borra, con los huecos importados que no habías tocado.
- [x] Con una dirección que no es de Google Calendar → 400, sin pedirla (`hogar.test.js` y probado contra el servidor).
- [x] La dirección no aparece en ninguna respuesta de la API, ni en los registros, ni sin cifrar en la base de datos (probado en desarrollo, paso 3).

## Al acabar
- [x] Todo marcado (o lo que falló, apuntado y arreglado).
- [x] Ana (desarrollo) quedó como estaba si se usó para algo.
