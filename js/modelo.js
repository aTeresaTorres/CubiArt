'use strict';
/* ============ CUBI ART · Ficha de un modelo ============ */
enlacesNegocio(); menuMovil();

const idModelo = new URLSearchParams(location.search).get('id');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function noEncontrado(texto) {
  document.title = 'Modelo no disponible · CUBI ART';
  $('ficha').innerHTML = `<div class="vacio grande"><h1>${texto}</h1><p>Puede que ya no esté en el catálogo.</p><p><a class="btn pri" href="./#catalogo">Ver el catálogo</a></p></div>`;
}


function mostrar(m) {
  const d = m.data || {}, cubos = cubosDe(d), [an, al, pr] = medidas(cubos), precios = d.prices || {};
  let n = 2;                                         // tamaño de cubo que mide la regla
  document.title = m.name + ' · CUBI ART';
  const desc = document.querySelector('meta[name=description]'); if (desc && m.descripcion) desc.content = m.descripcion.slice(0, 160);
  const opcion = k => {
    const p = dinero(precios['p' + k]);
    const fila = (t, v) => `<span class="fila"><span>${t}</span><b>${v} cm</b></span>`;
    return `<button type="button" class="opcion" data-n="${k}" aria-pressed="${k === n}"><span class="op-t">Cubo de ${k}x${k} cm</span><span class="precio">${p || '<small>Precio a cotizar</small>'}</span>
      ${fila('Ancho', an * k)}${fila('Alto', al * k)}${fila('Profundidad', pr * k)}<small class="aprox">(aprox., puede quedar 1-2 cm más grande)</small></button>`;
  };
  const tabs = m.foto && cubos.length;            // primero el modelo 3D; la foto real es opcional
  $('ficha').innerHTML = `
    <nav class="migas" aria-label="Ruta"><a href="./#catalogo">Catálogo</a> <span aria-hidden="true">/</span> <span aria-current="page">${esc(m.name)}</span></nav>
    <div class="ficha-grid">
      <div class="ficha-vista">
        ${tabs ? '<div class="tabs" role="tablist"><button role="tab" id="t3d" aria-selected="true">Modelo 3D</button><button role="tab" id="tFoto" aria-selected="false">Foto real</button></div>' : ''}
        <div class="visor">
          ${cubos.length ? '<canvas id="v3d" role="img" aria-label="Vista del modelo con reglas en centímetros. Arrastra para girarla."></canvas>' : ''}
          ${m.foto ? `<img id="vFoto" class="foto" src="${esc(m.foto)}" alt="Foto de ${esc(m.name)} terminado" ${cubos.length ? 'hidden' : ''}>` : !cubos.length && m.thumb ? `<img src="${esc(m.thumb)}" alt="${esc(m.name)}">` : ''}
        </div>
        ${cubos.length ? `<div class="visor-acts" id="acts3d">
          <div class="seg" role="group" aria-label="Medir con cubo de"><button data-n="2" aria-pressed="true">2x2 cm</button><button data-n="3" aria-pressed="false">3x3 cm</button></div>
          <button class="btn chico" id="vRegla" hidden>Ver reglas</button><button class="btn chico" id="vGirar">Girar en 3D</button></div>
          <p class="pista" id="pista3d">Reglas en cm${pr > 1 ? ': ancho, alto y profundidad' : ''}. Arrastra para girar la figura.</p>` : ''}
        ${m.instagram ? `<a class="ig-link" href="${esc(m.instagram)}" target="_blank" rel="noopener">Ver la publicación en Instagram ↗</a>` : ''}
      </div>
      <div class="ficha-info">
        <h1>${esc(m.name)}</h1>
        ${m.descripcion ? `<p class="lead">${esc(m.descripcion)}</p>` : ''}
        <div class="opciones">${TAMANOS.map(opcion).join('')}</div>
        <p class="nota">Puedes pedir otros colores.</p>
        <a class="btn pri ancho" href="#pedir">Pedir este modelo</a>
        <p class="nota entrega-nota">Entregamos solo en Colima y Villa de Álvarez: a domicilio (costo extra) o en un <a href="./#entregas">punto de entrega</a>.</p>
      </div>
    </div>
    <section id="pedir" class="tarjeta pedir">
      <h2>Pedir «${esc(m.name)}»</h2>
      <p class="sub">Déjanos tus datos y te escribimos para confirmar precio, colores y entrega. No se paga nada aquí.</p>
      <div id="formPedido"></div>
      <p class="nota">¿Prefieres escribirnos tú? Instagram: <a data-ig><span data-ig-user></span></a> · Correo: <a data-correo><span data-correo-txt></span></a></p>
    </section>`;
  enlacesNegocio();
  formularioSolicitud($('formPedido'), { id: m.id, name: m.name });
  if (!cubos.length) return;

  const v = visor3d($('v3d'), cubos, { regla: () => n });
  const marcar = () => {
    document.querySelectorAll('[data-n]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === n));
    $('vRegla').hidden = v.conRegla; $('vGirar').hidden = !v.conRegla;
  };
  const verTab = foto => {
    if (!tabs) return;
    $('t3d').setAttribute('aria-selected', !foto); $('tFoto').setAttribute('aria-selected', foto);
    $('vFoto').hidden = !foto; $('v3d').hidden = $('acts3d').hidden = $('pista3d').hidden = foto; if (!foto) v.pintar();
  };
  document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { n = +b.dataset.n; verTab(false); v.regla(); marcar(); const sel = document.querySelector('#formPedido select[name=tamano]'); if (sel) sel.value = n + 'x' + n; });
  $('vRegla').onclick = () => { v.regla(); marcar(); };
  $('vGirar').onclick = () => { v.girar(); marcar(); };
  $('v3d').addEventListener('vista', marcar);
  if (tabs) { $('t3d').onclick = () => verTab(false); $('tFoto').onclick = () => verTab(true); }
}

(async () => {
  if (!idModelo || !UUID.test(idModelo)) return noEncontrado('No encontramos este modelo');
  try {
    const [m] = await rpc('modelo', { p_id: idModelo }) || [];
    if (!m) return noEncontrado('Este modelo no está disponible');
    mostrar(m);
  } catch (e) {
    console.error(e);
    $('ficha').innerHTML = '<div class="vacio grande"><h1>No pudimos cargar el modelo</h1><p>Revisa tu conexión e intenta de nuevo.</p><p><button class="btn pri" onclick="location.reload()">Intentar de nuevo</button></p></div>';
  }
})();
