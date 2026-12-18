-- 017: cuándo aceptó cada persona las condiciones y la privacidad (D-84).
-- Al crear la cuenta hay que marcar la casilla; el servidor guarda aquí el
-- momento. Sirve de prueba y para volver a preguntar si cambian los textos.
--
-- Las cuentas que ya existen cuentan como aceptadas (D-84): les pongo la
-- hora de la migración y luego la columna pasa a ser obligatoria.
ALTER TABLE usuarios ADD COLUMN condiciones_aceptadas_en TIMESTAMPTZ;
UPDATE usuarios SET condiciones_aceptadas_en = now();
ALTER TABLE usuarios ALTER COLUMN condiciones_aceptadas_en SET NOT NULL;
