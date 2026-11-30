/**
 * @file Las recetas típicas de cada momento del año (fase 19, D-66): las que
 * salen en el Recetario típico (P-35). Van escritas aquí, sin IA y sin red,
 * en el mismo formato que validarReceta() (así "Guardar en mi recetario" las
 * manda tal cual a POST /api/recetas y una prueba comprueba que todas pasan).
 *
 * La clave de cada una es la que va en la URL (/temporada/recetas/:clave) y
 * en el nombre de su foto (web/img/temporada/<clave>-600.webp). Qué recetas
 * tiene cada momento, y en qué orden, lo dice MOMENTOS en temporada.js.
 *
 * Solo hay g, kg, ml, l y unidades (UNIDADES): una cucharada de agua de
 * azahar son 15 ml y una pizca de sal, 2 g.
 */

/**
 * @typedef {Object} RecetaTipica
 * @property {string} nombre
 * @property {number} raciones
 * @property {number} minutos Todo el tiempo, también el de reposo (no el de remojo de la víspera).
 * @property {'facil' | 'media' | 'dificil'} dificultad
 * @property {readonly { nombre: string, cantidad: number, unidad: string }[]} ingredientes
 * @property {readonly string[]} pasos
 */

/**
 * Para escribir los ingredientes en una línea cada uno.
 * @param {string} nombre
 * @param {number} cantidad
 * @param {string} unidad
 */
function ing(nombre, cantidad, unidad) {
  return Object.freeze({ nombre, cantidad, unidad });
}

