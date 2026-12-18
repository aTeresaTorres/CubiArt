'use strict';
/* ============ CUBI ART · Página de inicio ============ */
enlacesNegocio(); menuMovil();

// Figura de muestra del encabezado: un corazón de dos capas.
const CORAZON = ['.XX.XX.', 'XHXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
const cubosCorazon = [0, 1].flatMap(z => CORAZON.flatMap((fila, y) => [...fila].flatMap((c, x) => c === '.' ? [] : [[x, y, z, c === 'H' && z === 1 ? '#f9c4cf' : '#e8506a']])));
visor3d($('heroCubo'), cubosCorazon);

// Dibujo de muestra en la ventana de Studio.
const FLOR = ['..rrr..', '.rryrr.', '..rrr..', '...g...', '.ggggg.', '..ggg..', '...g...'], PAL = { r: '#ff5c8a', y: '#ffdd00', g: '#1de600' };
$('pixeles').innerHTML = FLOR.flatMap(f => [...f].map(c => `<i${PAL[c] ? ` style="background:${PAL[c]}"` : ''}></i>`)).join('');

/* ---------- Catálogo ---------- */
let modelos = [];
const precio = m => m.prices && m.prices.p2 != null ? Number(m.prices.p2) : null;
// Imagen del catálogo: la figura generada como en Studio, centrada y completa. La foto real se ve en la ficha.
function tarjeta(m) {
  const c = m.canvas || {}, p = precio(m), medida = c.width && c.height ? `${c.width * 2} × ${c.height * 2} cm` : '';
  if (m.img === undefined) m.img = imagenFigura(cubosDe({ cells: m.cells })) || m.thumb || null;   // se dibuja una sola vez por modelo
  const src = m.img;
  return `<a class="card" href="modelo.html?id=${encodeURIComponent(m.id)}">
    <div class="card-img">${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : '<div class="sin-img" aria-hidden="true"></div>'}${m.foto ? '<span class="sello">+ foto real</span>' : ''}</div>
    <div class="card-txt"><h3>${esc(m.name)}</h3>${medida ? `<p class="meta">Desde ${medida}</p>` : ''}
    <p class="precio">${p != null ? `<small>desde</small> ${dinero(p)}` : '<small>Precio a cotizar</small>'}</p></div></a>`;
}
function pintarCatalogo() {
  const q = $('buscar').value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), orden = $('orden').value;
  const sinAcento = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let l = modelos.filter(m => !q || sinAcento(m.name).includes(q) || sinAcento(m.descripcion).includes(q));
  const pr = (m, alto) => precio(m) ?? (alto ? -Infinity : Infinity);
  if (orden === 'barato') l = [...l].sort((a, b) => pr(a) - pr(b));
  if (orden === 'caro') l = [...l].sort((a, b) => pr(b, 1) - pr(a, 1));
  if (orden === 'nombre') l = [...l].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  $('grid').innerHTML = l.length ? l.map(tarjeta).join('')
    : modelos.length ? `<div class="vacio"><p>Ningún modelo coincide con «${esc($('buscar').value)}».</p><p>¿Lo quieres? <a href="#contacto">Pídenoslo</a> o <a data-studio>diséñalo en Studio</a>.</p></div>`
    : '<div class="vacio"><p>Pronto habrá modelos aquí.</p><p>Mientras, <a href="#contacto">escríbenos</a> o <a data-studio>diseña el tuyo en Studio</a>.</p></div>';
  enlacesNegocio();
}
async function cargarCatalogo() {
  try { modelos = await rpc('catalogo') || []; pintarCatalogo(); }
  catch (e) {
    console.error(e);
    $('grid').innerHTML = '<div class="vacio"><p>No pudimos cargar el catálogo.</p><p><button class="btn" id="reintentar">Intentar de nuevo</button></p></div>';
    $('reintentar').onclick = () => { $('grid').innerHTML = '<div class="carga" role="status">Cargando modelos…</div>'; cargarCatalogo(); };
  }
}
$('buscar').oninput = pintarCatalogo; $('orden').onchange = pintarCatalogo;
cargarCatalogo();

formularioSolicitud($('formContacto'));

/* ---------- Puntos de entrega ---------- */
const urlMapa = q => 'https://maps.google.com/maps?q=' + encodeURIComponent(q) + '&z=16&output=embed';
function verPunto(i) {
  $('mapa').src = urlMapa(PUNTOS[i].q); $('mapa').title = 'Mapa: ' + PUNTOS[i].nombre;
  document.querySelectorAll('#puntos button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
}
$('puntos').innerHTML = PUNTOS.map((p, i) => `<li><button type="button" data-i="${i}"><b>${esc(p.nombre)}</b><small>${esc(p.lugar)}</small></button>
  <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.q)}" target="_blank" rel="noopener" aria-label="Abrir ${esc(p.nombre)} en Google Maps">Abrir ↗</a></li>`).join('');
$('puntos').onclick = e => { const b = e.target.closest('button'); if (b) verPunto(+b.dataset.i); };
verPunto(0);
