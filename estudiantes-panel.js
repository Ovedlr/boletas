/* ==========================================================================
   MI ESPACIO · panel del administrador para los estudiantes · v1
   Se carga después del script principal de index.html y usa sus utilidades
   ($, $$, esc, pesos, fechaHora, avisar, bloquear, desbloquear, cargando, abrirModal, llamarAdmin, pintarAdmin, etiquetarTablas, NIVEL_CORTO, waIns).
   Servidor: archivo "Estudiantes" (Estudiantes.gs) del Apps Script "Boletería Barakah" (copia en el repo barakahco, servidor/Estudiantes.gs).
   Pestañas (sección Inscripciones a clases): Estudiantes y pagos mensuales, Asistencia, Anuncios.
   La cuenta del estudiante se crea sola al confirmar el pago de la inscripción (pestaña Clases regulares).
   ========================================================================== */
'use strict';
const EST = {filtro: '', fechaAsis: '', nivelAsis: 'BASICO', editarAnuncio: null};
const estChip = (t, c) => `<span class="chip ${c || ''}">${esc(t)}</span>`;
const estFecha = iso => iso ? new Date(iso).toLocaleDateString('es-CO', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Bogota'}) : '';
const estHoy = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
const estMesTexto = m => { const p = String(m || '').split('-'); return p.length === 2 ? ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][Number(p[1]) - 1] + ' ' + p[0] : m; };
function estCuenta(e) {
  if (e.estado !== 'ACTIVA') return estChip('Inactiva', 'chip-mal');
  if (e.claveVencida) return estChip('Contraseña temporal vencida', 'chip-mal');
  if (e.claveTemporal) return estChip('Aún no ha entrado', 'chip-aviso');
  if (!e.perfilCompleto) return estChip('Falta perfil o foto', 'chip-aviso');
  return estChip('Activa', 'chip-ok');
}

