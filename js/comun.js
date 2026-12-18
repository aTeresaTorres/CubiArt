'use strict';
/* ============ CUBI ART · Código compartido de la página ============ */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sb = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
const dinero = n => n == null || n === '' || isNaN(n) ? null : '$' + Number(n).toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const TAMANOS = [2, 3];                              // cm por lado de cada cubo

async function rpc(nombre, args) {
  if (!sb) throw new Error('sin conexión');
  const { data, error } = await sb.rpc(nombre, args); if (error) throw error; return data;
}

// Enlaces del negocio que dependen de la configuración.
function enlacesNegocio() {
  const ig = 'https://instagram.com/' + encodeURIComponent(INSTAGRAM);
  document.querySelectorAll('[data-ig]').forEach(a => { a.href = ig; a.target = '_blank'; a.rel = 'noopener'; });
  document.querySelectorAll('[data-ig-user]').forEach(e => { e.textContent = '@' + INSTAGRAM; });
  document.querySelectorAll('[data-correo]').forEach(a => { a.href = 'mailto:' + CORREO; });
  document.querySelectorAll('[data-correo-txt]').forEach(e => { e.textContent = CORREO; });
  document.querySelectorAll('[data-studio]').forEach(a => { a.href = STUDIO_URL; a.target = '_blank'; a.rel = 'noopener'; });
  const anio = $('anio'); if (anio) anio.textContent = new Date().getFullYear();
}

/* ---------- Dibujos (.cub) ---------- */
// Cubos de un dibujo como lista [x, y, z, color]. La versión 1 del .cub no tiene capas (z = 0).
const cubosDe = d => (d && Array.isArray(d.cells) ? d.cells : []).filter(c => /^#[0-9a-f]{6}$/i.test(c.color)).map(c => [c.x | 0, c.y | 0, c.z | 0, c.color.toLowerCase()]);
// Tamaño en cubos: ancho, alto y profundidad (capas).
function medidas(cubos) {
  if (!cubos.length) return [0, 0, 0];
  const r = i => Math.max(...cubos.map(c => c[i])) - Math.min(...cubos.map(c => c[i])) + 1;
  return [r(0), r(1), r(2)];
}
// Colores que usa el dibujo, del más usado al menos usado.
function coloresDe(cubos) {
  const n = new Map(); for (const c of cubos) n.set(c[3], (n.get(c[3]) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]).map(([hex, cuantos]) => ({ hex, cuantos }));
}

/* ---------- Visor 3D (proyección ortogonal, igual que en Studio) ---------- */
const CARAS = [
  [[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], -.2], [[-1, 0, 0], [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]], -.2],
  [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], .22], [[0, 1, 0], [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]], -.35],
  [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], 0], [[0, 0, -1], [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], 0]];
const punto = (a, p) => a[0] * p[0] + a[1] * p[1] + a[2] * p[2];
function tono(hex, f) {
  const n = [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f); });
  return `rgb(${n})`;
}
function ejes(giro, alto) {
  const c = Math.cos(giro), s = Math.sin(giro), C = Math.cos(alto), A = Math.sin(alto);
  return { x: [c, 0, s], y: [-s * A, C, c * A], z: [-s * C, -A, c * C] };
}

