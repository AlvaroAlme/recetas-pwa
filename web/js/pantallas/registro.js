/**
 * @file Pantalla Crear cuenta (P-02). Pública. Crea la cuenta y su casa
 * ("Casa de Ana") de una vez (POST /api/auth/registro), pero sin entrar
 * (D-85): la tarjeta pasa a "Mira tu correo" hasta que confirme el email.
 */
import { validarRegistro } from '/compartido/validacion.js';
import { MIN_LONGITUD_CONTRASENA } from '/compartido/constantes.js';
import { api, mensajeDeError } from '../api.js';
import { crearBotonReenviar } from '../componentes/reenviarEnlace.js';
import { crearTarjetaAcceso } from '../componentes/tarjetaAcceso.js';
import { crearAviso, crearCampo, leerCampo, ponerCargando, ponerErrorCampo } from '../componentes/ui/index.js';
import { el } from '../dom.js';
import { contarEvento } from '../analitica.js';
import { destinoSeguro } from './entrar.js';
import { recordarEmail } from './recuperar.js';

/**
 * @param {{ consulta: URLSearchParams }} entrada
 * @returns {import('../router.js').Vista}
 */
export function pantallaRegistro({ consulta }) {
  const volver = destinoSeguro(consulta.get('volver'));
  const aviso = el('div');
  const nombre = crearCampo({
    etiqueta: 'Tu nombre',
    nombre: 'nombre',
    atributos: { autocomplete: 'given-name', autocapitalize: 'words', maxlength: 80 },
  });
  const email = crearCampo({
    etiqueta: 'Email',
    nombre: 'email',
    atributos: { type: 'email', autocomplete: 'email', inputmode: 'email', autocapitalize: 'none', spellcheck: 'false', placeholder: 'nombre@correo.com' },
  });
  const contrasena = crearCampo({
    etiqueta: 'Contraseña',
    nombre: 'contrasena',
    ayuda: `Mínimo ${MIN_LONGITUD_CONTRASENA} caracteres.`,
    // new-password: el llavero de iCloud (o Bitwarden) ofrece una contraseña segura.
    atributos: { type: 'password', autocomplete: 'new-password' },
  });
  // La casilla de las condiciones (D-84). Va en un .campo con su
  // .campo__error para que ponerErrorCampo() le ponga el error como a los demás.
  const casillaAcepta = el('input', { class: 'casilla__entrada', type: 'checkbox', name: 'acepta' });
  const acepta = el(
    'div',
    { class: 'campo' },
    el(
      'label',
      { class: 'casilla' },
      casillaAcepta,
      el(
        'span',
        { class: 'casilla__textos' },
        el('span', {}, 'Acepto las ', el('a', { href: '/condiciones' }, 'condiciones'), ' y la ', el('a', { href: '/privacidad' }, 'privacidad'), ', y tengo 14 años o más')
      )
    ),
    el('p', { class: 'campo__error', id: 'acepta-error', hidden: true })
  );
  const boton = el('button', { class: 'boton boton--primario', type: 'submit', 'data-escribe': true }, 'Crear cuenta');
  const CAMPOS = [
    ['nombre', nombre],
    ['email', email],
    ['contrasena', contrasena],
    ['acepta', acepta],
  ];
  let enviando = false;

  /**
   * Enseña el error de cada campo y lleva el foco al primero que falla.
   * @param {Record<string, string>} errores
   */
  function mostrarErrores(errores) {
    let primero = null;
    for (const [clave, campo] of CAMPOS) {
      ponerErrorCampo(campo, errores[clave]);
      if (errores[clave] && !primero) primero = campo;
    }
    primero?.querySelector('input').focus();
  }

  /** @param {SubmitEvent} evento */
  async function alEnviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    aviso.replaceChildren();

    const resultado = validarRegistro({
      nombre: leerCampo(nombre),
      email: leerCampo(email),
      contrasena: leerCampo(contrasena),
      acepta: casillaAcepta.checked,
    });
    mostrarErrores(resultado.ok ? {} : resultado.errores);
    if (!resultado.ok) return;

    enviando = true;
    ponerCargando(boton, true, 'Creando cuenta…');
    try {
      const { email: enviadoA } = await api.post('/auth/registro', { ...resultado.datos, acepta: true });
      contarEvento('sign_up', { method: 'email' });
      enviando = false;
      ponerCargando(boton, false);
      mostrarMiraTuCorreo(enviadoA);
    } catch (error) {
      enviando = false;
      ponerCargando(boton, false);
      if (error.campos) {
        // 409 "Ya existe una cuenta con ese email." llega en campos.email.
        mostrarErrores(error.campos);
      } else {
        // 429 ("Demasiados intentos…") y 502 (no ha salido el correo) traen su mensaje.
        const mensaje =
          error.estado === 429 || error.estado === 502 ? error.message : mensajeDeError(error, 'No se ha podido conectar. Inténtalo de nuevo.');
        aviso.replaceChildren(crearAviso({ mensaje }));
      }
    }
  }

  // Al entrar por primera vez, a la Bienvenida, que saluda y enseña tu casa
  // (§7.6); si venías de un enlace (?volver=/hogar/unirse…), allí. Ojo:
  // "Créala" en Entrar siempre pone ?volver=/ (el inventario): eso NO es
  // venir de un enlace (2026-11-18).
  const entrarLuego = `/entrar?volver=${encodeURIComponent(volver === '/' ? '/bienvenida' : volver)}`;

  /**
   * "Mira tu correo" (D-85): la misma tarjeta, con el email al que ha ido
   * el enlace, "Reenviar el enlace" y "Entrar". El foco va al título, para
   * que el lector de pantalla cuente lo que ha pasado.
   * @param {string} enviadoA
   */
  function mostrarMiraTuCorreo(enviadoA) {
    recordarEmail(enviadoA);
    const zona = el('div', { 'aria-live': 'polite' });
    const tarjeta = crearTarjetaAcceso({
      titulo: '¡Ya casi está!',
      lema: 'Mira tu correo',
      gorro: true,
      contenido: [
        el(
          'div',
          { class: 'formulario' },
          zona,
          el('p', {}, 'Te he enviado un enlace a ', el('strong', {}, enviadoA), '. Púlsalo para confirmar tu email y luego entra con tu contraseña.'),
          el('p', { class: 'tono--tenue' }, '¿No te llega? Mira en Spam, o pídelo otra vez. El enlace vale 24 horas.'),
          crearBotonReenviar({ email: () => enviadoA, zona }),
          el('a', { class: 'boton boton--primario', href: entrarLuego }, 'Entrar')
        ),
      ],
    });
    const pie = el(
      'p',
      { class: 'acceso__pie' },
      '¿Te has equivocado de email? ',
      el('a', { href: location.pathname + location.search, onclick: volverAlFormulario }, 'Crea la cuenta otra vez')
    );
    contenedor.replaceChildren(tarjeta, pie);
    const titulo = tarjeta.querySelector('.acceso__titulo');
    titulo.tabIndex = -1;
    titulo.focus();
  }

  /** "Crea la cuenta otra vez": vuelvo al formulario, con lo que habías escrito. */
  function volverAlFormulario(evento) {
    evento.preventDefault();
    contenedor.replaceChildren(formulario, pieFormulario);
    email.querySelector('.campo__entrada').focus();
  }

  // D-79: en la tarjeta de acceso, con el gorro asomando, como Entrar.
  const formulario = crearTarjetaAcceso({
    titulo: '¡Hola! Crea tu cuenta',
    lema: 'Tu cocina, bajo control',
    gorro: true,
    contenido: [
      el(
        'form',
        { class: 'formulario', novalidate: true, onsubmit: alEnviar },
        aviso,
        nombre,
        email,
        contrasena,
        acepta,
        boton
      ),
    ],
  });
  const pieFormulario = el(
    'p',
    { class: 'acceso__pie' },
    '¿Ya tienes cuenta? ',
    el('a', { href: `/entrar?volver=${encodeURIComponent(volver)}` }, 'Entra')
  );
  const contenedor = el('div', { class: 'acceso' }, formulario, pieFormulario);

  return {
    titulo: 'Crear cuenta',
    atras: `/entrar?volver=${encodeURIComponent(volver)}`,
    contenido: contenedor,
  };
}