/* ---------------- Estudiantes y pagos mensuales ---------------- */
async function adminEstudiantes(caja) {
  const v = await llamarAdmin('estEstudiantes'), r = v.resumen || {};
  caja.innerHTML = `<div class="nota" style="margin-bottom:16px">Cada estudiante tiene su espacio en <a href="https://albarakah.com.co/ingresar" target="_blank" rel="noopener">albarakah.com.co/ingresar</a>. La cuenta se crea al confirmar el pago de la inscripción y le llega el correo de bienvenida con su contraseña temporal (vence en 7 días).
      Los cobros mensuales se crean solos el día 1 (desde el mes siguiente al pagado con la inscripción) y se avisan por correo y en Mi espacio. Inicio de actividades: <b>${esc(estFecha(v.inicioClases + 'T12:00:00-05:00'))}</b>.</div>
    <div class="kpis">
      <div class="kpi"><small>Estudiantes activos</small><b>${r.activos || 0}</b></div><div class="kpi"><small>Aún no han entrado</small><b>${r.sinEstrenar || 0}</b></div>
      <div class="kpi"><small>Falta perfil o foto</small><b>${r.sinPerfil || 0}</b></div><div class="kpi"><small>Mensualidades por confirmar</small><b>${r.pendientes || 0}</b></div>
      <div class="kpi"><small>Valor por confirmar</small><b>${r.porConfirmar ? pesos(r.porConfirmar) : '$0'}</b></div><div class="kpi"><small>Mensualidad vigente</small><b>${pesos(v.mensualidad)}</b></div></div>
    ${v.pendientes.length ? `<div class="pendientes"><h2 style="font-size:1.15rem;margin-bottom:6px">Mensualidades por confirmar (${v.pendientes.length})</h2>
      <p class="mini secundario" style="margin:0 0 6px">Cuando llegue el comprobante al WhatsApp 300 322 0443 con el código del cobro, verifica en tu app que el dinero ingresó y confirma. El estudiante lo ve de inmediato en su espacio, con recibo en PDF.</p>
      ${v.pendientes.map(p => `<div class="pendiente"><div><b>${esc(p.id)}</b> · ${esc(p.nombre)}<br><span class="mini secundario">${esc(p.concepto)} · ${esc(p.mesTexto)} · ${esc(p.referencia)} · ${p.vencido ? 'venció el ' + esc(p.venceDia) : 'pagar hasta ' + esc(p.venceDia)}${p.recordatorio ? ' · recordatorio enviado' : ' · recordatorio pendiente'}</span></div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b class="titulo" style="color:var(--color-brillo);margin:0">${pesos(p.valor)}</b><button class="btn btn-peq" data-est="pagar" data-id="${esc(p.id)}">Confirmar pago</button><button class="btn btn-sec btn-peq" data-est="anular" data-id="${esc(p.id)}">Anular</button></div></div>`).join('')}</div>` : ''}
    <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between;align-items:end;margin:18px 0 12px">
      <div class="campo" style="flex:1;min-width:200px;max-width:340px"><label for="buscar-est">Buscar</label><input id="buscar-est" value="${esc(EST.filtro)}" placeholder="Nombre, documento, celular o referencia"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-sec btn-peq" type="button" id="act-est">Actualizar</button><button class="btn btn-peq" type="button" id="rec-est" title="Crea los cobros del mes y envía los recordatorios que falten (se hace solo todos los días a las 7 a. m.)">Enviar recordatorios del mes</button></div></div>
    <div class="tabla-marco"><table><thead><tr><th>Estudiante</th><th>Contacto</th><th>Grupo</th><th>Cuenta</th><th>Pagos</th><th>Acciones</th></tr></thead><tbody id="filas-est"></tbody></table></div>`;
  const pintar = () => {
    const f = EST.filtro.toLowerCase();
    const lista = v.lista.filter(e => !f || [e.nombre, e.documento, e.telefono, e.email, e.referencia, e.acudienteNombre].join(' ').toLowerCase().includes(f));
    $('#filas-est').innerHTML = lista.map(e => {
      const pend = e.pagos.filter(p => p.estado === 'PENDIENTE'), ult = e.pagos.find(p => p.estado === 'CONFIRMADO');
      return `<tr><td><b>${esc(e.nombre)}</b><br><span class="mini secundario">${esc(e.tipoDoc)} ${esc(e.documento)} · ${esc(e.referencia)}</span>${e.menor ? `<br><span class="chip chip-aviso" style="margin-top:4px">Menor · ${esc(e.acudienteNombre)}</span>` : ''}</td>
        <td>${esc(e.telefono)}<br><span class="mini">${esc(e.email)}</span></td>
        <td>${esc(NIVEL_CORTO[e.nivel] || e.nivel)}${e.personalizada ? `<br><span class="mini secundario">${e.personalizada.disponibles} clases disponibles${e.personalizada.activo ? '' : ' · CUES en pausa'}</span>` : ''}</td>
        <td>${estCuenta(e)}${e.ultimoIngreso ? `<br><span class="mini secundario">Último ingreso: ${esc(fechaHora(e.ultimoIngreso))}</span>` : e.claveTemporal && e.claveVence ? `<br><span class="mini secundario">Clave temporal vence: ${esc(fechaHora(e.claveVence))}</span>` : ''}</td>
        <td>${pend.length ? estChip(pend.length === 1 ? 'Debe ' + estMesTexto(pend[0].mes) : 'Debe ' + pend.length + ' meses', 'chip-mal') : estChip('Al día', 'chip-ok')}${ult ? `<br><span class="mini secundario">Último pago: ${esc(estMesTexto(ult.mes))}</span>` : ''}</td>
        <td><button class="btn btn-sec btn-peq" data-est="ficha" data-id="${esc(e.id)}">Ver ficha</button>
          <button class="btn btn-sec btn-peq" data-est="wa" data-id="${esc(e.id)}">WhatsApp</button></td></tr>`;
    }).join('') || `<tr><td colspan="6" class="secundario">${v.lista.length ? 'Sin resultados.' : 'Aún no hay estudiantes. Se crean al confirmar el pago de una inscripción.'}</td></tr>`;
    etiquetarTablas(caja);
  };
  pintar();
  $('#buscar-est').addEventListener('input', e => { EST.filtro = e.target.value; pintar(); });
  $('#act-est').addEventListener('click', pintarAdmin);
  $('#rec-est').addEventListener('click', async e => {
    const b = e.currentTarget; bloquear(b, 'Revisando…');
    try {
      const r = await llamarAdmin('estRecordatorios');
      avisar(r.creados || r.enviados ? `${r.creados} cobros creados y ${r.enviados} recordatorios enviados${r.sinEnviar ? ` (${r.sinEnviar} quedan para mañana por la cuota de correos)` : ''}.` : `No hay recordatorios por enviar en ${estMesTexto(r.mes)}.`, 'ok', 9000);
      pintarAdmin();
    } catch (err) { desbloquear(b); avisar(err.message, 'error', 8000); }
  });
  caja.onclick = async e => {
    const b = e.target.closest('[data-est]'); if (!b) return;
    const id = b.dataset.id;
    if (b.dataset.est === 'pagar') return estDialogoPago(v.pendientes.find(p => p.id === id));
    if (b.dataset.est === 'anular') {
      const p = v.pendientes.find(x => x.id === id);
      if (!confirm(`¿Anular el cobro ${p.id} de ${p.nombre} (${p.mesTexto})? Úsalo solo si el cobro se creó por error.`)) return;
      bloquear(b, '…');
      try { avisar((await llamarAdmin('estAnularCobro', {id})).mensaje, 'ok'); pintarAdmin(); } catch (err) { desbloquear(b); avisar(err.message, 'error', 7000); }
      return;
    }
    const est = v.lista.find(x => x.id === id); if (!est) return;
    if (b.dataset.est === 'ficha') return estFicha(est);
    if (b.dataset.est === 'wa') return waIns(est.menor ? est.acudienteTelefono : est.telefono, `Hola ${(est.menor ? est.acudienteNombre : est.nombre).split(' ')[0]}, te escribimos de la Corporación Cultural y Artística Barakah.`);
  };
}
function estDialogoPago(p) {
  if (!p) return;
  const m = abrirModal(`<h2>Confirmar mensualidad</h2>
    <div class="pago-datos">
      <div class="pago-fila monto"><div><small>Valor que debe haber llegado</small><b>${pesos(p.valor)}</b><small>${esc(p.mesTexto)}</small></div></div>
      <div class="pago-fila"><div><small>Estudiante</small><b>${esc(p.nombre)}</b><small>${esc(p.referencia)}</small></div></div>
      <div class="pago-fila"><div><small>Código del cobro</small><b>${esc(p.id)}</b></div></div></div>
    <div class="campo"><label for="comp-est">Número o nota del comprobante (opcional)</label><input id="comp-est" maxlength="120" placeholder="Ej.: M12345678 · 3 mar 9:15 a. m."></div>
    <p class="nota" style="margin-top:14px">Antes de confirmar, verifica en tu app de Nequi o Bancolombia que el dinero ingresó.</p>
    <div class="acciones"><button class="btn btn-sec" type="button" data-cerrar>Cancelar</button><button class="btn btn-dorado" type="button" id="ok-pago-est">Confirmar pago</button></div>`);
  $('#ok-pago-est', m.caja).addEventListener('click', async e => {
    const b = e.currentTarget; bloquear(b, 'Confirmando…');
    try { const r = await llamarAdmin('estConfirmarPago', {id: p.id, comprobante: $('#comp-est', m.caja).value.trim()}); m.cerrar(); avisar(r.mensaje, 'ok', 8000); pintarAdmin(); }
    catch (err) { desbloquear(b); avisar(err.message, 'error', 8000); }
  });
}
function estFicha(e) {
  const fila = (k, val) => val ? `<div class="pago-fila"><div><small>${esc(k)}</small><b>${esc(val)}</b></div></div>` : '';
  const mesSig = (() => { const u = e.pagos.map(p => p.mes).sort().pop() || estHoy().slice(0, 7); const [y, mo] = u.split('-').map(Number); return mo === 12 ? (y + 1) + '-01' : y + '-' + String(mo + 1).padStart(2, '0'); })();
  const m = abrirModal(`<h2>${esc(e.nombre)}</h2>
    <div style="display:flex;gap:16px;align-items:center;margin-bottom:12px"><div id="foto-est" style="width:96px;height:96px;border-radius:50%;overflow:hidden;border:2px solid var(--color-principal);display:flex;align-items:center;justify-content:center" class="mini secundario">${e.tieneFoto ? 'Cargando…' : 'Sin foto'}</div>
      <div>${estCuenta(e)}<p class="mini secundario" style="margin:6px 0 0">Creada: ${esc(fechaHora(e.creado))}${e.primerIngreso ? ' · Primer ingreso: ' + esc(fechaHora(e.primerIngreso)) : ''}</p></div></div>
    <div class="pago-datos">${fila('Documento', e.tipoDoc + ' ' + e.documento)}${fila('Inscripción', e.referencia)}${fila('Grupo', NIVEL_CORTO[e.nivel] || e.nivel)}${fila('Celular', e.telefono)}${fila('Correo', e.email)}
      ${fila('Dirección', [e.direccion, e.barrio].filter(Boolean).join(' · '))}${fila('Contacto de emergencia', e.emergenciaNombre ? e.emergenciaNombre + ' · ' + e.emergenciaTelefono : '')}${e.menor ? fila('Acudiente', e.acudienteNombre + ' · ' + e.acudienteTelefono) : ''}</div>
    <h3 style="font-size:1.05rem;margin:16px 0 6px">Pagos</h3>
    <div class="tabla-marco"><table><thead><tr><th>Mes</th><th>Concepto</th><th>Valor</th><th>Estado</th></tr></thead><tbody>
      ${e.pagos.map(p => `<tr><td>${esc(p.mesTexto)}</td><td>${esc(p.concepto)}</td><td>${pesos(p.valor)}</td><td>${p.estado === 'CONFIRMADO' ? estChip('Pagado', 'chip-ok') : estChip('Pendiente', 'chip-aviso')}<br><span class="mini secundario">${p.estado === 'CONFIRMADO' ? esc(estFecha(p.pagada)) : 'hasta ' + esc(p.venceDia)}${p.comprobante ? ' · ' + esc(p.comprobante) : ''}</span></td></tr>`).join('') || '<tr><td colspan="4" class="secundario">Sin pagos.</td></tr>'}</tbody></table></div>
    ${e.personalizada ? estBloquePersonalizada(e.personalizada) : `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-top:12px">
      <div class="campo" style="margin:0"><label for="mes-cobro">Registrar un mes por adelantado</label><input id="mes-cobro" type="month" value="${esc(mesSig)}"></div>
      <button class="btn btn-sec btn-peq" type="button" id="nuevo-cobro">Crear cobro</button></div>`}
    <div class="acciones" style="flex-wrap:wrap">
      <button class="btn btn-sec" type="button" id="reenviar-est" title="Genera una contraseña temporal nueva (7 días) y reenvía el correo de bienvenida">Enviar nueva contraseña temporal</button>
      <button class="btn ${e.estado === 'ACTIVA' ? 'btn-peligro' : ''}" type="button" id="estado-est">${e.estado === 'ACTIVA' ? 'Desactivar cuenta' : 'Activar cuenta'}</button>
      <button class="btn btn-dorado" type="button" data-cerrar>Cerrar</button></div>`, {ancho: true});
  if (e.tieneFoto) llamarAdmin('estFoto', {id: e.id}).then(f => { const c = $('#foto-est', m.caja); if (c && f) c.innerHTML = `<img src="data:${esc(f.tipo)};base64,${f.datos}" alt="Foto de ${esc(e.nombre)}" style="width:100%;height:100%;object-fit:cover">`; }).catch(() => {});
  $('#reenviar-est', m.caja).addEventListener('click', async ev => {
    if (!confirm(`Se enviará una contraseña temporal nueva a ${e.email}. La contraseña actual de ${e.nombre.split(' ')[0]} dejará de funcionar. ¿Continuar?`)) return;
    const b = ev.currentTarget; bloquear(b, 'Enviando…');
    try { avisar((await llamarAdmin('estReenviarAcceso', {id: e.id})).mensaje, 'ok', 9000); m.cerrar(); pintarAdmin(); } catch (err) { desbloquear(b); avisar(err.message, 'error', 8000); }
  });
  $('#estado-est', m.caja).addEventListener('click', async ev => {
    const activar = e.estado !== 'ACTIVA';
    if (!activar && !confirm(`${e.nombre} no podrá entrar a Mi espacio. ¿Desactivar la cuenta?`)) return;
    const b = ev.currentTarget; bloquear(b, '…');
    try { avisar((await llamarAdmin('estEstado', {id: e.id, estado: activar ? 'ACTIVA' : 'INACTIVA'})).mensaje, 'ok'); m.cerrar(); pintarAdmin(); } catch (err) { desbloquear(b); avisar(err.message, 'error', 8000); }
  });
  if (e.personalizada) return estAccionesPersonalizada(e, m);
  $('#nuevo-cobro', m.caja).addEventListener('click', async ev => {
    const b = ev.currentTarget; bloquear(b, '…');
    try { avisar((await llamarAdmin('estNuevoCobro', {estudianteId: e.id, mes: $('#mes-cobro', m.caja).value})).mensaje, 'ok', 8000); m.cerrar(); pintarAdmin(); } catch (err) { desbloquear(b); avisar(err.message, 'error', 8000); }
  });
}

