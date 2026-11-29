/**
 * @file 013: categorías de producto (fase 18, D-65).
 *
 * Es la primera migración en JS (y no .sql): para rellenar la categoría de
 * lo que ya hay uso categoriaPorNombre(), la MISMA función que la app. En
 * SQL tendría que copiar sus palabras y podría clasificar distinto.
 *
 * Los tres pasos van en la transacción que abre migrar.js: si algo falla,
 * no se queda nada a medias.
 * 1. Añado la columna `categoria`, todavía sin NOT NULL (las filas que hay
 *    no tienen ninguna).
 * 2. Relleno cada fila por su nombre.
 * 3. Ya sin huecos, la hago NOT NULL con 'otros' por defecto.
 *
 * La lista del CHECK va escrita aquí, no importada: una migración se queda
 * como estaba el día que se aplicó, aunque mañana cambie la lista.
 */
import { categoriaPorNombre } from '../../compartido/categorias.js';

/** Las categorías permitidas, para el CHECK (las de CATEGORIAS_PRODUCTO hoy). */
const LISTA = "'verduras', 'fruta', 'carne', 'pescado', 'lacteos', 'huevos', 'legumbres', 'pasta_arroz', 'despensa', 'otros'";

/**
 * Pongo la categoría a todas las filas de una tabla con nombre: una
 * consulta por categoría (como mucho 10), no una por fila.
 * @param {import('pg').PoolClient} cliente
 * @param {'productos' | 'lista_compra'} tabla Escrita aquí, nunca viene de fuera.
 */
async function rellenar(cliente, tabla) {
  const { rows } = await cliente.query(`SELECT id, nombre FROM ${tabla}`);
  /** @type {Map<string, string[]>} categoría → ids */
  const porCategoria = new Map();
  for (const { id, nombre } of rows) {
    const categoria = categoriaPorNombre(nombre);
    if (!porCategoria.has(categoria)) porCategoria.set(categoria, []);
    porCategoria.get(categoria).push(id);
  }
  for (const [categoria, ids] of porCategoria) {
    await cliente.query(`UPDATE ${tabla} SET categoria = $1 WHERE id = ANY($2::bigint[])`, [categoria, ids]);
  }
}

/**
 * La llama migrar.js dentro de su transacción.
 * @param {import('pg').PoolClient} cliente
 */
export async function migrar(cliente) {
  for (const tabla of ['productos', 'lista_compra']) {
    await cliente.query(`ALTER TABLE ${tabla} ADD COLUMN categoria TEXT CHECK (categoria IN (${LISTA}))`);
    await rellenar(cliente, tabla);
    await cliente.query(`ALTER TABLE ${tabla} ALTER COLUMN categoria SET DEFAULT 'otros', ALTER COLUMN categoria SET NOT NULL`);
  }
}
