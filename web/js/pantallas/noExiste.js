/** @file Pantalla "No existe" (P-19): cualquier URL que no sea de la app. */
import { crearVacio } from '../componentes/ui/index.js';
import { el } from '../dom.js';

/** @returns {import('../router.js').Vista} */
export function pantallaNoExiste() {
  return {
    titulo: 'No existe',
    // Con crearVacio(), como los demás vacíos: así también sale el gorro (D-75).
    contenido: crearVacio({
      titulo: 'Esta pantalla no existe',
      descripcion: 'Puede que el enlace esté mal escrito o que lo que buscas ya no exista.',
      accion: el('a', { class: 'boton boton--secundario boton--ajustado', href: '/' }, 'Ir al inicio'),
    }),
  };
}
