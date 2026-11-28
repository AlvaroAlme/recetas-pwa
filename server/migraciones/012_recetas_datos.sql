-- 012: recetario con datos y filtros (fase 16, D-63).

-- minutos: cuánto se tarda, de principio a fin. NULL = no lo sé.
--   600 = 10 horas: cabe un cocido largo o una olla lenta.
-- dificultad: 'facil', 'media' o 'dificil'. NULL = sin indicar.
-- origen: 'manual' (escrita en el formulario) o 'ayudante' (guardada desde
--   una tarjeta del chat). La pone el servidor; nunca la manda el navegador.
-- favorita: la estrella. Es de la casa, como la receta: si la marca una
--   persona, la ven marcada todas.
ALTER TABLE recetas
  ADD COLUMN minutos    SMALLINT CHECK (minutos BETWEEN 1 AND 600),
  ADD COLUMN dificultad TEXT CHECK (dificultad IN ('facil', 'media', 'dificil')),
  ADD COLUMN origen     TEXT NOT NULL DEFAULT 'manual' CHECK (origen IN ('manual', 'ayudante')),
  ADD COLUMN favorita   BOOLEAN NOT NULL DEFAULT false;

-- Las que ya se guardaron desde el chat: tarjetas_chat apunta su id en
-- resultado ({ "recetaId": 12 }). Comparo como texto: las tarjetas de huecos
-- no tienen recetaId (->> da NULL) y así no hay conversión que pueda fallar.
-- Las conversaciones de más de 30 días ya se borraron (D-51): esas recetas
-- se quedan como 'manual'.
UPDATE recetas r
   SET origen = 'ayudante'
 WHERE EXISTS (
         SELECT 1
           FROM tarjetas_chat t
          WHERE t.estado = 'guardada'
            AND t.resultado ->> 'recetaId' = r.id::text
       );
