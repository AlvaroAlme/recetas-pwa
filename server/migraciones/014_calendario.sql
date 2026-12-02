-- 014: importar el calendario (fase 20, D-67).

-- Un calendario por casa. Una fila solo si la casa tiene uno conectado: al
-- quitarlo, se borra la fila. Al borrar la casa, también.
-- direccion_cifrada: la dirección iCal privada de Google, cifrada con
--   AES-256-GCM (server/cifrado.js) y la clave CLAVE_CALENDARIO. Va como
--   texto: "v1.<iv>.<etiqueta>.<cifrado>", cada trozo en base64url. NUNCA
--   se guarda sin cifrar ni vuelve al navegador.
-- sincronizado_en: la última vez que se leyó bien (NULL: aún nunca). Con
--   ella el servidor decide si toca otra vez (cada 30 minutos como mucho).
-- intentado_en: la última vez que se intentó, fuera bien o mal (así un
--   fallo tampoco se repite en cada visita a Semana).
-- error: por qué falló la última vez, con un código propio ('SIN_RESPUESTA',
--   'NO_ES_CALENDARIO'…), nunca el mensaje de Google ni la dirección. NULL
--   si la última vez fue bien.
CREATE TABLE calendarios_hogar (
  hogar_id           BIGINT PRIMARY KEY REFERENCES hogares(id) ON DELETE CASCADE,
  direccion_cifrada  TEXT NOT NULL CHECK (char_length(direccion_cifrada) BETWEEN 1 AND 4000),
  sincronizado_en    TIMESTAMPTZ,
  intentado_en       TIMESTAMPTZ,
  error              TEXT CHECK (error IS NULL OR char_length(error) BETWEEN 1 AND 40),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Las franjas de la comida y la cena de la casa, en su hora local: un
-- evento que las pisa llena ese hueco. Se eligen en Perfil › Hogar y valen
-- aunque no haya calendario. Sin segundos, como hora_aviso_plan, y "desde"
-- siempre antes que "hasta" (una franja no cruza la medianoche).
ALTER TABLE hogares
  ADD COLUMN comida_desde TIME NOT NULL DEFAULT '13:00' CHECK (date_part('second', comida_desde) = 0),
  ADD COLUMN comida_hasta TIME NOT NULL DEFAULT '16:00' CHECK (date_part('second', comida_hasta) = 0),
  ADD COLUMN cena_desde   TIME NOT NULL DEFAULT '20:00' CHECK (date_part('second', cena_desde) = 0),
  ADD COLUMN cena_hasta   TIME NOT NULL DEFAULT '23:00' CHECK (date_part('second', cena_hasta) = 0),
  ADD CONSTRAINT franja_comida CHECK (comida_desde < comida_hasta),
  ADD CONSTRAINT franja_cena CHECK (cena_desde < cena_hasta);

-- evento_uid: si el hueco vino del calendario, de qué evento y de qué vez
-- ("<UID del evento>|<fecha de esa vez>": un evento que se repite tiene el
-- mismo UID todas las semanas). NULL si no es importado: lo que se escribe
-- o se toca a mano. Un hueco importado es siempre "Fuera de casa".
ALTER TABLE cuadrante
  ADD COLUMN evento_uid TEXT CHECK (evento_uid IS NULL OR char_length(evento_uid) BETWEEN 1 AND 1100),
  ADD CONSTRAINT importado_fuera CHECK (evento_uid IS NULL OR fuera_de_casa);
