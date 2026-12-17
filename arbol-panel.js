/* ==========================================================================
   ÁRBOL DE NAVIDAD BARAKAH · módulo del panel · v1.0
   Se carga después del script principal de index.html y usa sus utilidades
   ($, $$, esc, avisar, bloquear, desbloquear, cargando, abrirModal, Sesion, SECCIONES_ADMIN, enrutar…).
   Servidor: proyecto de Apps Script independiente "Árbol Barakah" (repo barakahco, servidor/arbol).
   Pestañas: Mensajes · Descargas y uso · Ajustes.
   ========================================================================== */
'use strict';
const ARBOL_CONFIG = {
  /* URL /exec del servidor "Árbol Barakah". Vacío = el módulo muestra las instrucciones de instalación. No es un secreto. */
  API_URL: 'https://script.google.com/macros/s/AKfycbyJQGNbmEmSgc7DeTihQcUYNfRa0GoChsjRrWjSRYmJNy43Y5nxvO7Dmvm0TZBuRds_/exec'
};
const ARB = {datos: null, editar: null};

(function estilosArbol() {
  const s = document.createElement('style');
  s.textContent = `
  .arb-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:18px}
  .arb-kpi{background:var(--fondo-elevado);border:1px solid var(--borde);border-radius:var(--radio-sm);padding:14px}
  .arb-kpi b{display:block;font-size:1.6rem;color:var(--texto,#fff)}.arb-kpi span{font-size:.82rem;color:var(--texto-sec)}
  .arb-msg{display:grid;grid-template-columns:44px 1fr auto;gap:12px;align-items:start;background:var(--fondo-elevado);border:1px solid var(--borde);border-radius:var(--radio-sm);padding:12px 14px}
  .arb-msg.inactivo{opacity:.55}
  .arb-num{font:700 1.15rem var(--f-titulo,serif);color:var(--color-brillo);text-align:center;padding-top:2px}
  .arb-txt{line-height:1.45;overflow-wrap:anywhere}
  .arb-acc{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
  .arb-acc button{min-width:36px}
  .arb-contador{font-size:.8rem;color:var(--texto-sec);text-align:right}
  .arb-graf{display:flex;align-items:flex-end;gap:2px;height:150px;padding:8px 0 0;border-bottom:1px solid var(--borde)}
  .arb-barra{flex:1;position:relative;display:flex;align-items:flex-end;height:100%;cursor:default}
  .arb-barra i{display:block;width:100%;background:var(--color-principal);border-radius:4px 4px 0 0;min-height:2px}
  .arb-barra:hover i,.arb-barra:focus i{background:var(--color-brillo)}
  .arb-barra em{display:none;position:absolute;bottom:100%;left:50%;transform:translateX(-50%);margin-bottom:6px;background:#000;color:#fff;font:600 .78rem var(--f-texto);font-style:normal;padding:5px 8px;border-radius:6px;white-space:nowrap;z-index:2}
  .arb-barra:hover em,.arb-barra:focus em{display:block}
  .arb-ejes{display:flex;gap:2px;font-size:.72rem;color:var(--texto-sec);margin-top:4px}
  .arb-ejes span{flex:1;text-align:center}
  @media (max-width:640px){.arb-msg{grid-template-columns:32px 1fr}.arb-acc{grid-column:1/-1;justify-content:flex-start}}`;
  document.head.appendChild(s);
})();

const ArbolApi = {
  async llamar(accion, datos = {}) {
    if (!ARBOL_CONFIG.API_URL) throw new Error('El servidor del árbol aún no está instalado.');
    const ctl = new AbortController(); const reloj = setTimeout(() => ctl.abort(), 30000);
    try {
      let r;
      try { r = await fetch(ARBOL_CONFIG.API_URL, {method: 'POST', credentials: 'omit', signal: ctl.signal, body: JSON.stringify(Object.assign({accion: 'aadmin_' + accion, token: Sesion.token()}, datos))}); }
      catch (e) { throw new Error(e && e.name === 'AbortError' ? 'El servidor del árbol tardó demasiado. Intenta de nuevo.' : 'No hay conexión con el servidor del árbol.'); }
      let j; try { j = await r.json(); } catch (e) { throw new Error('El servidor del árbol respondió de forma inesperada.'); }
      if (!j.ok) {
        if (j.codigo === 'SESION') { Sesion.salir(); avisar('La sesión venció. Ingresa de nuevo.', 'error'); enrutar(); }
        throw new Error(j.error || 'Ocurrió un error.');
      }
      return j.data;
    } finally { clearTimeout(reloj); }
  }
};