/* ---------------- Formación personalizada ---------------- */
const EST_CLASE = {PROGRAMADA: 'Agendada', REALIZADA: 'Realizada', CANCELADA_ESTUDIANTE: 'Canceló el estudiante (se descuenta)', CANCELADA_SIN_COSTO: 'Cancelada sin descontar', CANCELADA_BARAKAH: 'Cancelada por Barakah (se repone)'};
function estBloquePersonalizada(p) {
  return `<h3 style="font-size:1.05rem;margin:16px 0 6px">Formación personalizada · ${p.disponibles} clases disponibles${p.activo ? '' : ' · CUES en pausa'}</h3>
    ${p.disponibilidad ? `<p class="mini secundario" style="margin:0 0 8px">Prefiere: ${esc(p.disponibilidad)}</p>` : ''}
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn btn-peq" type="button" data-pers="CLASE">Cobrar 1 clase</button>
      <button class="btn btn-peq" type="button" data-pers="MES">Cobrar mensualidad de 4 clases</button>
      <button class="btn btn-sec btn-peq" type="button" id="enlace-copiar">Copiar enlace del docente</button>
      <button class="btn btn-sec btn-peq" type="button" id="enlace-wa">Enviarlo por WhatsApp</button>
      <button class="btn btn-sec btn-peq" type="button" id="enlace-nuevo" title="El enlace anterior deja de funcionar">Cambiar enlace</button></div>
    <ul class="mini" style="margin:10px 0 0;padding-left:18px">${p.clases.map(c => `<li>${esc(c.texto)} · ${esc(c.hora)} · ${esc(c.docente)} · ${esc(EST_CLASE[c.estado] || c.estado)}${c.nota ? ' · ' + esc(c.nota) : ''}</li>`).join('') || '<li class="secundario">Sin clases agendadas.</li>'}</ul>`;
}
function estAccionesPersonalizada(e, m) {
  const enlace = renovar => llamarAdmin('estEnlaceDocente', {id: e.id, renovar}).then(r => r.url);
  const texto = url => `Agenda de formación personalizada de ${e.nombre}. Enlace privado, no lo reenvíes: ${url}`;
  const accion = (sel, fn) => $$(sel, m.caja).forEach(b => b.addEventListener('click', async () => {
    bloquear(b, '…');
    try { await fn(b); } catch (err) { avisar(err.message, 'error', 8000); }
    desbloquear(b);
  }));
  accion('[data-pers]', async b => { avisar((await llamarAdmin('estCobroClases', {id: e.id, modalidad: b.dataset.pers})).mensaje, 'ok', 8000); m.cerrar(); pintarAdmin(); });
  accion('#enlace-copiar', async () => {
    const url = await enlace(false);
    try { await navigator.clipboard.writeText(url); avisar('Enlace copiado. Envíalo solo al docente.', 'ok', 8000); } catch (err) { prompt('Copia el enlace del docente:', url); }
  });
  accion('#enlace-wa', async () => { location.href = 'https://wa.me/?text=' + encodeURIComponent(texto(await enlace(false))); });
  accion('#enlace-nuevo', async () => {
    if (!confirm('El enlace anterior dejará de funcionar. ¿Continuar?')) return;
    await enlace(true); avisar('Enlace cambiado. Copia y envía el nuevo.', 'ok', 8000);
  });
}