const VISTA_3D = { giro: -0.6, alto: 0.45 }, VISTA_FRENTE = { giro: 0, alto: 0 };
// Datos fijos de una figura: qué lugares están llenos, su caja y su centro.
function figura(cubos) {
  const min = [0, 1, 2].map(i => Math.min(...cubos.map(c => c[i]))), max = [0, 1, 2].map(i => Math.max(...cubos.map(c => c[i])) + 1);
  return { cubos, lleno: new Set(cubos.map(([x, y, z]) => x + ',' + y + ',' + z)), min, max, centro: min.map((v, i) => (v + max[i]) / 2),
    tam: max.map((v, i) => v - min[i]), diag: Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) || 1 };
}
// Con una capa se ve de frente; con varias, en 3D.
const vistaDe = f => f.tam[2] > 1 ? VISTA_3D : VISTA_FRENTE;
// Proyecta un punto del dibujo a la pantalla. (ox, oy) = dónde cae el centro de la figura.
const proyector = (f, cam, px, ox, oy) => { const e = ejes(cam.giro, cam.alto); return p => { const v = [p[0] - f.centro[0], p[1] - f.centro[1], p[2] - f.centro[2]]; return [ox + punto(e.x, v) * px, oy + punto(e.y, v) * px]; }; };
// Esquinas de la caja, proyectadas con px = 1 y centro en (0, 0): sirven para medir cuánto ocupa en pantalla.
function cajaEnPantalla(f, cam) {
  const pr = proyector(f, cam, 1, 0, 0), pts = [];
  for (const x of [f.min[0], f.max[0]]) for (const y of [f.min[1], f.max[1]]) for (const z of [f.min[2], f.max[2]]) pts.push(pr([x, y, z]));
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}
function dibujarFigura(g, f, cam, px, ox, oy) {
  const e = ejes(cam.giro, cam.alto), caras = CARAS.filter(([d]) => punto(e.z, d) > 1e-6), pr = proyector(f, cam, px, ox, oy), visibles = [];
  for (const [x, y, z, c] of f.cubos) {
    const ve = caras.filter(([[dx, dy, dz]]) => !f.lleno.has((x + dx) + ',' + (y + dy) + ',' + (z + dz)));
    if (ve.length) visibles.push({ p: [x, y, z], c, ve });
  }
  const dir = e.z.map(v => v < 0 ? -1 : 1);
  visibles.sort((a, b) => (a.p[0] - b.p[0]) * dir[0] || (a.p[1] - b.p[1]) * dir[1] || (a.p[2] - b.p[2]) * dir[2]);
  g.strokeStyle = '#0b1e2d'; g.lineWidth = Math.max(.6, Math.min(2.5, px / 16)); g.lineJoin = 'round';
  for (const { p, c, ve } of visibles) for (const [, esq, t] of ve) {
    g.beginPath(); for (const q of esq) g.lineTo(...pr([p[0] + q[0], p[1] + q[1], p[2] + q[2]]));
    g.closePath(); g.fillStyle = tono(c, t); g.fill(); g.stroke();
  }
}
// Imagen cuadrada de la figura, centrada y completa (para el catálogo).
function imagenFigura(cubos, lado = 480) {
  if (!cubos.length) return null;
  const f = figura(cubos), cam = vistaDe(f), b = cajaEnPantalla(f, cam), px = lado * .84 / Math.max(b.x1 - b.x0, b.y1 - b.y0);
  const c = document.createElement('canvas'); c.width = c.height = lado; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, lado, lado);
  dibujarFigura(g, f, cam, px, lado / 2 - (b.x0 + b.x1) / 2 * px, lado / 2 - (b.y0 + b.y1) / 2 * px);
  return c.toDataURL('image/png');
}

