/* ==========================================================================
   BARAKAH RADIO · contenido de radio.albarakah.com.co desde el panel · v1
   Se carga después del script principal de index.html y usa sus utilidades
   ($, $$, esc, avisar, bloquear, desbloquear, cargando, abrirModal, llamarAdmin, prepararImagen, RADIO, MODO_DEMO…).
   Servidor: archivo "Radio" (Radio.gs) del Apps Script "Boletería Barakah" (copia en el repo barakahco, servidor/Radio.gs).
   Pestañas: Encabezado, Programación, Podcasts y directos, Noticias, Dedicatorias.
   Cada cambio publicado pide a Cloudflare una compilación nueva del sitio (1 o 2 minutos).
   ========================================================================== */
'use strict';
const RP = {datos: null, sitio: null, dia: 'lunes', editarEp: undefined, editarNt: undefined, filtroDed: 'PENDIENTE'};
const RP_DIAS = [['lunes', 'Lunes'], ['martes', 'Martes'], ['miercoles', 'Miércoles'], ['jueves', 'Jueves'], ['viernes', 'Viernes'], ['sabado', 'Sábado'], ['domingo', 'Domingo']];
const RP_TIPOS = [['automatico', 'Automático'], ['vivo', 'En vivo'], ['pregrabado', 'Pregrabado']];
const rpHora = h => h === 0 || h === 24 ? '12:00 a. m.' : h === 12 ? '12:00 m.' : (h % 12) + ':00 ' + (h < 12 ? 'a. m.' : 'p. m.');
const rpAbs = u => !u ? '' : /^https:\/\//.test(u) ? u : u.charAt(0) === '/' ? RADIO.pagina + u : '';
const rpChip = (t, c) => `<span class="chip ${c || ''}">${esc(t)}</span>`;
const rpCampo = (id, label, val, max, ph = '', extra = '') => `<div class="campo"><label for="${id}">${label}</label><input id="${id}" maxlength="${max}" value="${esc(val == null ? '' : val)}" placeholder="${esc(ph)}" ${extra}></div>`;

async function rpCargar(forzar) {
  if (RP.datos && !forzar) return RP.datos;
  const [d, s] = await Promise.all([llamarAdmin('radioAdmin'),
    fetch(RADIO.pagina + '/datos/sitio.json?t=' + Date.now(), {cache: 'no-store'}).then(r => r.ok ? r.json() : null).catch(() => null)]);
  RP.datos = d; RP.sitio = s || {carrusel: {diapositivas: []}, programas: [], dias: {}, locutores: [{id: 'sara', nombre: 'Sara'}, {id: 'oved', nombre: 'Oved López'}]};
  return d;
}
function rpRespuesta(r) { avisar(r.mensaje || 'Guardado.', r.publicado === false ? 'info' : 'ok', 9000); }

/* Barra común: estado de la conexión con Cloudflare, publicar y probar Telegram */
function rpBarra(d, texto) {
  return `<div class="nota" style="margin-bottom:16px">${texto}
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px">
        ${d.hook ? rpChip('✓ Publicación automática conectada', 'chip-ok') : rpChip('⚠ Falta conectar Cloudflare (RADIO_DEPLOY_HOOK)', 'chip-aviso')}
        ${d.ultimaPublicacion ? `<span class="mini secundario">Última actualización: ${esc(fechaHora(d.ultimaPublicacion.split(' · ')[0]))}</span>` : ''}
        <button class="btn btn-sec btn-peq" type="button" data-rp="publicar">Publicar cambios ahora</button>
        <a class="btn btn-sec btn-peq" href="${esc(RADIO.pagina)}" target="_blank" rel="noopener">Ver la radio</a></div></div>`;
}
function rpEventosBarra(caja) {
  const b = $('[data-rp="publicar"]', caja);
  if (b) b.addEventListener('click', async () => { bloquear(b, 'Publicando…'); try { rpRespuesta(await llamarAdmin('radioPublicar')); RP.datos = null; } catch (err) { avisar(err.message, 'error'); } desbloquear(b); });
}