SECCIONES_ADMIN.arbol = {titulo: 'Árbol de Navidad', pestanas: [['arbmensajes', 'Mensajes'], ['arbuso', 'Descargas y uso'], ['arbajustes', 'Ajustes']]};
/* index.html lee la sección guardada antes de cargar este módulo: si era esta, se restaura al recargar la página. */
try { if (sessionStorage.getItem('barakah_seccion') === 'arbol' && ADMIN.seccion !== 'arbol') { ADMIN.seccion = 'arbol'; ADMIN.pestana = 'arbmensajes'; } } catch (e) {}

const ArbolPanel = {
  async pintar(caja, pestana) {
    if (!ARBOL_CONFIG.API_URL) { caja.innerHTML = instruccionesArbol(); return; }
    caja.onclick = null;
    await ({arbmensajes: arbMensajes, arbuso: arbUso, arbajustes: arbAjustes}[pestana] || arbMensajes)(caja);
  },
  abrirDescarga() {
    const u = ARB.descarga || '';
    if (u) window.open(u, '_blank', 'noopener'); else avisar('Configura el repositorio de descargas en Árbol de Navidad → Ajustes.', 'info');
  }
};

function instruccionesArbol() {
  return `<div class="tarjeta"><h2>Instalar el servidor del árbol</h2>
    <ol style="line-height:1.7">
      <li>En la cuenta <b>infobarakah.co@gmail.com</b>, abre script.google.com → Nuevo proyecto → nombre <b>Árbol Barakah</b>.</li>
      <li>Pega <code>ArbolCodigo.gs</code> y <code>appsscript.json</code> (repo barakahco, carpeta <code>servidor/arbol</code>).</li>
      <li>Ejecuta <b>instalarArbol</b> y acepta los permisos. Se crea la hoja con los cinco mensajes originales.</li>
      <li>Implementar → Nueva implementación → Aplicación web · Ejecutar como: Yo · Acceso: Cualquier usuario.</li>
      <li>Copia la URL <code>/exec</code> en <code>ARBOL_CONFIG.API_URL</code> de <code>arbol-panel.js</code> y en <code>URL_SERVIDOR</code> de la app.</li>
    </ol></div>`;
}