// Visor que se gira arrastrando. Con `regla` empieza en la vista con reglas (ancho, alto y, si tiene capas, profundidad).
// `regla()` devuelve los cm por lado de cada cubo (2 o 3).
function visor3d(canvas, cubos, { auto = true, regla = null } = {}) {
  const g = canvas.getContext('2d'), f = figura(cubos), vista = regla ? vistaDe(f) : VISTA_3D;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, cam = { ...vista };
  let girando = !regla && auto && !quieto, conRegla = !!regla, arrastre = null, ultimo = 0;

  function pintar() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    g.clearRect(0, 0, w, h); if (!cubos.length) return;
    let px = Math.min(w, h) * .86 / f.diag, ox = w / 2, oy = h / 2;
    if (conRegla) {                                  // deja espacio para las reglas y centra la figura
      const b = cajaEnPantalla(f, cam), m = 72 * dpr;
      px = Math.min((w - 2 * m) / (b.x1 - b.x0), (h - 2 * m) / (b.y1 - b.y0));
      ox = w / 2 - (b.x0 + b.x1) / 2 * px; oy = h / 2 - (b.y0 + b.y1) / 2 * px;
    }
    dibujarFigura(g, f, cam, px, ox, oy);
    if (conRegla) pintarReglas(g, dpr, regla(), f, proyector(f, cam, px, ox, oy), px, [ox, oy]);
  }
  function cuadro(t) {
    if (girando && !arrastre && document.visibilityState === 'visible') { cam.giro += Math.min(50, t - (ultimo || t)) * .0005; pintar(); }
    ultimo = t; requestAnimationFrame(cuadro);
  }
  canvas.addEventListener('pointerdown', e => { arrastre = { x: e.clientX, y: e.clientY }; girando = false; canvas.setPointerCapture(e.pointerId); canvas.classList.add('girando'); });
  canvas.addEventListener('pointermove', e => {
    if (!arrastre) return;
    cam.giro += (e.clientX - arrastre.x) * .01; cam.alto = Math.max(-1.45, Math.min(1.45, cam.alto + (e.clientY - arrastre.y) * .01));
    arrastre = { x: e.clientX, y: e.clientY }; conRegla = false; pintar(); canvas.dispatchEvent(new Event('vista'));
  });
  const soltar = () => { arrastre = null; canvas.classList.remove('girando'); };
  canvas.addEventListener('pointerup', soltar); canvas.addEventListener('pointercancel', soltar);
  new ResizeObserver(pintar).observe(canvas);
  pintar(); requestAnimationFrame(cuadro);
  return {
    pintar, get conRegla() { return conRegla; },
    girar() { Object.assign(cam, VISTA_3D); conRegla = false; girando = !quieto; pintar(); },
    regla() { Object.assign(cam, vista); conRegla = !!regla; girando = false; pintar(); }
  };
}

