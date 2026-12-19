/**
 * @file Perfil (P-16, D-52): sustituye a Ajustes. Arriba, mi avatar vivo
 * (parpadea y mira hacia donde toco), mi nombre y mi email; debajo, un
 * apartado por fila, cada uno con un resumen de cómo está.
 */
import { textoDietas } from '/compartido/dietas.js';
import { estadoAvisos } from '../avisos.js';
import { crearAvatarVivo, mirarAlToque } from '../componentes/avatar.js';
import { crearFila } from '../componentes/ui/index.js';
import { el } from '../dom.js';
import { sinMovimiento } from '../movimiento.js';
import { pantallaDePerfil, quedan } from './comunPerfil.js';
import { CORREO_CONTACTO } from './privacidad.js';

/** Cómo resumo el estado de los avisos de este dispositivo (§7.6). */
const RESUMEN_AVISOS = Object.freeze({
  activados: 'Activados',
  desactivados: 'Desactivados',
  bloqueados: 'Bloqueados en este dispositivo',
  instalar: 'Instala la app para recibirlos',
  'no-compatible': 'Este navegador no puede recibirlos',
});

/**
 * @returns {import('../router.js').Vista}
 */
export function pantallaPerfil() {
  return pantallaDePerfil({
    titulo: 'Perfil',
    atras: '/',
    mensajeError: 'No se ha podido cargar tu perfil.',
    async pintar({ usuario, hogar, cuotaIa, cuotaChat }) {
      const avisos = await estadoAvisos();
      const version = await versionApp();
      const personas = hogar.miembros.length === 1 ? '1 persona' : `${hogar.miembros.length} personas`;

      const avatar = crearAvatarVivo({ semilla: usuario.avatarSemilla, tamano: 96 });
      const cabecera = el(
        'section',
        { class: 'perfil__cabecera', 'aria-label': 'Tú' },
        avatar,
        el('h2', { class: 'perfil__nombre' }, usuario.nombre),
        el('p', { class: 'tono--tenue perfil__email' }, usuario.email)
      );
      // Mira hacia donde toque en la pantalla. Escucho en la cabecera y la
      // lista: al cambiar de pantalla desaparecen, y con ellas el escuchador.
      const apartados = el(
        'ul',
        { class: 'lista' },
        crearFila({ href: '/perfil/datos', titulo: 'Datos personales', tono: null, subtitulo: 'Tu nombre y tu avatar' }),
        crearFila({ href: '/perfil/seguridad', titulo: 'Seguridad', tono: null, subtitulo: 'Contraseña y sesiones' }),
        crearFila({ href: '/perfil/alimentacion', titulo: 'Alimentación', tono: null, subtitulo: resumirAlimentacion(usuario.alimentacion) }),
        crearFila({ href: '/perfil/hogar', titulo: 'Hogar', tono: null, subtitulo: `${hogar.nombre} · ${personas}` }),
        crearFila({
          href: '/perfil/avisos',
          titulo: 'Avisos',
          tono: null, subtitulo: `${RESUMEN_AVISOS[avisos] ?? ''} · plan a las ${hogar.horaAvisoPlan}`,
        }),
        crearFila({
          href: '/perfil/ia',
          titulo: 'Inteligencia artificial',
          tono: null, subtitulo: `Te quedan ${quedan(cuotaIa)} tickets y ${quedan(cuotaChat)} mensajes hoy`,
        }),
        crearFila({ href: '/privacidad', titulo: 'Privacidad', tono: null, subtitulo: 'Qué datos guardamos y dónde' }),
        crearFila({ href: '/condiciones', titulo: 'Condiciones', tono: null, subtitulo: 'Lo que aceptaste al crear la cuenta' }),
        crearFila({ href: correoFallo(version), titulo: 'Contar un fallo', tono: null, subtitulo: `Escríbeme a ${CORREO_CONTACTO}` })
      );
      const todo = el('div', { class: 'perfil' }, cabecera, apartados, crearVersion(version));
      mirarAlToque(avatar, todo);
      return [todo];
    },
  });
}

/**
 * "Vegana y sin gluten" o "Sin preferencias" (D-79). Si pido ocultar lo que
 * no encaja, también lo digo.
 * @param {{ dietas: import('/compartido/dietas.js').Dieta[], ocultar: boolean } | undefined} alimentacion
 */
function resumirAlimentacion(alimentacion) {
  if (!alimentacion || alimentacion.dietas.length === 0) return 'Sin preferencias';
  const texto = textoDietas(alimentacion.dietas);
  return `${texto[0].toLocaleUpperCase('es')}${texto.slice(1)}${alimentacion.ocultar ? ' · ocultando lo demás' : ''}`;
}

/**
 * Qué versión de la app tengo: el nombre de la caché del Service Worker
 * (sw.js: VERSION, "app-v92"). Sin Service Worker (o si falla), null.
 * @returns {Promise<string | null>}
 */
async function versionApp() {
  if (!('caches' in window)) return null;
  const nombres = await caches.keys().catch(() => []);
  return nombres.find((nombre) => /^app-v\d+$/.test(nombre)) ?? null;
}

/**
 * "Contar un fallo" (D-87): abre el correo a hola@ con el asunto y unas
 * preguntas ya puestas. La versión en el asunto me dice si a esa persona
 * le ha llegado lo último. encodeURIComponent porque en un mailto los
 * espacios, los acentos y los saltos de línea tienen que ir codificados.
 * @param {string | null} version
 * @returns {string}
 */
function correoFallo(version) {
  const asunto = version ? `Fallo en Stockpot (${version})` : 'Fallo en Stockpot';
  const cuerpo = 'Qué estabas haciendo:\n\n\nQué ha pasado:\n\n\nTu móvil (iPhone o Android):\n';
  return `mailto:${CORREO_CONTACTO}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
}

/**
 * Abajo del todo, qué versión de la app tengo y si el sistema pide reducir
 * el movimiento. Sirve para saber, en el iPhone, si ya ha llegado lo último
 * (y por qué no se ven las animaciones, D-56).
 * @param {string | null} version
 * @returns {HTMLElement}
 */
function crearVersion(version) {
  const movimiento = sinMovimiento() ? 'Reducir movimiento: activado' : 'Animaciones: activadas';
  const nombre = version ? `Stockpot ${version}` : 'Stockpot';
  return el('p', { class: 'tono--tenue perfil__version' }, `${nombre} · ${movimiento}`);
}