/* ---------------------------- Mensajes ---------------------------- */
async function arbMensajes(caja) {
  const d = await ArbolApi.llamar('mensajes');
  ARB.datos = d;
  const max = d.maxTexto || 240;
  const activos = d.mensajes.filter(m => m.activo).length;
  caja.innerHTML = `
    <div class="nota" style="margin-bottom:16px">Los mensajes salen en este orden, uno cada 10 minutos, en todos los árboles instalados.
      Cada mensaje nuevo ocupa el <b>primer lugar</b> y la app lo muestra de primero en cuanto recibe la lista (al abrirse y luego cada 3 horas).
      Los inactivos no se envían. El usuario no puede borrarlos ni cambiarlos.
      <div style="margin-top:8px" class="mini secundario">${d.mensajes.length} mensajes · ${activos} activos · versión de la lista ${esc(String(d.version))}</div></div>
    <form class="tarjeta form-grid" id="arb-nuevo" novalidate style="margin-bottom:18px">
      <div class="campo"><label for="arb-texto">Nuevo mensaje</label>
        <textarea id="arb-texto" rows="3" maxlength="${max}" placeholder="Ejemplo: Que el 2027 te encuentre bailando. ¡Feliz Año Nuevo, te desea Barakah!"></textarea>
        <div class="arb-contador"><span id="arb-cuenta">0</span> / ${max}</div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="submit">Insertar en el primer lugar</button>
        <button class="btn btn-sec" type="button" id="arb-vista">Ver cómo se verá</button></div>
    </form>
    <div class="lista-admin" id="arb-lista">${d.mensajes.map((m, i) => arbFila(m, i, d.mensajes.length)).join('') || '<p class="secundario">No hay mensajes.</p>'}</div>`;
  const ta = $('#arb-texto', caja);
  ta.addEventListener('input', () => { $('#arb-cuenta', caja).textContent = ta.value.length; });
  $('#arb-vista', caja).addEventListener('click', () => arbVistaPrevia(ta.value));
  $('#arb-nuevo', caja).addEventListener('submit', async e => {
    e.preventDefault(); const b = $('button[type=submit]', e.target);
    if (ta.value.trim().length < 3) { avisar('Escribe el texto del mensaje.', 'error'); ta.focus(); return; }
    bloquear(b, 'Insertando…');
    try { const r = await ArbolApi.llamar('insertar', {texto: ta.value}); avisar(r.mensaje, 'ok'); await arbMensajes(caja); }
    catch (err) { avisar(err.message, 'error'); desbloquear(b); }
  });
  caja.onclick = async e => {
    const b = e.target.closest('[data-arb]'); if (!b) return;
    const id = b.dataset.id, acc = b.dataset.arb, m = d.mensajes.find(x => x.id === id);
    if (acc === 'editar') return arbEditar(caja, m);
    if (acc === 'ver') return arbVistaPrevia(m.texto);
    if (acc === 'eliminar') return arbEliminar(caja, m);
    bloquear(b, '');
    try {
      const r = acc === 'activar' ? await ArbolApi.llamar('activar', {id, activo: !m.activo})
        : await ArbolApi.llamar('mover', {id, dir: acc});
      if (r.mensaje) avisar(r.mensaje, 'ok');
      await arbMensajes(caja);
    } catch (err) { avisar(err.message, 'error'); desbloquear(b); }
  };
}
function arbFila(m, i, total) {
  return `<div class="arb-msg ${m.activo ? '' : 'inactivo'}">
    <div class="arb-num">${i + 1}</div>
    <div><div class="arb-txt">${esc(m.texto)}</div>
      <div style="margin-top:6px">${m.activo ? '<span class="chip chip-ok">Activo</span>' : '<span class="chip">Inactivo</span>'}</div></div>
    <div class="arb-acc">
      <button class="btn btn-sec btn-peq" type="button" data-arb="arriba" data-id="${esc(m.id)}" ${i === 0 ? 'disabled' : ''} aria-label="Subir">↑</button>
      <button class="btn btn-sec btn-peq" type="button" data-arb="abajo" data-id="${esc(m.id)}" ${i === total - 1 ? 'disabled' : ''} aria-label="Bajar">↓</button>
      <button class="btn btn-sec btn-peq" type="button" data-arb="ver" data-id="${esc(m.id)}">Ver</button>
      <button class="btn btn-sec btn-peq" type="button" data-arb="editar" data-id="${esc(m.id)}">Editar</button>
      <button class="btn btn-sec btn-peq" type="button" data-arb="activar" data-id="${esc(m.id)}">${m.activo ? 'Desactivar' : 'Activar'}</button>
      <button class="btn btn-sec btn-peq" type="button" data-arb="eliminar" data-id="${esc(m.id)}">Eliminar</button>
    </div></div>`;
}
function arbEditar(caja, m) {
  const max = (ARB.datos && ARB.datos.maxTexto) || 240;
  const {caja: mc, cerrar} = abrirModal(`<h2>Editar mensaje</h2>
    <form class="form-grid" id="arb-ed" novalidate>
      <div class="campo"><label for="arb-ed-t">Texto</label><textarea id="arb-ed-t" rows="4" maxlength="${max}">${esc(m.texto)}</textarea>
        <div class="arb-contador"><span id="arb-ed-c">${m.texto.length}</span> / ${max}</div></div>
      <div class="acciones"><button class="btn btn-sec" type="button" data-cerrar>Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>`);
  const t = $('#arb-ed-t', mc);
  t.addEventListener('input', () => { $('#arb-ed-c', mc).textContent = t.value.length; });
  $('#arb-ed', mc).addEventListener('submit', async e => {
    e.preventDefault(); const b = $('button[type=submit]', e.target); bloquear(b, 'Guardando…');
    try { const r = await ArbolApi.llamar('editar', {id: m.id, texto: t.value}); avisar(r.mensaje, 'ok'); cerrar(); await arbMensajes(caja); }
    catch (err) { avisar(err.message, 'error'); desbloquear(b); }
  });
}
function arbEliminar(caja, m) {
  const {caja: mc, cerrar} = abrirModal(`<h2>Eliminar mensaje</h2><p>${esc(m.texto)}</p>
    <p class="mini secundario">Si solo quieres dejar de enviarlo por un tiempo, usa Desactivar.</p>
    <div class="acciones"><button class="btn btn-sec" type="button" data-cerrar>Cancelar</button><button class="btn" type="button" id="arb-si">Eliminar</button></div>`);
  $('#arb-si', mc).addEventListener('click', async e => {
    const b = e.currentTarget; bloquear(b, 'Eliminando…');
    try { const r = await ArbolApi.llamar('eliminar', {id: m.id}); avisar(r.mensaje, 'ok'); cerrar(); await arbMensajes(caja); }
    catch (err) { avisar(err.message, 'error'); desbloquear(b); }
  });
}
/* Aproximación de la notificación de la app (340 px, morado, guirnalda arriba, Montserrat 13 px). */
function arbVistaPrevia(texto) {
  const t = String(texto || '').trim() || 'Escribe un mensaje para verlo aquí.';
  abrirModal(`<h2>Vista previa aproximada</h2>
    <div style="background:#5b7fa6;padding:26px;border-radius:12px;display:flex;justify-content:center">
      <div style="width:340px;max-width:100%;border-radius:16px;border:1px solid rgba(250,186,47,.7);background:linear-gradient(#4e225c,#240e2c);color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.35);overflow:hidden">
        <div style="height:10px;background:repeating-linear-gradient(90deg,#1f6b3a 0 10px,#c0392b 10px 14px,#1f6b3a 14px 26px,#faba2f 26px 30px)"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px 6px">
          <span style="font:700 .8rem Cinzel,serif;letter-spacing:.12em;color:#fecb4a">BARAKAH</span><span style="color:#fecb4a;opacity:.8">×</span></div>
        <div style="height:1px;margin:0 14px;background:linear-gradient(90deg,transparent,#faba2f,transparent)"></div>
        <p style="margin:0;padding:10px 14px 14px;font:13px/1.45 Montserrat,sans-serif">${esc(t)}</p></div></div>
    <p class="mini secundario" style="margin-top:10px">La guirnalda y el logo reales salen en la app. Mensajes de más de unos 200 caracteres hacen la notificación más alta.</p>
    <div class="acciones"><span></span><button class="btn" type="button" data-cerrar>Cerrar</button></div>`, {ancho: true});
}