// Una regla por eje, pegada a la arista de la caja que queda por fuera: abajo para ancho y profundidad, a la izquierda para el alto.
// Una marca por centímetro (o cada 5 o 10 si no caben). `centro` = centro de la figura en pantalla.
function pintarReglas(g, dpr, n, f, pr, px, centro) {
  const color = '#c93752', sep = 14 * dpr, NOMBRE = ['ancho', 'alto', 'prof.'];
  g.save(); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 1.5 * dpr; g.lineCap = 'round';
  g.font = `700 ${13 * dpr}px Consolas, "Courier New", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let eje = 0; eje < 3; eje++) {
    const otros = [0, 1, 2].filter(i => i !== eje), aristas = [];
    for (const a of [f.min[otros[0]], f.max[otros[0]]]) for (const b of [f.min[otros[1]], f.max[otros[1]]]) {
      const p0 = [], p1 = []; p0[eje] = f.min[eje]; p1[eje] = f.max[eje]; p0[otros[0]] = p1[otros[0]] = a; p0[otros[1]] = p1[otros[1]] = b;
      const A = pr(p0), B = pr(p1); aristas.push({ A, B, mx: (A[0] + B[0]) / 2, my: (A[1] + B[1]) / 2 });
    }
    const ar = aristas.reduce((x, y) => eje === 1 ? (y.mx < x.mx ? y : x) : (y.my > x.my + .5 ? y : x));
    const dx = ar.B[0] - ar.A[0], dy = ar.B[1] - ar.A[1], largo = Math.hypot(dx, dy); if (largo < 8 * dpr) continue;   // de frente no se ve la profundidad
    let nx = -dy / largo, ny = dx / largo; if (nx * (ar.mx - centro[0]) + ny * (ar.my - centro[1]) < 0) { nx = -nx; ny = -ny; }
    const cm = f.tam[eje] * n, porCm = largo / cm, paso = porCm >= 6 * dpr ? 1 : porCm * 5 >= 6 * dpr ? 5 : 10;
    const P = t => [ar.A[0] + dx * t + nx * sep, ar.A[1] + dy * t + ny * sep];
    g.beginPath(); g.moveTo(...P(0)); g.lineTo(...P(1));
    for (let k = 0; k <= cm; k += paso) { const l = (k % (paso * 5) === 0 || k === cm ? 9 : 5) * dpr, [x, y] = P(k / cm); g.moveTo(x, y); g.lineTo(x + nx * l, y + ny * l); }
    if (cm % paso) { const l = 9 * dpr, [x, y] = P(1); g.moveTo(x, y); g.lineTo(x + nx * l, y + ny * l); }
    g.stroke();
    let ang = Math.atan2(dy, dx); if (ang > Math.PI / 2) ang -= Math.PI; if (ang <= -Math.PI / 2) ang += Math.PI;
    g.save(); g.translate(ar.mx + nx * (sep + 22 * dpr), ar.my + ny * (sep + 22 * dpr)); g.rotate(ang);
    g.fillText(cm + ' cm' + (f.tam[2] > 1 ? ' ' + NOMBRE[eje] : ''), 0, 0); g.restore();
  }
  g.restore();
}

/* ---------- Formulario de solicitud (sin pagos) ---------- */
const MEDIOS = {
  instagram: { label: 'Instagram', ph: '@tu_usuario', tipo: 'text', ok: v => /^@?[a-z0-9._]{1,30}$/i.test(v), err: 'Escribe tu usuario de Instagram (letras, números, punto o guion bajo).' },
  whatsapp: { label: 'WhatsApp', ph: '312 123 4567', tipo: 'tel', ok: v => /^\+?[\d\s()-]{10,20}$/.test(v) && v.replace(/\D/g, '').length >= 10, err: 'Escribe tu número de WhatsApp con lada (10 dígitos o más).' },
  correo: { label: 'Correo', ph: 'tu@correo.com', tipo: 'email', ok: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), err: 'Escribe un correo válido.' }
};
// `modelo` = { id, name } si se pide un modelo del catálogo; sin él es una consulta o un diseño propio.
function formularioSolicitud(raiz, modelo = null) {
  const id = p => raiz.id + '-' + p;
  raiz.innerHTML = `<form novalidate>
    ${modelo ? `<div class="dos"><label>Tamaño del cubo<select name="tamano"><option value="2x2">2x2 cm</option><option value="3x3">3x3 cm</option><option value="no sé">Aún no sé</option></select></label>
      <label>Cantidad<input name="cantidad" type="number" min="1" max="99" value="1" inputmode="numeric"></label></div>` : ''}
    ${modelo ? `<fieldset><legend>¿Cómo lo quieres recibir?</legend><div class="medios"><label class="medio"><input type="radio" name="entrega" value="punto" checked><span>En un punto de entrega</span></label><label class="medio"><input type="radio" name="entrega" value="domicilio"><span>A domicilio (costo extra)</span></label></div>
      <p class="nota izq">Solo entregamos en ${MUNICIPIOS}.</p></fieldset>` : ''}
    <label>Tu nombre<input name="nombre" autocomplete="name" maxlength="80" required></label>
    <fieldset><legend>¿Por dónde te contactamos?</legend><div class="medios">${Object.entries(MEDIOS).map(([k, m], i) => `<label class="medio"><input type="radio" name="medio" value="${k}" ${i ? '' : 'checked'}><span>${m.label}</span></label>`).join('')}</div></fieldset>
    <label><span id="${id('lc')}">Tu usuario de Instagram</span><input name="contacto" id="${id('c')}" maxlength="120" required aria-labelledby="${id('lc')}"></label>
    <label>${modelo ? 'Algo que debamos saber (opcional)' : 'Cuéntanos qué necesitas'}<textarea name="mensaje" rows="4" maxlength="1000" ${modelo ? '' : 'required'} placeholder="${modelo ? 'Colores, fecha en que lo necesitas, si es regalo…' : 'Una duda, un modelo que no está en el catálogo o el diseño que hiciste en CUBI ART Studio…'}"></textarea></label>
    <label class="trampa" aria-hidden="true">No llenar<input name="web" tabindex="-1" autocomplete="off"></label>
    <p class="err" role="alert"></p>
    <button class="btn pri" type="submit">${modelo ? 'Enviar pedido' : 'Enviar mensaje'}</button>
    <p class="nota">No pedimos pagos en la página. Te escribimos para confirmar precio, colores y entrega.</p>
  </form>`;
  const f = raiz.querySelector('form'), c = f.contacto, err = f.querySelector('.err');
  const medio = () => f.medio.value, ajustar = () => { const m = MEDIOS[medio()]; c.type = m.tipo; c.placeholder = m.ph; c.autocomplete = { instagram: 'off', whatsapp: 'tel', correo: 'email' }[medio()]; $(id('lc')).textContent = 'Tu ' + { instagram: 'usuario de Instagram', whatsapp: 'número de WhatsApp', correo: 'correo' }[medio()]; };
  f.addEventListener('change', e => { if (e.target.name === 'medio') { ajustar(); c.focus(); } });
  ajustar();
  f.onsubmit = async e => {
    e.preventDefault(); err.textContent = '';
    if (f.web.value) return;                                   // lo llenó un robot
    const nombre = f.nombre.value.trim(), escrito = c.value.trim(), mensaje = f.mensaje.value.trim(), m = MEDIOS[medio()];
    const cantidad = modelo ? Number(f.cantidad.value) : 1;
    if (!nombre) return fallo('Escribe tu nombre.', f.nombre);
    if (!m.ok(escrito)) return fallo(m.err, c);
    const contacto = medio() === 'instagram' ? '@' + escrito.replace(/^@/, '') : escrito;
    if (modelo && !(Number.isInteger(cantidad) && cantidad >= 1 && cantidad <= 99)) return fallo('La cantidad debe ser de 1 a 99.', f.cantidad);
    if (!modelo && !mensaje) return fallo('Cuéntanos qué necesitas.', f.mensaje);
    const b = f.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'Enviando…';
    try {
      if (!sb) throw new Error('sin conexión');
      const uid = crypto.randomUUID ? crypto.randomUUID() : undefined, folio = uid ? uid.slice(0, 8).toUpperCase() : null;
      const { error } = await sb.from('solicitudes').insert({ id: uid, drawing_id: modelo ? modelo.id : null, diseno: modelo ? modelo.name.slice(0, 120) : null, tamano: modelo ? f.tamano.value : null, entrega: modelo ? f.entrega.value : null, cantidad, nombre, medio: medio(), contacto, mensaje: mensaje || null });
      if (error) throw error;
      // Ya quedó registrada. Ahora el cliente nos manda el mismo pedido por su medio, con el texto ya escrito.
      const ENTREGA = { punto: 'En un punto de entrega', domicilio: 'A domicilio (costo extra)' };
      const texto = [
        `Hola, CUBI ART. Acabo de ${modelo ? 'hacer un pedido' : 'mandar un mensaje'} en la página.`,
        folio && `Folio: ${folio}`,
        modelo && `Modelo: ${modelo.name}`, modelo && location.href.split('#')[0],
        modelo && `Tamaño: ${f.tamano.value === 'no sé' ? 'aún no sé' : f.tamano.value + ' cm'} · Cantidad: ${cantidad}`,
        modelo && `Entrega: ${ENTREGA[f.entrega.value]}`,
        `Nombre: ${nombre}`, `Contacto: ${m.label} ${contacto}`,
        mensaje && `${modelo ? 'Comentarios' : 'Mensaje'}: ${mensaje}`
      ].filter(Boolean).join('\n');
      exito(raiz, { modelo, nombre, contacto, medio: medio(), folio, texto });
    } catch (x) {
      console.error(x); b.disabled = false; b.textContent = modelo ? 'Enviar pedido' : 'Enviar mensaje';
      fallo('No se pudo enviar. Revisa tu conexión e intenta de nuevo, o escríbenos por Instagram.');
    }
  };
  function fallo(t, campo) { err.textContent = t; if (campo) campo.focus(); }
}

// Canales para mandarnos el pedido ya escrito. Instagram no deja escribir el mensaje por adelantado:
// se copia al portapapeles y el cliente solo lo pega.
const CANALES = {
  instagram: { label: 'Instagram', url: () => 'https://ig.me/m/' + encodeURIComponent(INSTAGRAM), copiar: true },
  whatsapp: { label: 'WhatsApp', url: t => WHATSAPP && 'https://wa.me/' + WHATSAPP.replace(/\D/g, '') + '?text=' + encodeURIComponent(t) },
  correo: { label: 'correo', url: (t, folio) => 'mailto:' + CORREO + '?subject=' + encodeURIComponent('Pedido CUBI ART' + (folio ? ' · folio ' + folio : '')) + '&body=' + encodeURIComponent(t) }
};
function exito(raiz, { modelo, nombre, contacto, medio, folio, texto }) {
  const disponibles = Object.keys(CANALES).filter(k => CANALES[k].url(texto, folio));
  const orden = [medio, ...disponibles.filter(k => k !== medio)].filter(k => disponibles.includes(k));
  const boton = (k, i) => `<a class="btn ${i ? '' : 'pri'} ancho" data-canal="${k}" href="${esc(CANALES[k].url(texto, folio))}" target="_blank" rel="noopener">${i ? 'O por ' : 'Enviar por '}${CANALES[k].label}${CANALES[k].copiar ? ' (se copia el mensaje)' : ''}</a>`;
  raiz.innerHTML = `<div class="listo" tabindex="-1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 3 6.5v11L12 22l9-4.5v-11z" fill="#e8506a"/><path d="M12 2 3 6.5 12 11l9-4.5z" fill="#f58a9c"/><path d="M12 11v11l9-4.5v-11z" fill="#c93752"/></svg>
    <h3>¡Listo, ${esc(nombre.split(' ')[0])}! Tu ${modelo ? 'pedido' : 'mensaje'} quedó registrado${folio ? ` con el folio <b>${folio}</b>` : ''}.</h3>
    <p><b>Último paso:</b> mándanos este mensaje para atenderte más rápido. Ya está escrito con tus datos.</p>
    <pre class="msj" id="${raiz.id}-msj">${esc(texto)}</pre>
    <div class="canales">${orden.map(boton).join('')}<button class="btn chico" type="button" data-copiar>Copiar mensaje</button></div>
    <p class="nota" role="status" data-aviso>Si no lo mandas, igual te escribiremos por ${MEDIOS[medio].label} a <b>${esc(contacto)}</b>.</p></div>`;
  const aviso = raiz.querySelector('[data-aviso]');
  const copiar = async () => { try { await navigator.clipboard.writeText(texto); return true; } catch { return false; } };
  raiz.querySelector('[data-copiar]').onclick = async () => { aviso.textContent = await copiar() ? 'Mensaje copiado.' : 'No se pudo copiar: selecciona el texto y cópialo.'; };
  raiz.querySelector('[data-canal=instagram]')?.addEventListener('click', async () => {
    aviso.textContent = await copiar() ? 'Mensaje copiado: en el chat de Instagram mantén presionado y elige «Pegar».' : 'Copia el mensaje de arriba y pégalo en el chat de Instagram.';
  });
  enlacesNegocio(); raiz.querySelector('.listo').focus();
}

// Menú del encabezado en celular.
function menuMovil() {
  const b = $('abrirMenu'), n = $('nav'); if (!b) return;
  b.onclick = () => { const a = n.classList.toggle('abierto'); b.setAttribute('aria-expanded', a); };
  n.addEventListener('click', e => { if (e.target.closest('a')) { n.classList.remove('abierto'); b.setAttribute('aria-expanded', 'false'); } });
}