/* ---------------- Asistencia ---------------- */
async function adminAsistencia(caja) {
  if (!EST.fechaAsis) EST.fechaAsis = estHoy();
  const v = await llamarAdmin('estAsistencia', {fecha: EST.fechaAsis, nivel: EST.nivelAsis});
  caja.innerHTML = `<div class="nota" style="margin-bottom:16px">Marca quién asistió a cada clase. Cada estudiante ve su historial de asistencia en Mi espacio.</div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin-bottom:14px">
      <div class="campo"><label for="asis-fecha">Fecha de la clase</label><input id="asis-fecha" type="date" max="${estHoy()}" value="${esc(EST.fechaAsis)}"></div>
      <div class="campo"><label for="asis-nivel">Grupo</label><select id="asis-nivel">${Object.entries(NIVEL_CORTO).map(([k, t]) => `<option value="${k}" ${EST.nivelAsis === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div></div>
    ${v.lista.length ? `<div class="tabla-marco"><table><thead><tr><th>Estudiante</th><th>Asistió</th></tr></thead><tbody>
      ${v.lista.map(x => `<tr><td>${esc(x.nombre)}</td><td><label style="display:flex;gap:8px;align-items:center;cursor:pointer"><input type="checkbox" data-asis="${esc(x.id)}" ${x.asistio ? 'checked' : ''} style="width:22px;height:22px"> ${x.asistio === null ? '<span class="mini secundario">sin marcar</span>' : ''}</label></td></tr>`).join('')}</tbody></table></div>
      <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><button class="btn btn-sec btn-peq" type="button" id="asis-todos">Marcar a todos</button><button class="btn btn-dorado" type="button" id="asis-guardar">Guardar asistencia</button></div>`
      : '<div class="nota">No hay estudiantes activos en este grupo.</div>'}`;
  $('#asis-fecha').addEventListener('change', e => { EST.fechaAsis = e.target.value; pintarAdmin(); });
  $('#asis-nivel').addEventListener('change', e => { EST.nivelAsis = e.target.value; pintarAdmin(); });
  const todos = $('#asis-todos'); if (todos) todos.addEventListener('click', () => $$('[data-asis]', caja).forEach(c => { c.checked = true; }));
  const guardar = $('#asis-guardar');
  if (guardar) guardar.addEventListener('click', async e => {
    const b = e.currentTarget, marcas = {};
    $$('[data-asis]', caja).forEach(c => { marcas[c.dataset.asis] = c.checked; });
    bloquear(b, 'Guardando…');
    try { avisar((await llamarAdmin('estGuardarAsistencia', {fecha: EST.fechaAsis, nivel: EST.nivelAsis, marcas})).mensaje, 'ok'); pintarAdmin(); } catch (err) { desbloquear(b); avisar(err.message, 'error', 8000); }
  });
}

/* ---------------- Anuncios ---------------- */
async function adminAnuncios(caja) {
  const lista = await llamarAdmin('estAnuncios'), a = EST.editarAnuncio ? lista.find(x => x.id === EST.editarAnuncio) || {} : {};
  caja.innerHTML = `<div class="nota" style="margin-bottom:16px">Los anuncios aparecen en el inicio de Mi espacio. Si les pones fecha, también aparecen en el calendario del estudiante (muestras, ensayos, clases canceladas o repuestas).</div>
    <form class="tarjeta form-grid" id="form-anuncio" novalidate>
      <h2 style="font-size:1.15rem;margin:0">${a.id ? 'Editar anuncio' : 'Nuevo anuncio'}</h2>
      <div class="campo"><label for="an-titulo">Título</label><input id="an-titulo" maxlength="120" value="${esc(a.titulo || '')}"></div>
      <div class="campo"><label for="an-texto">Texto</label><textarea id="an-texto" rows="5" maxlength="2000">${esc(a.texto || '')}</textarea></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <div class="campo"><label for="an-nivel">Para</label><select id="an-nivel">${[['TODOS', 'Todos los grupos']].concat(Object.entries(NIVEL_CORTO).map(([k, t]) => [k, 'Grupo ' + t.toLowerCase()])).map(([k, t]) => `<option value="${k}" ${(a.nivel || 'TODOS') === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
        <div class="campo"><label for="an-fecha">Fecha en el calendario (opcional)</label><input id="an-fecha" type="date" value="${esc(a.fecha || '')}"></div>
        <div class="campo"><label for="an-estado">Estado</label><select id="an-estado"><option value="PUBLICADO">Publicado</option><option value="OCULTO" ${a.estado === 'OCULTO' ? 'selected' : ''}>Oculto</option></select></div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${a.id ? '<button class="btn btn-sec" type="button" id="an-cancelar">Cancelar</button>' : ''}<button class="btn btn-dorado" type="submit">${a.id ? 'Guardar cambios' : 'Publicar anuncio'}</button></div></form>
    <div class="tabla-marco" style="margin-top:18px"><table><thead><tr><th>Anuncio</th><th>Para</th><th>Fecha</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
      ${lista.map(x => `<tr><td><b>${esc(x.titulo)}</b><br><span class="mini secundario">${esc(String(x.texto).slice(0, 120))}${String(x.texto).length > 120 ? '…' : ''}</span></td><td>${esc(x.nivel === 'TODOS' ? 'Todos' : NIVEL_CORTO[x.nivel] || x.nivel)}</td><td>${esc(x.fecha || '')}</td>
        <td>${x.estado === 'PUBLICADO' ? estChip('Publicado', 'chip-ok') : estChip('Oculto')}</td>
        <td><button class="btn btn-sec btn-peq" data-an="editar" data-id="${esc(x.id)}">Editar</button><button class="btn btn-peligro btn-peq" data-an="eliminar" data-id="${esc(x.id)}">Eliminar</button></td></tr>`).join('') || '<tr><td colspan="5" class="secundario">Aún no hay anuncios.</td></tr>'}</tbody></table></div>`;
  etiquetarTablas(caja);
  const cancelar = $('#an-cancelar'); if (cancelar) cancelar.addEventListener('click', () => { EST.editarAnuncio = null; pintarAdmin(); });
  $('#form-anuncio').addEventListener('submit', async ev => {
    ev.preventDefault(); const b = $('button[type="submit"]', ev.target); bloquear(b, 'Guardando…');
    try {
      const r = await llamarAdmin('estGuardarAnuncio', {id: a.id || '', titulo: $('#an-titulo').value, texto: $('#an-texto').value, nivel: $('#an-nivel').value, fecha: $('#an-fecha').value, estado: $('#an-estado').value});
      avisar(r.mensaje, 'ok'); EST.editarAnuncio = null; pintarAdmin();
    } catch (err) { desbloquear(b); avisar(err.message, 'error', 8000); }
  });
  caja.onclick = async ev => {
    const b = ev.target.closest('[data-an]'); if (!b) return;
    if (b.dataset.an === 'editar') { EST.editarAnuncio = b.dataset.id; pintarAdmin(); window.scrollTo({top: 0, behavior: 'smooth'}); return; }
    if (!confirm('¿Eliminar este anuncio? Los estudiantes dejarán de verlo.')) return;
    bloquear(b, '…');
    try { avisar((await llamarAdmin('estEliminarAnuncio', {id: b.dataset.id})).mensaje, 'ok'); pintarAdmin(); } catch (err) { desbloquear(b); avisar(err.message, 'error', 7000); }
  };
}
