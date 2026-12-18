-- 018: confirmar el email antes de entrar y el tope de IA para toda la app
-- (D-78 y D-85).
--
-- email_confirmado_en: cuándo pulsó el enlace del correo del alta. NULL =
-- aún no, y no puede entrar. Las cuentas que ya existen cuentan como
-- confirmadas (D-78): les pongo la hora de la migración.
ALTER TABLE usuarios ADD COLUMN email_confirmado_en TIMESTAMPTZ;
UPDATE usuarios SET email_confirmado_en = now();

-- Un tipo de enlace más: 'confirmar', el del correo del alta (24 horas,
-- como el de cambiar el email, pero sin email_nuevo).
ALTER TABLE enlaces_correo DROP CONSTRAINT enlaces_correo_tipo_check;
ALTER TABLE enlaces_correo ADD CONSTRAINT enlaces_correo_tipo_check
  CHECK (tipo IN ('recuperar', 'email', 'confirmar'));

-- El tope de IA para toda la app (D-85): una fila por día, en hora de
-- Madrid, con los usos de todos (tickets y mensajes juntos). Como uso_ia, se
-- suma y se compara con el tope en una sola sentencia.
CREATE TABLE uso_ia_global (
  fecha  DATE PRIMARY KEY,
  usos   INTEGER NOT NULL CHECK (usos >= 0)
);