/** @type {Readonly<Record<string, Readonly<RecetaTipica>>>} */
export const RECETAS_TIPICAS = Object.freeze({
  // Navidad y Reyes
  'roscon-de-reyes': {
    nombre: 'Roscón de Reyes',
    raciones: 8,
    minutos: 300,
    dificultad: 'dificil',
    ingredientes: [
      ing('Harina de fuerza', 500, 'g'),
      ing('Leche', 120, 'ml'),
      ing('Huevos', 3, 'unidades'),
      ing('Azúcar', 100, 'g'),
      ing('Mantequilla', 80, 'g'),
      ing('Levadura fresca', 25, 'g'),
      ing('Agua de azahar', 15, 'ml'),
      ing('Naranja', 1, 'unidades'),
      ing('Limón', 1, 'unidades'),
      ing('Fruta escarchada', 100, 'g'),
      ing('Almendra laminada', 30, 'g'),
      ing('Sal', 3, 'g'),
    ],
    pasos: [
      'Templa la leche y deshaz en ella la levadura.',
      'Mezcla la harina con el azúcar, la sal y la ralladura de la naranja y del limón. Añade la leche, 2 huevos y el agua de azahar, y amasa 10 minutos.',
      'Añade la mantequilla blanda en trozos y amasa hasta que la masa quede lisa y elástica.',
      'Tápala y déjala reposar en un sitio templado hasta que doble su tamaño (unas 2 horas).',
      'Haz una bola, abre un agujero en el centro con los dedos y estírala en forma de rosco sobre la bandeja del horno.',
      'Deja que vuelva a crecer 1 hora, píntalo con el último huevo batido y decóralo con la fruta escarchada, la almendra y un poco de azúcar mojado en agua.',
      'Hornéalo a 180 °C unos 20 minutos, hasta que esté dorado, y deja que se enfríe antes de abrirlo para rellenarlo si quieres.',
    ],
  },
  'lombarda-con-manzana': {
    nombre: 'Lombarda con manzana',
    raciones: 4,
    minutos: 45,
    dificultad: 'facil',
    ingredientes: [
      ing('Col lombarda', 1, 'unidades'),
      ing('Manzanas', 2, 'unidades'),
      ing('Cebolla', 1, 'unidades'),
      ing('Ajos', 2, 'unidades'),
      ing('Pasas', 30, 'g'),
      ing('Vinagre', 15, 'ml'),
      ing('Aceite de oliva', 30, 'ml'),
      ing('Sal', 3, 'g'),
    ],
    pasos: [
      'Corta la lombarda en tiras finas, lávala y cuécela 20 minutos en agua con sal y el vinagre (así no pierde el color). Escúrrela.',
      'Pica la cebolla y los ajos y póchalos en el aceite a fuego suave.',
      'Añade las manzanas peladas en dados y las pasas, y cocina 5 minutos.',
      'Echa la lombarda, mezcla y rehoga 10 minutos más. Prueba de sal.',
    ],
  },
  'besugo-al-horno': {
    nombre: 'Besugo al horno',
    raciones: 4,
    minutos: 50,
    dificultad: 'media',
    ingredientes: [
      ing('Besugo', 1.2, 'kg'),
      ing('Patatas', 600, 'g'),
      ing('Cebolla', 1, 'unidades'),
      ing('Ajos', 3, 'unidades'),
      ing('Limón', 1, 'unidades'),
      ing('Perejil', 10, 'g'),
      ing('Vino blanco', 100, 'ml'),
      ing('Aceite de oliva', 60, 'ml'),
      ing('Sal', 5, 'g'),
    ],
    pasos: [
      'Pide en la pescadería que te limpien el besugo y le hagan unos cortes en el lomo.',
      'Corta las patatas y la cebolla en rodajas finas, colócalas en la bandeja con un poco de aceite y sal, y hornéalas a 180 °C 20 minutos.',
      'Pon el besugo encima, con una rodaja de limón en cada corte, sal y el vino blanco.',
      'Hornéalo 20 minutos más, hasta que la carne se separe de la espina.',
      'Mientras, dora los ajos laminados en el resto del aceite, añade el perejil picado y échalo por encima al servir.',
    ],
  },
  'cardo-con-almendras': {
    nombre: 'Cardo con almendras',
    raciones: 4,
    minutos: 60,
    dificultad: 'media',
    ingredientes: [
      ing('Cardo', 1, 'kg'),
      ing('Almendras crudas', 50, 'g'),
      ing('Ajos', 3, 'unidades'),
      ing('Harina', 15, 'g'),
      ing('Caldo de verduras', 300, 'ml'),
      ing('Limón', 1, 'unidades'),
      ing('Aceite de oliva', 40, 'ml'),
      ing('Sal', 3, 'g'),
    ],
    pasos: [
      'Quita las hebras y las hojas del cardo, córtalo en trozos de 4 cm y déjalo en agua con el zumo del limón para que no se oscurezca.',
      'Cuécelo en agua con sal unos 40 minutos, hasta que esté tierno, y escúrrelo.',
      'Dora los ajos laminados y las almendras en el aceite, añade la harina y tuéstala un minuto.',
      'Echa el caldo poco a poco, sin dejar de remover, hasta que espese, y añade el cardo. Cocina 5 minutos y sirve.',
    ],
  },

  // Semana Santa
  torrijas: {
    nombre: 'Torrijas',
    raciones: 6,
    minutos: 30,
    dificultad: 'facil',
    ingredientes: [
      ing('Pan para torrijas', 1, 'unidades'),
      ing('Leche', 750, 'ml'),
      ing('Azúcar', 100, 'g'),
      ing('Canela en rama', 1, 'unidades'),
      ing('Limón', 1, 'unidades'),
      ing('Huevos', 3, 'unidades'),
      ing('Aceite de girasol', 300, 'ml'),
      ing('Canela molida', 5, 'g'),
    ],
    pasos: [
      'Calienta la leche con la mitad del azúcar, la canela en rama y la piel del limón. Cuando hierva, apaga y deja que se temple.',
      'Corta el pan en rebanadas de 2 cm y empápalas bien en la leche.',
      'Pasa cada rebanada por el huevo batido y fríela en el aceite caliente hasta que se dore por los dos lados.',
      'Déjalas sobre papel de cocina y rebózalas en el resto del azúcar mezclado con la canela molida.',
    ],
  },
  'potaje-de-vigilia': {
    nombre: 'Potaje de vigilia',
    raciones: 4,
    minutos: 120,
    dificultad: 'media',
    ingredientes: [
      ing('Garbanzos', 300, 'g'),
      ing('Bacalao desalado', 300, 'g'),
      ing('Espinacas', 300, 'g'),
      ing('Cebolla', 1, 'unidades'),
      ing('Ajos', 2, 'unidades'),
      ing('Tomate', 1, 'unidades'),
      ing('Pimentón dulce', 5, 'g'),
      ing('Huevos', 2, 'unidades'),
      ing('Aceite de oliva', 40, 'ml'),
      ing('Sal', 5, 'g'),
    ],
    pasos: [
      'La víspera, deja los garbanzos en remojo en agua.',
      'Cuécelos en agua caliente unos 90 minutos (o 20 en olla rápida), hasta que estén tiernos.',
      'Haz un sofrito con la cebolla, los ajos y el tomate picados; aparta del fuego, añade el pimentón y échalo a los garbanzos.',
      'Añade las espinacas y el bacalao desmigado y cocina 10 minutos.',
      'Sirve con los huevos cocidos picados por encima.',
    ],
  },
  pestinos: {
    nombre: 'Pestiños',
    raciones: 8,
    minutos: 60,
    dificultad: 'media',
    ingredientes: [
      ing('Harina', 500, 'g'),
      ing('Vino blanco', 100, 'ml'),
      ing('Aceite de oliva', 125, 'ml'),
      ing('Matalahúva', 5, 'g'),
      ing('Naranja', 1, 'unidades'),
      ing('Miel', 200, 'g'),
      ing('Aceite de girasol', 500, 'ml'),
    ],
    pasos: [
      'Fríe la piel de la naranja en el aceite de oliva, apártalo del fuego y añade la matalahúva. Deja que se temple y quita la piel.',
      'Mezcla la harina con ese aceite y el vino blanco y amasa hasta que la masa no se pegue. Déjala reposar 30 minutos.',
      'Estírala muy fina, córtala en cuadrados y une dos esquinas opuestas para darles su forma.',
      'Fríelos en el aceite de girasol caliente hasta que se doren y escúrrelos.',
      'Calienta la miel con un poco de agua y baña los pestiños en ella.',
    ],
  },

  // Todos los Santos
  'bunuelos-de-viento': {
    nombre: 'Buñuelos de viento',
    raciones: 6,
    minutos: 45,
    dificultad: 'media',
    ingredientes: [
      ing('Leche', 250, 'ml'),
      ing('Mantequilla', 60, 'g'),
      ing('Harina', 150, 'g'),
      ing('Huevos', 4, 'unidades'),
      ing('Azúcar', 20, 'g'),
      ing('Limón', 1, 'unidades'),
      ing('Aceite de girasol', 500, 'ml'),
      ing('Azúcar glas', 30, 'g'),
    ],
    pasos: [
      'Calienta la leche con la mantequilla, el azúcar y la ralladura del limón.',
      'Cuando hierva, echa la harina de golpe y remueve hasta que la masa se despegue del cazo. Deja que se temple.',
      'Añade los huevos de uno en uno, mezclando bien antes de echar el siguiente.',
      'Fríe bolitas de masa (con dos cucharillas) en el aceite no muy caliente: se hinchan y se dan la vuelta solas.',
      'Escúrrelas y espolvorea el azúcar glas. Si quieres, rellénalas de crema o nata.',
    ],
  },
  panellets: {
    nombre: 'Panellets',
    raciones: 8,
    minutos: 75,
    dificultad: 'media',
    ingredientes: [
      ing('Almendra molida', 250, 'g'),
      ing('Azúcar', 250, 'g'),
      ing('Patata', 100, 'g'),
      ing('Limón', 1, 'unidades'),
      ing('Huevos', 1, 'unidades'),
      ing('Piñones', 150, 'g'),
    ],
    pasos: [
      'Cuece la patata con piel, pélala y aplástala hasta hacer un puré. Deja que se enfríe.',
      'Mezcla el puré con la almendra, el azúcar y la ralladura del limón hasta tener una masa. Déjala 30 minutos en la nevera.',
      'Haz bolitas, pásalas por la clara del huevo y rebózalas en los piñones apretando un poco.',
      'Píntalas con la yema y hornéalas a 200 °C unos 10 minutos, hasta que los piñones se doren.',
    ],
  },
  'castanas-asadas': {
    nombre: 'Castañas asadas',
    raciones: 4,
    minutos: 35,
    dificultad: 'facil',
    ingredientes: [ing('Castañas', 500, 'g')],
    pasos: [
      'Haz un corte en la piel de cada castaña para que no exploten.',
      'Ponlas en la bandeja y ásalas en el horno a 200 °C unos 25 minutos, dándoles la vuelta a mitad.',
      'Envuélvelas en un paño 5 minutos: así se pelan mejor. Cómelas calientes.',
    ],
  },

  // Primavera
  'habas-con-jamon': {
    nombre: 'Habas con jamón',
    raciones: 4,
    minutos: 30,
    dificultad: 'facil',
    ingredientes: [
      ing('Habas', 500, 'g'),
      ing('Jamón serrano', 100, 'g'),
      ing('Cebolleta', 1, 'unidades'),
      ing('Ajos', 2, 'unidades'),
      ing('Vino blanco', 50, 'ml'),
      ing('Aceite de oliva', 30, 'ml'),
      ing('Sal', 3, 'g'),
    ],
    pasos: [
      'Desgrana las habas (si son muy tiernas, pueden ir con la vaina troceada).',
      'Pocha la cebolleta y los ajos picados en el aceite.',
      'Añade el jamón en tacos, rehoga un minuto y echa las habas.',
      'Moja con el vino y un poco de agua, tapa y cocina a fuego suave 15 minutos, hasta que estén tiernas.',
    ],
  },
  'esparragos-trigueros-a-la-plancha': {
    nombre: 'Espárragos trigueros a la plancha',
    raciones: 2,
    minutos: 15,
    dificultad: 'facil',
    ingredientes: [
      ing('Espárragos trigueros', 250, 'g'),
      ing('Aceite de oliva', 20, 'ml'),
      ing('Limón', 1, 'unidades'),
      ing('Sal', 2, 'g'),
    ],
    pasos: [
      'Corta la parte dura del final de cada espárrago (donde se parte solo al doblarlo).',
      'Úntalos con el aceite y hazlos en la plancha bien caliente unos 6 minutos, dándoles la vuelta.',
      'Sírvelos con sal gruesa y unas gotas de limón.',
    ],
  },
  'crema-de-guisantes': {
    nombre: 'Crema de guisantes',
    raciones: 4,
    minutos: 30,
    dificultad: 'facil',
    ingredientes: [
      ing('Guisantes', 500, 'g'),
      ing('Cebolla', 1, 'unidades'),
      ing('Patata', 1, 'unidades'),
      ing('Caldo de verduras', 750, 'ml'),
      ing('Hierbabuena', 5, 'g'),
      ing('Aceite de oliva', 30, 'ml'),
      ing('Sal', 3, 'g'),
    ],
    pasos: [
      'Pocha la cebolla picada en el aceite.',
      'Añade la patata en trozos, los guisantes y el caldo, y cuece 15 minutos.',
      'Tritura con la hierbabuena hasta que quede fina y prueba de sal.',
    ],
  },

  // Verano
  'gazpacho-andaluz': {
    nombre: 'Gazpacho andaluz',
    raciones: 4,
    minutos: 20,
    dificultad: 'facil',
    ingredientes: [
      ing('Tomates', 1, 'kg'),
      ing('Pimiento verde', 1, 'unidades'),
      ing('Pepino', 1, 'unidades'),
      ing('Ajos', 1, 'unidades'),
      ing('Pan', 50, 'g'),
      ing('Aceite de oliva virgen extra', 80, 'ml'),
      ing('Vinagre', 30, 'ml'),
      ing('Agua', 200, 'ml'),
      ing('Sal', 5, 'g'),
    ],
    pasos: [
      'Trocea los tomates, el pimiento, el pepino pelado y el ajo.',
      'Tritúralos con el pan, el vinagre y la sal hasta que quede muy fino.',
      'Sin dejar de triturar, echa el aceite en hilo y luego el agua, hasta que tenga la textura que te guste.',
      'Pásalo por un colador si lo quieres más fino y déjalo en la nevera al menos una hora. Se sirve muy frío.',
    ],
  },
  salmorejo: {
    nombre: 'Salmorejo',
    raciones: 4,
    minutos: 20,
    dificultad: 'facil',
    ingredientes: [
      ing('Tomates', 1, 'kg'),
      ing('Pan', 200, 'g'),
      ing('Ajos', 1, 'unidades'),
      ing('Aceite de oliva virgen extra', 150, 'ml'),
      ing('Huevos', 2, 'unidades'),
      ing('Jamón serrano', 50, 'g'),
      ing('Sal', 5, 'g'),
    ],
    pasos: [
      'Tritura los tomates y pásalos por un colador.',
      'Añade el pan troceado, el ajo y la sal, deja que el pan se empape 10 minutos y tritura otra vez.',
      'Sin dejar de triturar, echa el aceite en hilo hasta que quede una crema espesa. Déjalo en la nevera.',
      'Sírvelo con el huevo cocido y el jamón picados por encima.',
    ],
  },
  'pisto-manchego': {
    nombre: 'Pisto manchego',
    raciones: 4,
    minutos: 60,
    dificultad: 'facil',
    ingredientes: [
      ing('Tomates', 800, 'g'),
      ing('Pimiento verde', 2, 'unidades'),
      ing('Pimiento rojo', 1, 'unidades'),
      ing('Calabacín', 1, 'unidades'),
      ing('Cebolla', 2, 'unidades'),
      ing('Ajos', 2, 'unidades'),
      ing('Aceite de oliva', 60, 'ml'),
      ing('Azúcar', 5, 'g'),
      ing('Sal', 5, 'g'),
    ],
    pasos: [
      'Pica la cebolla y los ajos y póchalos en el aceite a fuego suave 10 minutos.',
      'Añade los pimientos en dados y cocina 10 minutos más.',
      'Echa el calabacín en dados y, cuando esté tierno, los tomates pelados y troceados.',
      'Cocina a fuego lento unos 25 minutos, hasta que el tomate se reduzca. Corrige la acidez con el azúcar y prueba de sal.',
    ],
  },

  // Otoño
  'revuelto-de-setas': {
    nombre: 'Revuelto de setas',
    raciones: 2,
    minutos: 20,
    dificultad: 'facil',
    ingredientes: [
      ing('Setas', 300, 'g'),
      ing('Huevos', 4, 'unidades'),
      ing('Ajos', 2, 'unidades'),
      ing('Perejil', 5, 'g'),
      ing('Aceite de oliva', 30, 'ml'),
      ing('Sal', 3, 'g'),
    ],
    pasos: [
      'Limpia las setas con un paño (sin mojarlas) y córtalas en tiras.',
      'Dora los ajos laminados en el aceite, añade las setas y saltéalas a fuego vivo 5 minutos, con sal.',
      'Baja el fuego, echa los huevos batidos y remueve sin parar hasta que cuajen pero sigan jugosos.',
      'Sirve con el perejil picado por encima.',
    ],
  },
  'crema-de-calabaza': {
    nombre: 'Crema de calabaza',
    raciones: 4,
    minutos: 40,
    dificultad: 'facil',
    ingredientes: [
      ing('Calabaza', 800, 'g'),
      ing('Zanahorias', 2, 'unidades'),
      ing('Cebolla', 1, 'unidades'),
      ing('Patata', 1, 'unidades'),
      ing('Caldo de verduras', 750, 'ml'),
      ing('Nata para cocinar', 100, 'ml'),
      ing('Aceite de oliva', 30, 'ml'),
      ing('Sal', 3, 'g'),
    ],
    pasos: [
      'Pocha la cebolla picada en el aceite.',
      'Añade la calabaza, las zanahorias y la patata peladas y en trozos, rehoga 5 minutos y cubre con el caldo.',
      'Cuece 25 minutos, hasta que todo esté tierno.',
      'Tritura con la nata hasta que quede fina y prueba de sal.',
    ],
  },
  'membrillo-casero': {
    nombre: 'Membrillo casero',
    raciones: 20,
    minutos: 90,
    dificultad: 'media',
    ingredientes: [
      ing('Membrillos', 1, 'kg'),
      ing('Azúcar', 800, 'g'),
      ing('Limón', 1, 'unidades'),
    ],
    pasos: [
      'Lava los membrillos, quítales el corazón y córtalos en trozos (con piel).',
      'Cuécelos en agua 20 minutos, hasta que estén tiernos, y escúrrelos.',
      'Tritúralos y pesa el puré: pon el mismo peso de azúcar (unos 800 g) y el zumo del limón.',
      'Cocina a fuego lento, sin dejar de remover, unos 40 minutos, hasta que tome color y se despegue del fondo.',
      'Échalo en un molde y deja que se enfríe y cuaje un día entero antes de cortarlo.',
    ],
  },

  // Invierno
  'cocido-madrileno': {
    nombre: 'Cocido madrileño',
    raciones: 6,
    minutos: 240,
    dificultad: 'media',
    ingredientes: [
      ing('Garbanzos', 500, 'g'),
      ing('Morcillo de ternera', 500, 'g'),
      ing('Muslos de pollo', 2, 'unidades'),
      ing('Tocino', 150, 'g'),
      ing('Chorizo', 1, 'unidades'),
      ing('Morcilla', 1, 'unidades'),
      ing('Hueso de jamón', 1, 'unidades'),
      ing('Repollo', 0.5, 'unidades'),
      ing('Patatas', 4, 'unidades'),
      ing('Zanahorias', 2, 'unidades'),
      ing('Fideos', 100, 'g'),
      ing('Sal', 5, 'g'),
    ],
    pasos: [
      'La víspera, deja los garbanzos en remojo en agua.',
      'Pon en una olla grande con agua fría el morcillo, el pollo, el tocino y el hueso. Cuando hierva, quita la espuma.',
      'Echa los garbanzos (en una red, para sacarlos enteros) y cuece a fuego suave unas 3 horas.',
      'Media hora antes del final, añade las patatas y las zanahorias. Aparte, cuece el repollo con el chorizo y la morcilla.',
      'Cuela el caldo y cuece en él los fideos para la sopa.',
      'Sirve primero la sopa y después los garbanzos, las verduras y las carnes.',
    ],
  },
  'alcachofas-con-jamon': {
    nombre: 'Alcachofas con jamón',
    raciones: 4,
    minutos: 40,
    dificultad: 'facil',
    ingredientes: [
      ing('Alcachofas', 12, 'unidades'),
      ing('Jamón serrano', 100, 'g'),
      ing('Ajos', 3, 'unidades'),
      ing('Limón', 1, 'unidades'),
      ing('Vino blanco', 50, 'ml'),
      ing('Aceite de oliva', 40, 'ml'),
      ing('Sal', 3, 'g'),
    ],
    pasos: [
      'Quita las hojas duras de fuera de las alcachofas, corta las puntas y pártelas en cuartos. Déjalas en agua con el zumo del limón.',
      'Cuécelas en agua con sal unos 15 minutos y escúrrelas.',
      'Dora los ajos laminados en el aceite, añade el jamón en tacos y luego las alcachofas.',
      'Moja con el vino, deja que se evapore y saltea 5 minutos.',
    ],
  },
  'crema-de-puerros': {
    nombre: 'Crema de puerros',
    raciones: 4,
    minutos: 35,
    dificultad: 'facil',
    ingredientes: [
      ing('Puerros', 4, 'unidades'),
      ing('Patatas', 2, 'unidades'),
      ing('Cebolla', 1, 'unidades'),
      ing('Caldo de verduras', 750, 'ml'),
      ing('Mantequilla', 20, 'g'),
      ing('Nata para cocinar', 100, 'ml'),
      ing('Sal', 3, 'g'),
      ing('Pimienta', 1, 'g'),
    ],
    pasos: [
      'Limpia los puerros (solo la parte blanca y verde clara) y córtalos en rodajas.',
      'Pocha los puerros y la cebolla en la mantequilla 10 minutos, sin que tomen color.',
      'Añade las patatas en trozos y el caldo, y cuece 20 minutos.',
      'Tritura con la nata, y pon sal y pimienta al gusto.',
    ],
  },
});
