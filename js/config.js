'use strict';
/* ============ CUBI ART · Configuración de la página ============ */
// Misma base de datos que CUBI ART Studio. La llave publicable puede ir en la página:
// lo que protege los datos son las políticas de Supabase (ver supabase-schema.sql).
const SUPABASE_URL = 'https://ejltetirczsegknskbro.supabase.co';
const SUPABASE_KEY = 'sb_publishable_-YN86m4b2vQ91IRRApX1BA_ykzNNAnU';

// Usuario de Instagram del negocio, sin @. Se muestra en Contacto (el WhatsApp del negocio no).
const INSTAGRAM = 'cubi.art3';

// WhatsApp del negocio: NO se muestra en la página. Solo se usa en el botón que abre el chat con el pedido ya escrito,
// después de que el cliente llena el formulario. Con lada de país y sin espacios, por ejemplo '523121234567'. Vacío = sin botón.
const WHATSAPP = '523323657911';

// Correo del negocio: se muestra en Contacto junto con Instagram.
const CORREO = 'cubiart3@gmail.com';

// Entregas: solo en estos municipios (el envío a domicilio se cobra aparte).
const MUNICIPIOS = 'Colima y Villa de Álvarez';
// Puntos de entrega del mapa. `q` es lo que se busca en Google Maps: ajústalo si el marcador no cae en el lugar.
const PUNTOS = [
  { nombre: 'Jardín de Villa Izcalli', lugar: 'Villa de Álvarez', q: 'Jardín Villa Izcalli' },
  { nombre: 'Plaza Sendera', lugar: 'Villa de Álvarez', q: 'Plaza Sendera, Villa de Álvarez' },
  { nombre: 'Walmart del Tercer Anillo', lugar: 'Villa de Álvarez', q: 'Walmart Tercer Anillo' },
  { nombre: 'Jardín del Moralete', lugar: 'Colima', q: 'Jardín del Moralete, Colima' }
];

// Dirección donde está publicado CUBI ART Studio.
const STUDIO_URL = 'https://ateresatorres.github.io/CubiArt-Studio/';