/* ---------------------------- Descargas y uso ---------------------------- */
async function arbUso(caja) {
  const d = await ArbolApi.llamar('resumen');
  const g = d.descargas || {};
  ARB.descarga = g.pagina || ARB.descarga;
  const n = x => Number(x || 0).toLocaleString('es-CO');
  const max = Math.max(1, ...d.serie.map(s => s.equipos));
  const dia = f => { const [a, m, dd] = f.split('-'); return dd + '/' + m; };
  caja.innerHTML = `
    <div class="nota" style="margin-bottom:16px">Datos anónimos: cada árbol envía un identificador aleatorio, la versión y el sistema al abrirse. No se guardan IP, nombres ni correos.
      Las instalaciones son aproximadas: cuentan equipos que abrieron la app al menos una vez con internet.
      <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span class="mini secundario">Actualizado: ${esc(d.hora)}</span>
        <button class="btn btn-sec btn-peq" type="button" id="arb-recargar">Actualizar</button></div></div>
    <div class="arb-kpis">
      <div class="arb-kpi"><b>${g.configurado ? (g.error ? '—' : n(g.total)) : '—'}</b><span>Descargas (GitHub)</span></div>
      <div class="arb-kpi"><b>${n(d.instalaciones)}</b><span>Instalaciones aproximadas</span></div>
      <div class="arb-kpi"><b>${n(d.activosHoy)}</b><span>Equipos activos hoy</span></div>
      <div class="arb-kpi"><b>${n(d.activos7)}</b><span>Activos últimos 7 días</span></div>
      <div class="arb-kpi"><b>${n(d.activos30)}</b><span>Activos últimos 30 días</span></div>
      <div class="arb-kpi"><b>${n(d.aperturasHoy)}</b><span>Aperturas hoy</span></div>
    </div>
    ${!g.configurado ? '<p class="nota">Para contar descargas, escribe el repositorio de GitHub donde se publica el .exe en la pestaña Ajustes.</p>'
      : g.error ? `<p class="nota">Descargas: ${esc(g.error)} (${esc(g.repo)})</p>` : ''}
    <div class="tarjeta" style="margin:18px 0">
      <h3 style="margin-top:0">Equipos activos por día (últimos 14 días)</h3>
      <div class="arb-graf" role="img" aria-label="Equipos activos por día en los últimos 14 días">
        ${d.serie.map(s => `<div class="arb-barra" tabindex="0"><i style="height:${Math.round(s.equipos / max * 100)}%"></i><em>${dia(s.fecha)} · ${n(s.equipos)} equipos · ${n(s.aperturas)} aperturas · ${n(s.nuevos)} nuevos</em></div>`).join('')}
      </div>
      <div class="arb-ejes">${d.serie.map((s, i) => `<span>${i % 2 === 1 || i === 13 ? dia(s.fecha) : ''}</span>`).join('')}</div>
      <details style="margin-top:12px"><summary class="mini">Ver tabla</summary>
        <div class="tabla-marco"><table><thead><tr><th>Fecha</th><th>Equipos</th><th>Aperturas</th><th>Nuevos</th></tr></thead><tbody>
        ${d.serie.slice().reverse().map(s => `<tr><td>${esc(s.fecha)}</td><td>${n(s.equipos)}</td><td>${n(s.aperturas)}</td><td>${n(s.nuevos)}</td></tr>`).join('')}</tbody></table></div></details>
    </div>
    <div class="tarjeta" style="margin-bottom:18px"><h3 style="margin-top:0">Versiones en uso (últimos 30 días)</h3>
      ${d.versiones.length ? `<div class="tabla-marco"><table><thead><tr><th>Versión</th><th>Equipos</th></tr></thead><tbody>
        ${d.versiones.map(v => `<tr><td>${esc(v.version)}</td><td>${n(v.equipos)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="secundario">Aún no hay aperturas registradas.</p>'}</div>
    ${g.porVersion && g.porVersion.length ? `<div class="tarjeta"><h3 style="margin-top:0">Descargas por publicación</h3>
      <div class="tabla-marco"><table><thead><tr><th>Publicación</th><th>Fecha</th><th>Descargas</th></tr></thead><tbody>
      ${g.porVersion.map(v => `<tr><td>${esc(v.version)}</td><td>${esc(v.fecha)}</td><td>${n(v.descargas)}</td></tr>`).join('')}</tbody></table></div>
      <p class="mini secundario">GitHub cuenta descargas del archivo, no instalaciones. El dato se actualiza cada 10 minutos.</p></div>` : ''}`;
  $('#arb-recargar', caja).addEventListener('click', e => { bloquear(e.currentTarget, 'Actualizando…'); arbUso(caja).catch(err => avisar(err.message, 'error')); });
}

/* ---------------------------- Ajustes ---------------------------- */
async function arbAjustes(caja) {
  const d = await ArbolApi.llamar('ajustes');
  caja.innerHTML = `<form class="tarjeta form-grid" id="arb-aj" novalidate>
      <div class="campo"><label for="arb-repo">Repositorio de GitHub con las descargas (Releases)</label>
        <input id="arb-repo" maxlength="120" value="${esc(d.githubRepo)}" placeholder="Ovedlr/arbol-barakah">
        <span class="mini secundario">Debe ser público. El contador suma las descargas de todos los archivos publicados.</span></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="submit">Guardar</button>
        ${d.hoja ? `<a class="btn btn-sec" href="${esc(d.hoja)}" target="_blank" rel="noopener">Abrir la hoja de datos</a>` : ''}</div>
      <p class="mini secundario" style="margin:0">Servidor Árbol Barakah v${esc(d.version)}.</p></form>
    <div class="tarjeta" style="margin-top:16px"><h3 style="margin-top:0">Datos de prueba</h3>
      <p class="mini secundario">Borra los equipos registrados y el diario de uso, con copia previa. No borra los mensajes.</p>
      <button class="btn btn-sec" type="button" id="arb-reiniciar">Reiniciar datos de prueba</button></div>`;
  $('#arb-aj', caja).addEventListener('submit', async e => {
    e.preventDefault(); const b = $('button[type=submit]', e.target); bloquear(b, 'Guardando…');
    try { const r = await ArbolApi.llamar('ajustes', {githubRepo: $('#arb-repo', caja).value}); avisar(r.mensaje, 'ok'); }
    catch (err) { avisar(err.message, 'error'); }
    desbloquear(b);
  });
  $('#arb-reiniciar', caja).addEventListener('click', () => arbReiniciarPruebas(caja));
}
function arbReiniciarPruebas(caja) {
  const {caja: mc, cerrar} = abrirModal(`<h2>Reiniciar datos de prueba</h2>
    <p>Se borran los equipos registrados y el diario de uso. Antes se guarda una copia en pestañas nuevas de la hoja.</p>
    <p class="mini secundario">Los mensajes no se tocan. Las descargas de GitHub no se borran desde aquí: las lleva GitHub.</p>
    <div class="campo"><label for="arb-clave-reinicio">Clave de administrador</label>
      <input id="arb-clave-reinicio" type="password" autocomplete="current-password"></div>
    <div class="acciones"><button class="btn btn-sec" type="button" data-cerrar>Cancelar</button><button class="btn" type="button" id="arb-si-reinicio">Reiniciar</button></div>`);
  $('#arb-si-reinicio', mc).addEventListener('click', async e => {
    const b = e.currentTarget; bloquear(b, 'Reiniciando…');
    try {
      const r = await ArbolApi.llamar('reiniciarPruebas', {clave: $('#arb-clave-reinicio', mc).value});
      avisar(r.mensaje, 'ok'); cerrar(); await arbAjustes(caja);
    } catch (err) { avisar(err.message, 'error'); desbloquear(b); }
  });
}
