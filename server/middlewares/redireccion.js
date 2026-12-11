/**
 * @file La mudanza (D-80, paso 6). Cuando la app se va a otro dominio, el
 * servidor viejo ya no sirve nada: manda cada petición a la misma ruta en
 * la dirección nueva con un 301, que le dice al navegador (y a Google) que
 * es para siempre.
 */

/**
 * Crea el middleware que lo redirige todo.
 *
 * @param {string} destino El origen nuevo, sin barra final (config.redirigirA).
 * @returns {import('express').RequestHandler}
 */
export function crearRedireccion(destino) {
  return (req, res) => {
    // La ruta la manda quien pide: si no empieza por "/" (una petición rara
    // con la URL entera), lo mando a la portada en vez de pegar lo que traiga.
    const ruta = req.originalUrl.startsWith('/') ? req.originalUrl : '/';
    res.redirect(301, destino + ruta);
  };
}