/* ---------- 1. Encabezado (carrusel de la portada) ---------- */
async function adminRadioEncabezado(caja) {
  const d = await rpCargar(true);
  const base = (d.encabezado && d.encabezado.diapositivas && d.encabezado.diapositivas.length) ? d.encabezado : (RP.sitio.carrusel || {diapositivas: []});
  const lista = (base.diapositivas || []).map(x => ({titulo: x.titulo || '', texto: x.texto || '', imagen: rpAbs(x.imagen), alt: x.alt || '', boton: x.boton || '', accion: x.accion === 'vivo' ? 'vivo' : '', enlace: x.enlace || '', modo: x.modo === 'completa' ? 'completa' : 'lado', mostrarBoton: x.mostrarBoton !== false}));
  caja.innerHTML = rpBarra(d, `Carrusel de la portada de <a href="${esc(RADIO.pagina)}" target="_blank" rel="noopener">radio.albarakah.com.co</a>. De 1 a 7 diapositivas. Elige el diseño de cada diapositiva: «Foto a un lado» (la imagen se ve completa sobre un fondo difuminado; 1600 × 900 px) o «Imagen completa» (la imagen cubre todo el espacio y el texto va encima; recomendado 2400 × 1000 px, con lo importante al centro). Sin imagen se usa el logo.`) +
    `<form id="rp-enc" novalidate><div id="rp-dias" style="display:grid;gap:12px"></div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:end;margin-top:12px">
        <button class="btn btn-sec btn-peq" type="button" id="rp-add">+ Agregar diapositiva</button>
        <div class="campo" style="margin:0"><label for="rp-int">Segundos por diapositiva</label><input id="rp-int" type="number" min="3" max="15" value="${esc(base.intervaloSegundos || 6)}" style="width:90px"></div></div>
      <div class="acciones" style="justify-content:flex-start;margin-top:14px"><button class="btn" type="submit" id="rp-enc-ok">Publicar encabezado</button></div></form>`;
  rpEventosBarra(caja);
  const leer = () => $$('[data-dia]', caja).forEach(art => { const k = +art.dataset.dia; ['titulo', 'texto', 'boton', 'enlace', 'alt', 'accion', 'modo'].forEach(c => { lista[k][c] = $(`[data-c="${c}"]`, art).value; }); lista[k].mostrarBoton = $(`[data-c="mostrarBoton"]`, art).value !== 'no'; });
  const pintar = () => {
    $('#rp-dias').innerHTML = lista.map((x, k) => `<article class="tarjeta" data-dia="${k}" style="margin:0;display:grid;gap:10px;grid-template-columns:minmax(160px,240px) 1fr">
        <div style="display:grid;gap:8px;align-content:start">
          ${x.imagen ? `<img src="${esc(x.imagen)}" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:8px;border:1px solid var(--borde)">` : '<div class="nota mini" style="aspect-ratio:16/9;display:grid;place-items:center;margin:0">Sin imagen (logo)</div>'}
          <label class="btn btn-sec btn-peq" style="cursor:pointer">${x.imagen ? 'Cambiar imagen' : 'Subir imagen'}<input type="file" data-img="${k}" accept="image/jpeg,image/png,image/webp" hidden></label>
          ${x.imagen ? `<button class="btn btn-sec btn-peq" type="button" data-sinimg="${k}">Quitar imagen</button>` : ''}</div>
        <div style="display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">
          <div class="campo" style="margin:0"><label class="mini">Título *</label><input data-c="titulo" maxlength="80" value="${esc(x.titulo)}" aria-label="Título de la diapositiva ${k + 1}"></div>
          <div class="campo" style="margin:0;grid-column:1/-1"><label class="mini">Texto (Enter para un párrafo nuevo; máximo 500 caracteres)</label><textarea data-c="texto" rows="5" maxlength="500" aria-label="Texto de la diapositiva ${k + 1}" style="min-height:120px;resize:vertical">${esc(x.texto)}</textarea></div>
          <div class="campo" style="margin:0"><label class="mini">Texto del botón</label><input data-c="boton" maxlength="40" value="${esc(x.boton)}" placeholder="Escuchar en vivo" aria-label="Botón de la diapositiva ${k + 1}"></div>
          <div class="campo" style="margin:0"><label class="mini">El botón…</label><select data-c="accion" aria-label="Acción del botón ${k + 1}"><option value="vivo" ${x.accion === 'vivo' ? 'selected' : ''}>Pone la radio en vivo</option><option value="" ${x.accion !== 'vivo' ? 'selected' : ''}>Abre un enlace</option></select></div>
          <div class="campo" style="margin:0"><label class="mini">Enlace (si abre un enlace)</label><input data-c="enlace" maxlength="300" value="${esc(x.enlace)}" placeholder="/dedicatorias/ o https://…" aria-label="Enlace del botón ${k + 1}"></div>
          <div class="campo" style="margin:0"><label class="mini">Botón</label><select data-c="mostrarBoton" aria-label="Mostrar botón en la diapositiva ${k + 1}"><option value="si" ${x.mostrarBoton !== false ? 'selected' : ''}>Mostrar botón</option><option value="no" ${x.mostrarBoton === false ? 'selected' : ''}>Sin botón</option></select></div>
          <div class="campo" style="margin:0"><label class="mini">Diseño</label><select data-c="modo" aria-label="Diseño de la diapositiva ${k + 1}"><option value="lado" ${x.modo !== 'completa' ? 'selected' : ''}>Foto a un lado</option><option value="completa" ${x.modo === 'completa' ? 'selected' : ''}>Imagen completa con texto encima</option></select></div>
          <div class="campo" style="margin:0"><label class="mini">Descripción de la imagen (personas ciegas)</label><input data-c="alt" maxlength="160" value="${esc(x.alt)}" aria-label="Descripción de la imagen ${k + 1}"></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;grid-column:1/-1"><button class="btn btn-sec btn-peq" type="button" data-mover="-1" data-k="${k}" ${k ? '' : 'disabled'}>↑ Subir</button><button class="btn btn-sec btn-peq" type="button" data-mover="1" data-k="${k}" ${k < lista.length - 1 ? '' : 'disabled'}>↓ Bajar</button><button class="btn btn-peligro btn-peq" type="button" data-quitar="${k}">Quitar</button></div></div></article>`).join('')
      || '<div class="nota">Aún no hay diapositivas. Agrega la primera.</div>';
    $('#rp-add').style.display = lista.length >= 7 ? 'none' : '';
  };
  $('#rp-add').addEventListener('click', () => { leer(); lista.push({titulo: '', texto: '', imagen: '', alt: '', boton: 'Escuchar en vivo', accion: 'vivo', enlace: '', modo: 'lado', mostrarBoton: true}); pintar(); });
  $('#rp-dias').addEventListener('click', ev => {
    const q = ev.target.closest('[data-quitar]'), m = ev.target.closest('[data-mover]'), s = ev.target.closest('[data-sinimg]'); if (!q && !m && !s) return; leer();
    if (q) lista.splice(+q.dataset.quitar, 1);
    if (s) lista[+s.dataset.sinimg].imagen = '';
    if (m) { const k = +m.dataset.k, j = k + +m.dataset.mover; [lista[k], lista[j]] = [lista[j], lista[k]]; }
    pintar();
  });
  $('#rp-dias').addEventListener('change', async ev => {
    const inp = ev.target.closest('[data-img]'); if (!inp || !inp.files[0]) return; leer();
    const l = inp.parentElement; l.style.opacity = .6;
    try { const url = await prepararImagen(inp.files[0], 2000); lista[+inp.dataset.img].imagen = MODO_DEMO ? url : await llamarAdmin('radioSubirImagen', {nombre: inp.files[0].name, tipo: 'image/jpeg', base64: url.split(',')[1]}); pintar(); avisar('Imagen lista. Pulsa Publicar encabezado.', 'ok'); }
    catch (err) { avisar(err.message, 'error'); l.style.opacity = 1; }
  });
  $('#rp-enc').addEventListener('submit', async ev => {
    ev.preventDefault(); leer();
    if (!lista.length || lista.some(x => !x.titulo.trim())) { avisar('Cada diapositiva necesita un título.', 'error'); return; }
    if (lista.some(x => x.mostrarBoton && x.accion !== 'vivo' && !/^(https:\/\/|\/|#)/.test(x.enlace.trim()))) { avisar('Si el botón abre un enlace, escribe uno que empiece por https:// o por / (página de la radio).', 'error', 8000); return; }
    const b = $('#rp-enc-ok'); bloquear(b, 'Publicando…');
    try { rpRespuesta(await llamarAdmin('radioGuardarEncabezado', {encabezado: {intervaloSegundos: +$('#rp-int').value || 6, diapositivas: lista}})); }
    catch (err) { avisar(err.message, 'error', 8000); }
    desbloquear(b);
  });
  pintar();
}

/* ---------- 2. Programación (programas y parrilla de cada día) ---------- */
async function adminRadioProgramacion(caja) {
  const d = await rpCargar(true);
  const fuente = d.programacion || {programas: RP.sitio.programas, dias: RP.sitio.dias};
  const progs = (fuente.programas || []).map(p => Object.assign({id: '', nombre: '', descripcion: '', tipo: 'automatico', locutor: 'sara', color: '#6b3d7a', imagen: '', podcast: false}, p));
  const dias = {}; RP_DIAS.forEach(([k]) => { dias[k] = ((fuente.dias || {})[k] || []).map(f => ({inicio: +f.inicio, fin: +f.fin, programa: f.programa})); if (!dias[k].length) dias[k] = [{inicio: 0, fin: 24, programa: (progs[0] || {}).id || ''}]; });
  const locs = (RP.sitio.locutores || []).length ? RP.sitio.locutores : [{id: 'sara', nombre: 'Sara'}, {id: 'oved', nombre: 'Oved López'}];
  caja.innerHTML = rpBarra(d, `Programación de <a href="${esc(RADIO.pagina)}/programacion/" target="_blank" rel="noopener">la radio</a> (hora de Colombia). Primero los programas; después, la parrilla de cada día. Las 24 horas de cada día deben quedar cubiertas.
      Esto cambia lo que la página muestra; la música que suena se programa en AzuraCast (Listas de reproducción).`) +
    `<div class="tarjeta" style="margin-bottom:18px;overflow-x:auto"><h2 style="font-size:1.1rem;margin-bottom:10px">Programas</h2><div id="rp-progs" style="display:grid;gap:10px;min-width:900px"></div>
      <button class="btn btn-sec btn-peq" type="button" id="rp-padd" style="margin-top:10px">+ Agregar programa</button></div>
    <div class="tarjeta"><h2 style="font-size:1.1rem;margin-bottom:10px">Parrilla por día</h2>
      <div class="pestanas" role="group" aria-label="Día" id="rp-tabs" style="margin:0 0 12px">${RP_DIAS.map(([k, n]) => `<button type="button" data-tabdia="${k}">${n}</button>`).join('')}</div>
      <div id="rp-franjas" style="display:grid;gap:8px"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn btn-sec btn-peq" type="button" id="rp-fadd">+ Agregar franja</button>
        <button class="btn btn-sec btn-peq" type="button" data-copiar="semana">Copiar este día de lunes a viernes</button><button class="btn btn-sec btn-peq" type="button" data-copiar="todos">Copiar este día a toda la semana</button></div></div>
    <div class="acciones" style="justify-content:flex-start;margin-top:14px"><button class="btn" type="button" id="rp-prog-ok">Publicar programación</button></div>`;
  rpEventosBarra(caja);
  const opcionesProg = sel => progs.map(p => `<option value="${esc(p.id)}" ${p.id === sel ? 'selected' : ''}>${esc(p.nombre || '(sin nombre)')}</option>`).join('');
  const horas = (desde, hasta, sel, fin) => { let o = ''; for (let h = desde; h <= hasta; h++) o += `<option value="${h}" ${h === sel ? 'selected' : ''}>${fin && h === 24 ? '12:00 a. m. (medianoche)' : rpHora(h)}</option>`; return o; };
  const leerProgs = () => $$('[data-prog]', caja).forEach(f => { const p = progs[+f.dataset.prog]; ['nombre', 'descripcion', 'tipo', 'locutor', 'color'].forEach(c => { p[c] = $(`[data-c="${c}"]`, f).value; }); p.podcast = $('[data-c="podcast"]', f).checked; });
  const leerFranjas = () => { dias[RP.dia] = $$('[data-franja]', caja).map(f => ({inicio: +$('[data-c="inicio"]', f).value, fin: +$('[data-c="fin"]', f).value, programa: $('[data-c="programa"]', f).value})); };
  const pintarProgs = () => {
    $('#rp-progs').innerHTML = progs.map((p, k) => `<div data-prog="${k}" style="display:grid;gap:8px;grid-template-columns:minmax(160px,1.2fr) minmax(200px,2fr) 130px 140px 60px auto auto;align-items:end;border-bottom:1px solid var(--borde);padding-bottom:10px">
        <div class="campo" style="margin:0"><label class="mini">Nombre</label><input data-c="nombre" maxlength="60" value="${esc(p.nombre)}"></div>
        <div class="campo" style="margin:0"><label class="mini">Descripción</label><input data-c="descripcion" maxlength="220" value="${esc(p.descripcion)}"></div>
        <div class="campo" style="margin:0"><label class="mini">Tipo</label><select data-c="tipo">${RP_TIPOS.map(([v, t]) => `<option value="${v}" ${p.tipo === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="campo" style="margin:0"><label class="mini">Locutor</label><select data-c="locutor">${locs.map(l => `<option value="${esc(l.id)}" ${p.locutor === l.id ? 'selected' : ''}>${esc(l.nombre)}</option>`).join('')}</select></div>
        <div class="campo" style="margin:0"><label class="mini">Color</label><input type="color" data-c="color" value="${esc(p.color)}" style="height:44px;padding:2px"></div>
        <label class="mini" style="display:flex;gap:6px;align-items:center;min-height:44px"><input type="checkbox" data-c="podcast" ${p.podcast ? 'checked' : ''}> Tiene podcast</label>
        <button class="btn btn-peligro btn-peq" type="button" data-pquitar="${k}" aria-label="Quitar ${esc(p.nombre)}">Quitar</button></div>`).join('') || '<div class="nota">Agrega el primer programa.</div>';
  };
  const pintarFranjas = () => {
    $$('[data-tabdia]', caja).forEach(b => b.setAttribute('aria-selected', b.dataset.tabdia === RP.dia));
    $('#rp-franjas').innerHTML = dias[RP.dia].map((f, k) => `<div data-franja="${k}" style="display:grid;gap:8px;grid-template-columns:150px 190px 1fr auto;align-items:end">
        <div class="campo" style="margin:0"><label class="mini">Desde</label><select data-c="inicio">${horas(0, 23, f.inicio)}</select></div>
        <div class="campo" style="margin:0"><label class="mini">Hasta</label><select data-c="fin">${horas(1, 24, f.fin, true)}</select></div>
        <div class="campo" style="margin:0"><label class="mini">Programa</label><select data-c="programa">${opcionesProg(f.programa)}</select></div>
        <button class="btn btn-peligro btn-peq" type="button" data-fquitar="${k}">Quitar</button></div>`).join('');
  };
  $('#rp-padd').addEventListener('click', () => { leerProgs(); progs.push({id: 'p-' + Math.random().toString(36).slice(2, 8), nombre: '', descripcion: '', tipo: 'automatico', locutor: 'sara', color: '#6b3d7a', imagen: '', podcast: false}); pintarProgs(); });
  $('#rp-progs').addEventListener('click', ev => {
    const q = ev.target.closest('[data-pquitar]'); if (!q) return; leerProgs(); leerFranjas();
    const p = progs[+q.dataset.pquitar], usado = RP_DIAS.filter(([k]) => dias[k].some(f => f.programa === p.id)).map(x => x[1]);
    if (usado.length) { avisar('«' + (p.nombre || 'Ese programa') + '» está en la parrilla del ' + usado.join(', ') + '. Cámbialo allí primero.', 'error', 8000); return; }
    progs.splice(+q.dataset.pquitar, 1); pintarProgs(); pintarFranjas();
  });
  $('#rp-progs').addEventListener('change', () => { leerProgs(); leerFranjas(); pintarFranjas(); }); // nombres nuevos en las listas de la parrilla
  $('#rp-tabs').addEventListener('click', ev => { const b = ev.target.closest('[data-tabdia]'); if (!b) return; leerFranjas(); RP.dia = b.dataset.tabdia; pintarFranjas(); });
  $('#rp-fadd').addEventListener('click', () => { leerFranjas(); const u = dias[RP.dia][dias[RP.dia].length - 1]; const ini = u ? Math.min(23, u.fin) : 0; dias[RP.dia].push({inicio: ini, fin: Math.min(24, ini + 1), programa: (progs[0] || {}).id}); pintarFranjas(); });
  $('#rp-franjas').addEventListener('click', ev => { const q = ev.target.closest('[data-fquitar]'); if (!q) return; leerFranjas(); dias[RP.dia].splice(+q.dataset.fquitar, 1); pintarFranjas(); });
  $$('[data-copiar]', caja).forEach(b => b.addEventListener('click', () => {
    leerFranjas(); const destino = b.dataset.copiar === 'semana' ? ['lunes', 'martes', 'miercoles', 'jueves', 'viernes'] : RP_DIAS.map(x => x[0]);
    destino.forEach(k => { dias[k] = dias[RP.dia].map(f => Object.assign({}, f)); }); avisar('Parrilla copiada. Pulsa Publicar programación para guardarla.', 'ok');
  }));
  $('#rp-prog-ok').addEventListener('click', async ev => {
    leerProgs(); leerFranjas();
    if (progs.some(p => !p.nombre.trim())) { avisar('Todos los programas necesitan nombre.', 'error'); return; }
    for (const [k, n] of RP_DIAS) {
      const h = new Array(24).fill(false); dias[k].forEach(f => { for (let i = f.inicio; i < f.fin; i++) h[i] = true; });
      if (dias[k].some(f => f.fin <= f.inicio)) { avisar(n + ': en una franja la hora final es antes de la inicial.', 'error', 8000); RP.dia = k; pintarFranjas(); return; }
      const v = h.indexOf(false); if (v >= 0) { avisar(n + ': falta programa desde las ' + rpHora(v) + '. Las 24 horas deben quedar cubiertas.', 'error', 8000); RP.dia = k; pintarFranjas(); return; }
    }
    const b = ev.currentTarget; bloquear(b, 'Publicando…');
    try { rpRespuesta(await llamarAdmin('radioGuardarProgramacion', {programacion: {programas: progs, dias}})); }
    catch (err) { avisar(err.message, 'error', 9000); }
    desbloquear(b);
  });
  pintarProgs(); pintarFranjas();
}

/* ---------- 3. Podcasts y grabaciones de directos ---------- */
function rpSubirAudio(file, progreso) {
  return new Promise(async (ok, mal) => {
    try {
      const s = await llamarAdmin('radioIniciarSubida', {tamano: file.size, mime: file.type || 'audio/mpeg', nombre: file.name, origen: location.origin});
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', s.sesion);
      xhr.upload.onprogress = e => { if (e.lengthComputable) progreso(Math.round(e.loaded / e.total * 100)); };
      xhr.onload = async () => {
        if (xhr.status !== 200 && xhr.status !== 201) return mal(new Error('Drive no recibió el audio (' + xhr.status + '). Intenta de nuevo.'));
        try { ok(await llamarAdmin('radioRegistrarAudio', {fileId: JSON.parse(xhr.responseText).id})); } catch (err) { mal(err); }
      };
      xhr.onerror = () => mal(new Error('Se cortó la conexión mientras subía el audio.'));
      xhr.send(file);
    } catch (err) { mal(err); }
  });
}
const rpDuracion = s => { s = Math.round(+s || 0); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? h + ' h ' + m + ' min' : m + ' min'; };
async function adminRadioPodcasts(caja) {
  const d = await rpCargar(true);
  const progs = (d.programacion || {}).programas || RP.sitio.programas || [];
  const nombreProg = id => (progs.find(p => p.id === id) || {}).nombre || id || '—';
  if (RP.editarEp !== undefined) return rpEditorEpisodio(caja, RP.editarEp === null ? {} : (d.episodios.find(e => e.id === RP.editarEp) || {}), progs);
  caja.innerHTML = rpBarra(d, `Episodios de <a href="${esc(RADIO.pagina)}/podcasts/" target="_blank" rel="noopener">Podcasts</a>: programas grabados y grabaciones de los directos. Los publicados también salen en el canal RSS (Spotify y Apple Podcasts).
      Para grabar un directo, en RadioBOSS activa la grabación de la transmisión y sube aquí el MP3 al terminar.`) +
    `<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;margin-bottom:12px"><button class="btn btn-dorado" type="button" id="rp-nuevo-ep">+ Nuevo episodio</button></div>
    <div class="tabla-marco"><table><thead><tr><th>Episodio</th><th>Programa</th><th>Fecha</th><th>Duración</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
    ${d.episodios.map(e => `<tr><td><b>${esc(e.titulo)}</b></td><td>${esc(nombreProg(e.programa))}</td><td>${esc(e.fecha)}</td><td>${e.duracion ? rpDuracion(e.duracion) : '—'}</td>
      <td>${e.estado === 'PUBLICADO' ? rpChip('Publicado', 'chip-ok') : rpChip('Borrador', 'chip-aviso')}</td>
      <td><button class="btn btn-peq" data-ep="editar" data-id="${esc(e.id)}">Editar</button>${e.estado === 'PUBLICADO' ? `<a class="btn btn-sec btn-peq" href="${esc(RADIO.pagina)}/podcasts/${esc(e.slug)}/" target="_blank" rel="noopener">Ver</a>` : ''}
        <button class="btn btn-peligro btn-peq" data-ep="eliminar" data-id="${esc(e.id)}">Eliminar</button></td></tr>`).join('') || '<tr><td colspan="6" class="secundario">Aún no hay episodios. Sube el primero.</td></tr>'}
    </tbody></table></div>`;
  etiquetarTablas(caja); rpEventosBarra(caja);
  $('#rp-nuevo-ep').addEventListener('click', () => { RP.editarEp = null; pintarAdmin(); });
  caja.onclick = async ev => {
    const b = ev.target.closest('[data-ep]'); if (!b) return;
    if (b.dataset.ep === 'editar') { RP.editarEp = b.dataset.id; pintarAdmin(); return; }
    if (!confirm('¿Eliminar este episodio de la página? El audio sigue guardado en Drive.')) return;
    bloquear(b, '…'); try { avisar((await llamarAdmin('radioEliminarEpisodio', {id: b.dataset.id})).mensaje, 'ok'); pintarAdmin(); } catch (err) { desbloquear(b); avisar(err.message, 'error'); }
  };
}
function rpEditorEpisodio(caja, e, progs) {
  const locs = (RP.sitio.locutores || []).length ? RP.sitio.locutores : [{id: 'oved', nombre: 'Oved López'}, {id: 'sara', nombre: 'Sara'}];
  const v = {audio: e.audio || '', bytes: +e.bytes || 0, duracion: +e.duracion || 0, fileId: e.fileId || ''};
  caja.innerHTML = `<button class="btn btn-sec btn-peq" type="button" id="rp-volver" style="margin-bottom:14px">← Volver a la lista</button>
    <form class="tarjeta form-grid" id="rp-ep" novalidate><h2 style="font-size:1.2rem;margin:0">${e.id ? 'Editar episodio' : 'Nuevo episodio'}</h2>
      ${rpCampo('ep-titulo', 'Título *', e.titulo, 140, 'La clase de ritmo 02 · El baladi')}
      <div style="display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
        <div class="campo"><label for="ep-prog">Programa</label><select id="ep-prog">${progs.map(p => `<option value="${esc(p.id)}" ${p.id === e.programa ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select></div>
        <div class="campo"><label for="ep-loc">Locutor</label><select id="ep-loc">${locs.map(l => `<option value="${esc(l.id)}" ${l.id === (e.locutor || 'oved') ? 'selected' : ''}>${esc(l.nombre)}</option>`).join('')}</select></div>
        ${rpCampo('ep-fecha', 'Fecha', e.fecha || new Date().toLocaleDateString('en-CA'), 10, '', 'type="date"')}</div>
      <div class="campo"><label for="ep-desc">Descripción</label><textarea id="ep-desc" rows="4" maxlength="1500">${esc(e.descripcion || '')}</textarea></div>
      <div class="tarjeta" style="margin:0"><h3 style="font-size:1rem;margin:0 0 8px">Audio (MP3)</h3>
        <p class="mini secundario" style="margin:0 0 10px">Sube el archivo (máximo 95 MB; un MP3 de 128 kbps de 1 hora pesa unos 57 MB) o pega el enlace directo si ya está en AzuraCast o Archive.org.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><label class="btn btn-sec btn-peq" style="cursor:pointer" id="ep-subir-lbl">Subir MP3<input type="file" id="ep-archivo" accept="audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/aac" hidden></label>
          <span class="mini" id="ep-progreso" aria-live="polite"></span></div>
        ${rpCampo('ep-audio', 'Enlace del audio', v.audio, 500, 'https://…/episodio.mp3', 'type="url"')}
        <audio id="ep-oir" controls preload="none" style="width:100%;margin-top:8px;${v.audio ? '' : 'display:none'}" src="${esc(v.audio)}"></audio>
        <p class="mini secundario" id="ep-info" style="margin:6px 0 0">${v.duracion ? 'Duración: ' + rpDuracion(v.duracion) : ''}</p></div>
      <div class="acciones" style="justify-content:flex-start"><button class="btn btn-sec" type="submit" data-estado="BORRADOR">Guardar borrador</button><button class="btn" type="submit" data-estado="PUBLICADO">Publicar en la radio</button></div></form>`;
  $('#rp-volver').addEventListener('click', () => { RP.editarEp = undefined; pintarAdmin(); });
  const oir = $('#ep-oir');
  const medir = src => { const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => { if (isFinite(a.duration)) { v.duracion = Math.round(a.duration); $('#ep-info').textContent = 'Duración: ' + rpDuracion(v.duracion); } }; a.src = src; };
  $('#ep-audio').addEventListener('change', ev => { v.audio = ev.target.value.trim(); if (v.audio !== e.audio) { v.fileId = ''; v.bytes = 0; } oir.src = v.audio; oir.style.display = v.audio ? '' : 'none'; if (v.audio) medir(v.audio); });
  $('#ep-archivo').addEventListener('change', async ev => {
    const f = ev.target.files[0]; if (!f) return;
    if (f.size > 95 * 1048576) { avisar('El audio pesa ' + Math.round(f.size / 1048576) + ' MB; el máximo es 95 MB. Expórtalo en MP3 de 96 o 128 kbps.', 'error', 9000); ev.target.value = ''; return; }
    const local = URL.createObjectURL(f); medir(local);
    const lbl = $('#ep-subir-lbl'), p = $('#ep-progreso'); lbl.style.pointerEvents = 'none'; lbl.style.opacity = .6;
    $$('#rp-ep [type=submit]').forEach(b => { b.disabled = true; });
    try {
      const r = await rpSubirAudio(f, n => { p.textContent = 'Subiendo… ' + n + ' %'; });
      Object.assign(v, {audio: r.audio, bytes: r.bytes, fileId: r.fileId}); $('#ep-audio').value = r.audio; oir.src = local; oir.style.display = '';
      p.textContent = '✓ Audio subido (' + Math.round(r.bytes / 1048576) + ' MB)'; avisar('Audio subido. Ahora guarda o publica el episodio.', 'ok');
    } catch (err) { p.textContent = ''; avisar(err.message, 'error', 9000); }
    lbl.style.pointerEvents = ''; lbl.style.opacity = 1; ev.target.value = '';
    $$('#rp-ep [type=submit]').forEach(b => { b.disabled = false; });
  });
  $('#rp-ep').addEventListener('submit', async ev => {
    ev.preventDefault(); const b = ev.submitter || $('#rp-ep [data-estado="PUBLICADO"]');
    v.audio = $('#ep-audio').value.trim();
    if (!$('#ep-titulo').value.trim()) { avisar('Escribe el título del episodio.', 'error'); return; }
    if (!/^https:\/\//.test(v.audio)) { avisar('Sube el audio o pega un enlace que empiece por https://', 'error'); return; }
    bloquear(b, 'Guardando…');
    try {
      const r = await llamarAdmin('radioGuardarEpisodio', {episodio: {id: e.id || '', titulo: $('#ep-titulo').value, programa: $('#ep-prog').value, locutor: $('#ep-loc').value, fecha: $('#ep-fecha').value,
        descripcion: $('#ep-desc').value, audio: v.audio, bytes: v.bytes, duracion: v.duracion, fileId: v.fileId, estado: b.dataset.estado}});
      rpRespuesta(r); RP.editarEp = undefined; pintarAdmin();
    } catch (err) { desbloquear(b); avisar(err.message, 'error', 8000); }
  });
}

/* ---------- 4. Noticias (Oved o el agente; el agente solo deja borradores) ---------- */
async function adminRadioNoticias(caja) {
  const d = await rpCargar(true);
  if (RP.editarNt !== undefined) return rpEditorNoticia(caja, RP.editarNt === null ? {} : (d.noticias.find(n => n.id === RP.editarNt) || {}), d.categorias);
  const borr = d.noticias.filter(n => n.estado !== 'PUBLICADO').length;
  caja.innerHTML = rpBarra(d, `Noticias de <a href="${esc(RADIO.pagina)}/noticias/" target="_blank" rel="noopener">la radio</a> sobre arte y cultura árabe y de la India. Sara (el agente) escribe borradores cada lunes y te avisa por Telegram; nada se publica sin tu aprobación.`) +
    `<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;align-items:center;margin-bottom:12px"><button class="btn btn-dorado" type="button" id="rp-nueva-nt">+ Nueva noticia</button>
      ${borr ? `<span class="chip chip-aviso">${borr} borrador${borr === 1 ? '' : 'es'} por revisar</span>` : ''}</div>
    <div class="tabla-marco"><table><thead><tr><th>Noticia</th><th>Tema</th><th>Fecha</th><th>Vence</th><th>Origen</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
    ${d.noticias.map(n => `<tr><td><b>${esc(n.titulo)}</b><br><span class="mini secundario">${esc(n.resumen || '').slice(0, 110)}</span></td><td>${esc(n.categoria)}</td><td>${esc(n.fecha)}</td><td>${n.vence ? esc(n.vence) : '<span class="secundario">No vence</span>'}</td><td>${n.origen === 'agente' ? 'Sara (agente)' : 'Panel'}</td>
      <td>${n.estado === 'PUBLICADO' ? rpChip('Publicada', 'chip-ok') : rpChip('Borrador', 'chip-aviso')}</td>
      <td><button class="btn btn-peq" data-nt="editar" data-id="${esc(n.id)}">${n.estado === 'PUBLICADO' ? 'Editar' : 'Revisar'}</button>${n.estado === 'PUBLICADO' ? `<a class="btn btn-sec btn-peq" href="${esc(RADIO.pagina)}/noticias/${esc(n.slug)}/" target="_blank" rel="noopener">Ver</a>` : ''}
        <button class="btn btn-peligro btn-peq" data-nt="eliminar" data-id="${esc(n.id)}">Eliminar</button></td></tr>`).join('') || '<tr><td colspan="7" class="secundario">Aún no hay noticias del panel. Las tres de ejemplo del sitio siguen visibles.</td></tr>'}
    </tbody></table></div>`;
  etiquetarTablas(caja); rpEventosBarra(caja);
  $('#rp-nueva-nt').addEventListener('click', () => { RP.editarNt = null; pintarAdmin(); });
  caja.onclick = async ev => {
    const b = ev.target.closest('[data-nt]'); if (!b) return;
    if (b.dataset.nt === 'editar') { RP.editarNt = b.dataset.id; pintarAdmin(); return; }
    if (!confirm('¿Eliminar esta noticia? Queda una copia en la Papelera de la hoja.')) return;
    bloquear(b, '…'); try { avisar((await llamarAdmin('radioEliminarNoticia', {id: b.dataset.id})).mensaje, 'ok'); pintarAdmin(); } catch (err) { desbloquear(b); avisar(err.message, 'error'); }
  };
}
function rpEditorNoticia(caja, n, categorias) {
  let imagen = n.imagen || '';
  const cats = (categorias || []).concat(n.categoria && (categorias || []).indexOf(n.categoria) < 0 ? [n.categoria] : []);
  caja.innerHTML = `<button class="btn btn-sec btn-peq" type="button" id="rp-volver" style="margin-bottom:14px">← Volver a la lista</button>
    <form class="tarjeta form-grid" id="rp-nt" novalidate><h2 style="font-size:1.2rem;margin:0">${n.id ? (n.estado === 'PUBLICADO' ? 'Editar noticia' : 'Revisar borrador') : 'Nueva noticia'}${n.origen === 'agente' ? ' <span class="chip">Escrita por Sara (agente)</span>' : ''}</h2>
      ${n.origen === 'agente' && n.estado !== 'PUBLICADO' ? '<div class="nota mini" style="margin:0">Antes de publicar, revisa los datos y las fuentes del final, y que las fotos tengan crédito.</div>' : ''}
      ${rpCampo('nt-titulo', 'Título *', n.titulo, 140)}
      <div style="display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
        <div class="campo"><label for="nt-cat">Tema</label><select id="nt-cat">${cats.map(c => `<option ${c === n.categoria ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
        ${rpCampo('nt-fecha', 'Fecha', n.fecha || new Date().toLocaleDateString('en-CA'), 10, '', 'type="date"')}${rpCampo('nt-autor', 'Autor', n.autor || 'Barakah Radio', 80)}</div>
      <div class="campo"><label for="nt-vence">Vence el (opcional)</label><input id="nt-vence" type="date" value="${esc(n.vence || '')}"><span class="mini secundario">Si pones fecha, la noticia sale de la página y del panel al día siguiente y queda en la Papelera. Vacío = no vence.</span></div>
      <div class="campo"><label for="nt-resumen">Resumen (máx. 280)</label><textarea id="nt-resumen" rows="2" maxlength="280">${esc(n.resumen || '')}</textarea></div>
      ${rpCampo('nt-etiquetas', 'Etiquetas (separadas por comas)', n.etiquetas, 160, 'diwali, india, luces')}
      <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start">
        <img id="nt-prev" alt="" src="${esc(imagen)}" style="width:200px;aspect-ratio:16/9;object-fit:cover;border-radius:8px;border:1px solid var(--borde);${imagen ? '' : 'display:none'}">
        <div style="display:grid;gap:8px"><label class="btn btn-sec btn-peq" style="cursor:pointer">Subir portada<input type="file" id="nt-img" accept="image/jpeg,image/png,image/webp" hidden></label>
          <button class="btn btn-sec btn-peq" type="button" id="nt-sinimg" style="${imagen ? '' : 'display:none'}">Quitar portada</button></div></div>
      <div class="campo"><label for="nt-cont">Texto * <span class="mini secundario">(## para subtítulos, **negrita**, - listas, ![pie de foto](https://…) para fotos, [texto](https://…) para enlaces)</span></label>
        <textarea id="nt-cont" rows="16" maxlength="20000" style="font-family:ui-monospace,monospace;font-size:.9rem">${esc(n.contenido || '')}</textarea></div>
      <div class="acciones" style="justify-content:flex-start"><button class="btn btn-sec" type="submit" data-estado="BORRADOR">Guardar borrador</button><button class="btn" type="submit" data-estado="PUBLICADO">${n.estado === 'PUBLICADO' ? 'Guardar y actualizar' : 'Aprobar y publicar'}</button></div></form>`;
  $('#rp-volver').addEventListener('click', () => { RP.editarNt = undefined; pintarAdmin(); });
  const poner = u => { imagen = u; $('#nt-prev').src = u; $('#nt-prev').style.display = u ? '' : 'none'; $('#nt-sinimg').style.display = u ? '' : 'none'; };
  $('#nt-sinimg').addEventListener('click', () => poner(''));
  $('#nt-img').addEventListener('change', async ev => { const f = ev.target.files[0]; if (!f) return;
    try { const u = await prepararImagen(f, 1600); poner(MODO_DEMO ? u : await llamarAdmin('radioSubirImagen', {nombre: f.name, tipo: 'image/jpeg', base64: u.split(',')[1]})); avisar('Portada lista.', 'ok'); } catch (err) { avisar(err.message, 'error'); } ev.target.value = ''; });
  $('#rp-nt').addEventListener('submit', async ev => {
    ev.preventDefault(); const b = ev.submitter || $('#rp-nt [data-estado="PUBLICADO"]');
    if (!$('#nt-titulo').value.trim() || $('#nt-cont').value.trim().length < 80) { avisar('Escribe el título y un texto de al menos 80 caracteres.', 'error'); return; }
    bloquear(b, 'Guardando…');
    try {
      rpRespuesta(await llamarAdmin('radioGuardarNoticia', {noticia: {id: n.id || '', titulo: $('#nt-titulo').value, categoria: $('#nt-cat').value, fecha: $('#nt-fecha').value, autor: $('#nt-autor').value,
        resumen: $('#nt-resumen').value, etiquetas: $('#nt-etiquetas').value, imagen, contenido: $('#nt-cont').value, vence: $('#nt-vence').value, estado: b.dataset.estado}}));
      RP.editarNt = undefined; pintarAdmin();
    } catch (err) { desbloquear(b); avisar(err.message, 'error', 8000); }
  });
}

/* ---------- 5. Dedicatorias y peticiones ---------- */
const RP_DED = {PENDIENTE: ['Por aprobar', 'chip-aviso'], APROBADA: ['Aprobada · lista para el aire', 'chip-ok'], LEIDA: ['Leída al aire', ''], RECHAZADA: ['Rechazada', 'chip-mal']};
async function adminRadioDedicatorias(caja) {
  const d = await rpCargar(true);
  const cuenta = k => d.dedicatorias.filter(x => x.estado === k).length;
  const lista = d.dedicatorias.filter(x => RP.filtroDed === 'TODAS' || x.estado === RP.filtroDed);
  const aprobadas = d.dedicatorias.filter(x => x.estado === 'APROBADA');
  caja.innerHTML = `<div class="nota" style="margin-bottom:16px">Mensajes enviados desde <a href="${esc(RADIO.pagina)}/dedicatorias/" target="_blank" rel="noopener">radio.albarakah.com.co/dedicatorias</a>. Cada uno te llega por Telegram y queda <b>por aprobar</b>: solo sale al aire lo que apruebes.
      Si la persona no autorizó leer su nombre, se lee como «un oyente». Los correos no se leen ni se publican (Ley 1581 de 2012).
      <div style="margin-top:10px"><button class="btn btn-sec btn-peq" type="button" id="rp-probar">Probar aviso de Telegram</button></div></div>
    <div class="pestanas" role="group" aria-label="Filtrar dedicatorias" style="margin:0 0 14px">${[['PENDIENTE', 'Por aprobar'], ['APROBADA', 'Para leer al aire'], ['LEIDA', 'Leídas'], ['RECHAZADA', 'Rechazadas'], ['TODAS', 'Todas']]
      .map(([k, t]) => `<button type="button" data-fded="${k}" aria-selected="${RP.filtroDed === k}">${t}${k !== 'TODAS' ? ' (' + cuenta(k) + ')' : ''}</button>`).join('')}</div>
    ${RP.filtroDed === 'APROBADA' && aprobadas.length ? `<div class="tarjeta" style="margin-bottom:14px"><h2 style="font-size:1.05rem;margin:0 0 8px">Guion para leer al aire</h2>
      <textarea id="rp-guion" rows="${Math.min(14, aprobadas.length * 3 + 1)}" readonly style="width:100%;font-size:.92rem">${esc(aprobadas.slice().reverse().map(rpGuion).join('\n\n'))}</textarea>
      <button class="btn btn-sec btn-peq" type="button" id="rp-copiar" style="margin-top:8px">Copiar guion</button></div>` : ''}
    <div style="display:grid;gap:12px">${lista.map(x => `<article class="tarjeta" style="margin:0">
        <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><b>${x.tipo === 'PETICION' ? '🎵 Petición' : '💛 Dedicatoria'} de ${esc(x.nombre)}${x.ciudad ? ' · ' + esc(x.ciudad) : ''}</b>
          <span>${rpChip((RP_DED[x.estado] || [x.estado])[0], (RP_DED[x.estado] || [])[1])} <span class="mini secundario">${esc(fechaHora(x.creado))}</span></span></div>
        ${x.para ? `<p class="mini" style="margin:6px 0 0">Para: <b>${esc(x.para)}</b></p>` : ''}${x.cancion ? `<p class="mini" style="margin:4px 0 0">Canción: <b>${esc(x.cancion)}</b></p>` : ''}
        <p style="margin:8px 0;white-space:pre-line">«${esc(x.mensaje)}»</p>
        <p class="mini secundario" style="margin:0">${x.alAire === 'SI' ? '✓ Autorizó leer su nombre al aire' : '⚠ No autorizó su nombre: leer como «un oyente»'}${x.email ? ' · dejó correo para avisarle' : ''}${x.pais ? ' · ' + esc(x.pais) : ''}</p>
        ${x.revisar ? `<p class="mini" style="margin:6px 0 0;color:var(--error)">⚠ Revisar: ${esc(x.revisar)}</p>` : ''}
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">
          ${x.estado !== 'APROBADA' && x.estado !== 'LEIDA' ? `<button class="btn btn-peq" data-ded="APROBADA" data-id="${esc(x.id)}">Aprobar</button>` : ''}
          ${x.estado === 'APROBADA' ? `<button class="btn btn-peq" data-ded="LEIDA" data-id="${esc(x.id)}">Ya se leyó al aire</button>` : ''}
          ${x.estado === 'PENDIENTE' ? `<button class="btn btn-sec btn-peq" data-ded="RECHAZADA" data-id="${esc(x.id)}">Rechazar</button>` : `<button class="btn btn-sec btn-peq" data-ded="PENDIENTE" data-id="${esc(x.id)}">Volver a por aprobar</button>`}
          <button class="btn btn-peligro btn-peq" data-ded="ELIMINAR" data-id="${esc(x.id)}">Eliminar</button></div></article>`).join('') || '<div class="nota">No hay mensajes en esta lista.</div>'}</div>`;
  $$('[data-fded]', caja).forEach(b => b.addEventListener('click', () => { RP.filtroDed = b.dataset.fded; pintarAdmin(); }));
  const cp = $('#rp-copiar'); if (cp) cp.addEventListener('click', () => { navigator.clipboard.writeText($('#rp-guion').value).then(() => avisar('Guion copiado.', 'ok'), () => { $('#rp-guion').select(); }); });
  $('#rp-probar').addEventListener('click', async e => { const b = e.currentTarget; bloquear(b, 'Enviando…');
    try { const r = await llamarAdmin('radioProbarAviso'); avisar(r.via === 'ninguno' ? 'No se pudo enviar: no se encontró la función de Telegram de Código.gs ni las propiedades ALERTA_TG_TOKEN y ALERTA_TG_CHAT.' : 'Aviso enviado por ' + r.via + '. Revisa Telegram.', r.via === 'ninguno' ? 'error' : 'ok', 9000); }
    catch (err) { avisar(err.message, 'error'); } desbloquear(b); });
  caja.onclick = async ev => {
    const b = ev.target.closest('[data-ded]'); if (!b) return;
    if (b.dataset.ded === 'ELIMINAR' && !confirm('¿Eliminar este mensaje? Queda una copia en la Papelera de la hoja.')) return;
    bloquear(b, '…');
    try {
      const r = b.dataset.ded === 'ELIMINAR' ? await llamarAdmin('radioEliminarDedicatoria', {id: b.dataset.id}) : await llamarAdmin('radioEstadoDedicatoria', {id: b.dataset.id, estado: b.dataset.ded});
      avisar(r.mensaje, 'ok'); pintarAdmin();
    } catch (err) { desbloquear(b); avisar(err.message, 'error'); }
  };
}
function rpGuion(x) {
  const quien = x.alAire === 'SI' ? x.nombre + (x.ciudad ? ', desde ' + x.ciudad : '') : 'Un oyente' + (x.ciudad ? ' de ' + x.ciudad : '');
  return (x.tipo === 'PETICION' ? quien + ' nos pide «' + x.cancion + '»' : quien + ' le dedica' + (x.cancion ? ' «' + x.cancion + '»' : ' este momento') + (x.para ? ' a ' + x.para : '')) + '. Nos dice: «' + x.mensaje + '»';
}
