/**
 * @file Cifrar y descifrar un texto con AES-256-GCM (D-67): la dirección
 * privada del calendario de cada casa. Solo con node:crypto, sin paquetes.
 *
 * Cómo funciona, en tres piezas:
 * - La CLAVE (32 bytes, CLAVE_CALENDARIO): la misma para todo. Sin ella no
 *   se descifra nada. No vive en la base de datos: si alguien se lleva una
 *   copia de la base, solo ve texto revuelto.
 * - El IV (12 bytes al azar, uno nuevo CADA vez que cifro): hace que la
 *   misma dirección cifrada dos veces dé dos textos distintos. No es
 *   secreto: va guardado junto al cifrado.
 * - La ETIQUETA (16 bytes): GCM la calcula al cifrar y la comprueba al
 *   descifrar. Si alguien cambia un solo bit del texto guardado, descifrar
 *   falla en vez de dar algo raro.
 *
 * Además, cada texto va "atado" a lo suyo con el contexto (los datos
 * adicionales de GCM: "calendario:12" para la casa 12). Si alguien copiara
 * en la base de datos el cifrado de otra casa a la suya, no se descifraría.
 *
 * Guardo todo junto como "v1.<iv>.<etiqueta>.<cifrado>" en base64url. La
 * "v1" es por si algún día cambio de método: sabré cuál usar para leerlo.
 *
 * No importo config.js (como claude.js y log.js): me pasan la clave, así
 * las pruebas no necesitan las variables de entorno.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGORITMO = 'aes-256-gcm';
const VERSION = 'v1';
/** 12 bytes es el tamaño de IV recomendado para GCM. */
const BYTES_IV = 12;
const BYTES_ETIQUETA = 16;

/**
 * @param {string} texto Lo que quiero guardar en secreto.
 * @param {Buffer} clave 32 bytes.
 * @param {string} contexto A qué va atado ("calendario:12").
 * @returns {string} "v1.<iv>.<etiqueta>.<cifrado>"
 */
export function cifrar(texto, clave, contexto) {
  const iv = randomBytes(BYTES_IV);
  const cifrador = createCipheriv(ALGORITMO, clave, iv, { authTagLength: BYTES_ETIQUETA });
  cifrador.setAAD(Buffer.from(contexto, 'utf8'));
  const cifrado = Buffer.concat([cifrador.update(texto, 'utf8'), cifrador.final()]);
  const etiqueta = cifrador.getAuthTag();
  return [VERSION, iv.toString('base64url'), etiqueta.toString('base64url'), cifrado.toString('base64url')].join('.');
}

/**
 * Lo contrario de cifrar(). Si el texto está roto, se ha cambiado, es de
 * otro contexto o la clave no es la misma, lanza un error (sin decir nada
 * del contenido): quien me llama decide qué hacer.
 * @param {string} guardado "v1.<iv>.<etiqueta>.<cifrado>"
 * @param {Buffer} clave
 * @param {string} contexto El mismo que al cifrar.
 * @returns {string}
 */
export function descifrar(guardado, clave, contexto) {
  const partes = guardado.split('.');
  if (partes.length !== 4 || partes[0] !== VERSION) throw new Error('Texto cifrado con un formato que no conozco.');
  const [, iv, etiqueta, cifrado] = partes.map((parte) => Buffer.from(parte, 'base64url'));
  if (iv.length !== BYTES_IV || etiqueta.length !== BYTES_ETIQUETA) throw new Error('Texto cifrado incompleto.');
  const descifrador = createDecipheriv(ALGORITMO, clave, iv, { authTagLength: BYTES_ETIQUETA });
  descifrador.setAAD(Buffer.from(contexto, 'utf8'));
  descifrador.setAuthTag(etiqueta);
  // final() es quien comprueba la etiqueta: si algo no cuadra, lanza aquí.
  return Buffer.concat([descifrador.update(cifrado), descifrador.final()]).toString('utf8');
}
