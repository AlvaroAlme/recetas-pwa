-- 015: un tupper en el cuadrante (D-77). Hasta ahora un hueco llevaba una
-- receta, un plato escrito o "fuera de casa" (D-48, D-50); ahora también
-- puede llevar un tupper de casa ("las lentejas del domingo, el martes").

-- La misma FK compuesta que con las recetas (R-15): el tupper tiene que ser
-- DEL MISMO HOGAR. Para eso (id, hogar_id) tiene que ser única en tuppers,
-- aunque el id ya lo sea solo.
ALTER TABLE tuppers
  ADD CONSTRAINT tuppers_id_hogar_unico UNIQUE (id, hogar_id);

-- tupper_id: el tupper del hueco. El nombre se copia en texto_libre al
-- guardar: así el hueco lo conserva aunque el tupper se consuma, y lo que
-- ya leía texto_libre (el aviso de la noche antes, el Ayudante, el
-- equilibrio) sigue funcionando sin cambios.
-- Los tuppers no se borran (se marcan como consumidos), pero por si acaso:
-- ON DELETE SET NULL (tupper_id) deja el hueco como un plato escrito.
-- Un tupper no va con una receta ni con "fuera de casa", y siempre lleva
-- su nombre en texto_libre.
ALTER TABLE cuadrante
  ADD COLUMN tupper_id BIGINT,
  ADD CONSTRAINT cuadrante_tupper_fk FOREIGN KEY (tupper_id, hogar_id)
    REFERENCES tuppers (id, hogar_id) ON DELETE SET NULL (tupper_id),
  ADD CONSTRAINT cuadrante_tupper_solo CHECK (
    tupper_id IS NULL OR (receta_id IS NULL AND NOT fuera_de_casa AND texto_libre IS NOT NULL)
  );
