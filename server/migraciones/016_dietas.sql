-- 016: las preferencias alimentarias de cada persona (D-79). Son de la
-- persona y no de la casa: en una misma casa se puede comer distinto.
--
-- dietas: las que tenga activadas, de una lista cerrada (la misma que
-- DIETAS en compartido/dietas.js). Un array vacío es "sin preferencias", el
-- valor de todas las cuentas que ya existen. "<@" es "está contenido en":
-- cada elemento tiene que ser uno de los cuatro.
--
-- ocultar_no_aptos: si lo que no encaja se oculta (true) o sale al final,
-- marcado (false, lo de siempre).
ALTER TABLE usuarios
  ADD COLUMN dietas TEXT[] NOT NULL DEFAULT '{}'
    CHECK (dietas <@ ARRAY['vegetariana', 'vegana', 'sin_gluten', 'sin_lactosa']::TEXT[]),
  ADD COLUMN ocultar_no_aptos BOOLEAN NOT NULL DEFAULT false;
