/* ==========================================================================
   FIRMA ELECTRÓNICA · Corporación Barakah · módulo del panel y página de firma · v1.0
   Se carga después del script principal de index.html y usa sus utilidades
   ($, $$, esc, avisar, bloquear, desbloquear, cargando, abrirModal, Sesion, ADMIN…).
   Servidor: proyecto de Apps Script independiente "Firmas Barakah" (repo barakahco, servidor/firmas).
   ========================================================================== */
'use strict';
const FIRMAS_CONFIG = {
  /* URL /exec del servidor "Firmas Barakah" (o la del Worker de Cloudflare si se usa el proxy).
     Vacío = el módulo muestra las instrucciones de instalación. No es un secreto. */
  API_URL: 'https://script.google.com/macros/s/AKfycbxcffjf2rcIU1GVWo31N19iIvvPICFoIRscbh_guJTA-Gx68cFVQ070ZSuuihAEMw0/exec',
  OBTENER_IP: true   // consulta la IP pública del firmante en api.ipify.org (se informa en el aviso de privacidad)
};

const FE_TIPOS = {CONTRATO: 'Contrato', CUENTA_COBRO: 'Cuenta de cobro', AUTORIZACION: 'Autorización', OTRO: 'Otro documento'};
const FE_ESTADOS = {BORRADOR: ['Borrador', ''], ENVIADO: ['En firma', 'chip-aviso'], PARCIAL: ['Firmado en parte', 'chip-aviso'], COMPLETADO: ['Firmado', 'chip-ok'],
  RECHAZADO: ['Rechazado', 'chip-mal'], ANULADO: ['Anulado', 'chip-mal'], VENCIDO: ['Plazo vencido', 'chip-mal']};
const FE_EST_FIRMANTE = {PENDIENTE: ['En espera de turno', ''], NOTIFICADO: ['Enviado', 'chip-aviso'], ABIERTO: ['Lo abrió', 'chip-aviso'], FIRMADO: ['Firmó', 'chip-ok'],
  RECHAZADO: ['Rechazó', 'chip-mal'], ANULADO: ['Anulado', '']};
const FE_COBRO = {PENDIENTE: ['Pendiente', 'chip-aviso'], PAGADO: ['Pagado', 'chip-ok'], VENCIDO: ['Vencido', 'chip-mal'], ANULADO: ['Anulado', '']};
const FE_VARIABLES_AUTO = [['fecha_hoy', 'Fecha de hoy'], ['entidad', 'Nombre de la Corporación'], ['razon_social', 'Razón social registrada'], ['nit', 'NIT'], ['representante', 'Representante legal'],
  ['representante_documento', 'Documento del representante'], ['ciudad', 'Ciudad'], ['direccion_entidad', 'Dirección'], ['correo_entidad', 'Correo'], ['telefono_entidad', 'Teléfono']];
const FE = {detalle: null, editarDoc: null, editarPlantilla: undefined, plantillas: null, filtro: '', estado: '', ip: null, verArchivados: false};
const chipFE = (mapa, k) => { const e = mapa[k] || [k, '']; return `<span class="chip ${e[1]}">${esc(e[0])}</span>`; };
const pesosFE = n => '$' + Math.round(Number(n) || 0).toLocaleString('es-CO');

/* ---------- Estilos propios del módulo (respetan la paleta del panel) ---------- */
(function estilosFirmas() {
  const s = document.createElement('style');
  s.textContent = `
  .fe-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:18px}
  .fe-kpi{background:var(--fondo-elevado);border:1px solid var(--borde);border-radius:var(--radio-sm);padding:14px}
  .fe-kpi b{display:block;font-size:1.5rem;color:var(--color-brillo)}.fe-kpi span{font-size:.82rem;color:var(--texto-sec)}
  .fe-doc-marco{background:#e9e6ec;border-radius:12px;overflow:hidden;border:1px solid var(--borde)}
  .fe-doc-marco iframe{width:100%;height:68vh;min-height:420px;border:0;display:block;background:#fff}
  .fe-pad{width:100%;height:190px;background:#fff;border-radius:10px;touch-action:none;cursor:crosshair;display:block}
  .fe-escrita{font-family:'Brush Script MT','Segoe Script','Lucida Handwriting',cursive;font-style:italic;font-size:2.3rem;color:#1b1b6b;background:#fff;border-radius:10px;padding:14px 18px;min-height:86px;overflow:hidden;white-space:nowrap}
  .fe-paso{border-left:3px solid var(--color-principal);padding-left:14px;margin:18px 0}
  .fe-paso h3{margin:0 0 8px;font-size:1.05rem}
  .fe-check{display:flex;gap:10px;align-items:flex-start;margin:8px 0;font-size:.92rem;line-height:1.45}
  .fe-check input{width:22px;height:22px;flex:0 0 22px;margin-top:2px;accent-color:var(--color-principal)}
  .fe-otp{letter-spacing:.45em;font-size:1.5rem !important;text-align:center;font-weight:700}
  .fe-seg{display:inline-flex;border:1px solid var(--borde-fuerte);border-radius:999px;overflow:hidden;margin-bottom:10px}
  .fe-seg button{background:none;border:0;color:var(--texto-sec);font:600 .9rem var(--f-texto);padding:9px 16px;cursor:pointer}
  .fe-seg button[aria-pressed="true"]{background:var(--color-principal);color:#000}
  .fe-huella{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.78rem;word-break:break-all;color:var(--texto-sec)}
  .fe-tiempo{display:grid;gap:2px;max-height:380px;overflow:auto;font-size:.84rem}
  .fe-tiempo div{padding:6px 0;border-bottom:1px solid rgba(254,203,74,.1);overflow-wrap:anywhere}
  [data-f] .chip{white-space:nowrap;align-self:flex-start}
  .fe-editor{background:#fff;color:#111;min-height:320px;max-height:60vh;overflow:auto;border-radius:0 0 10px 10px;padding:18px 22px;line-height:1.5;font:15px Arial,Helvetica,sans-serif}
  .fe-editor h2,.fe-editor h3{color:#301638;font-family:Arial,sans-serif}.fe-editor p{margin:0 0 9px}
  .fe-editor:focus{outline:3px solid rgba(254,203,74,.5)}
  .fe-barra-ed{display:flex;flex-wrap:wrap;gap:4px;background:#ece6ef;padding:6px;border-radius:10px 10px 0 0}
  .fe-barra-ed button,.fe-barra-ed select{background:#fff;color:#301638;border:1px solid #cdbfd3;border-radius:6px;padding:5px 9px;font:600 .82rem var(--f-texto);cursor:pointer;min-height:32px}
  .fe-html{width:100%;min-height:320px;font:13px ui-monospace,Menlo,Consolas,monospace;border-radius:0 0 10px 10px;padding:12px}
  .fe-firmante{display:grid;gap:8px;grid-template-columns:60px 1.3fr 1.3fr 1fr 1fr;align-items:end;padding:10px;border:1px solid var(--borde);border-radius:var(--radio-sm);margin-bottom:8px}
  .fe-firmante .fe-extra{grid-column:1/-1;display:grid;gap:8px;grid-template-columns:1fr 1fr 1fr auto;align-items:end}
  .fe-firmante .fe-pago{grid-column:1/-1;display:grid;gap:8px;grid-template-columns:minmax(170px,240px) minmax(0,1fr);align-items:end}
  .fe-firmante .fe-pago input{min-width:0;width:100%}
  @media (max-width:760px){.fe-firmante,.fe-firmante .fe-extra,.fe-firmante .fe-pago{grid-template-columns:1fr}}
  .fe-barras{display:grid;gap:8px}.fe-barras div{display:grid;grid-template-columns:150px 1fr 60px;gap:10px;align-items:center;font-size:.86rem}
  .fe-barras i{display:block;height:14px;border-radius:7px;background:var(--color-principal);min-width:2px}
  .fe-acciones{display:flex;flex-wrap:wrap;gap:8px}
  .fe-ok{font-size:3rem;line-height:1;color:var(--exito)}
  .fe-intro{background:rgba(250,186,47,.1);border:1px solid rgba(250,186,47,.35);border-radius:12px;padding:12px 16px;margin:0 0 14px;line-height:1.5}
  .fe-grid{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:18px;align-items:start;margin-top:12px}
  .fe-der{position:sticky;top:12px;background:#fff;color:#222;border-radius:10px;padding:16px;display:flex;flex-direction:column;gap:14px}
  .fe-der-tit{font-family:Montserrat,sans-serif;font-size:1.15rem;margin:0;color:#222;text-align:center}
  .fe-der .secundario{color:#666}.fe-der .btn-sec{color:#222;border-color:#bbb}
  .fe-config{display:flex;align-items:center;justify-content:center;width:100%;min-height:84px;margin-top:6px;border:1px dashed #cfcfd6;border-radius:8px;background:#f4f4f8;cursor:pointer;color:#c62828;text-decoration:underline;font-size:1rem}
  .fe-config img{max-height:70px;max-width:100%}.fe-config [hidden]{display:none!important}
  .fe-fin{border-top:1px solid #eee;padding-top:12px;color:#444}
  .fe-cab{margin:14px 0 4px}
  .fe-fuentes{border:1px solid #ddd;border-radius:6px;margin:10px 0;max-height:210px;overflow:auto;background:#fff;color:#111}
  .fe-fuentes label{display:flex;align-items:center;gap:12px;padding:6px 12px;border-bottom:1px solid #eee;cursor:pointer}
  .fe-fuentes label:last-child{border-bottom:0}.fe-fuentes span{min-height:44px;display:flex;align-items:center}
  .fe-resumen{display:grid;grid-template-columns:230px 1fr;gap:20px;text-align:left;color:#222;background:#fff}
  .fe-mini .fe-doc-marco{margin:0}
  @media (max-width:860px){.fe-grid{grid-template-columns:minmax(0,1fr);padding-bottom:90px}.fe-der{position:static}.fe-resumen{grid-template-columns:minmax(0,1fr)}.fe-fin{position:fixed;left:0;right:0;bottom:70px;z-index:40;background:#fff;border-top:2px solid #faba2f;padding:10px 16px;display:flex;align-items:center;gap:12px}.fe-fin p{margin:0!important;flex:1}.fe-fin .btn{width:auto;flex:1}}
  .fe-izq{min-width:0}
  .fe-barra-firma{position:sticky;bottom:0;z-index:5;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;background:#301638;border-top:1px solid var(--borde-fuerte);padding:12px 4px;margin-top:16px}
  .fe-barra-firma .btn-grande{font-size:1.05rem;padding:13px 26px}
  .fe-colores{display:flex;gap:10px;align-items:center;margin:0 0 10px}.fe-colores button{width:30px;height:30px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0}.fe-colores button[aria-pressed="true"]{border-color:#fff;box-shadow:0 0 0 2px var(--color-principal)}
  .fe-firma-vista{background:#fff;border-radius:10px;padding:10px;text-align:center}.fe-firma-vista img{max-width:100%;max-height:110px;display:inline-block}
  .fe-subir{border:2px dashed var(--borde-fuerte);border-radius:12px;padding:22px;text-align:center}`;
  document.head.appendChild(s);
})();

/* ==========================================================================
   COMUNICACIÓN CON EL SERVIDOR DE FIRMAS
   ========================================================================== */
async function ipPublicaFE() {
  if (FE.ip !== null || !FIRMAS_CONFIG.OBTENER_IP) return FE.ip || '';
  try {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), 2500);
    const j = await (await fetch('https://api.ipify.org?format=json', {signal: c.signal, cache: 'no-store'})).json(); clearTimeout(t);
    FE.ip = /^[0-9a-f.:]{3,45}$/i.test(j.ip) ? j.ip : '';
  } catch (e) { FE.ip = ''; }
  return FE.ip;
}
/* Consultas de solo lectura: se pueden repetir sin riesgo. Las demás acciones (guardar, enviar, firmar…) se intentan una sola vez. */
const FE_LECTURAS = new Set(['fadmin_resumen', 'fadmin_config', 'fadmin_plantillas', 'fadmin_documentos', 'fadmin_documento', 'fadmin_cobros', 'fadmin_analitica', 'fadmin_vista_previa', 'fadmin_auditoria_verificar']);
const FE_MEMORIA = new Set(['fadmin_config', 'fadmin_plantillas']);
const FirmasApi = {
  cola: Promise.resolve(),
  /* Un intento: sin cookies de Google y con límite de espera (si se cuelga, se aborta). */
  async intento(accion, datos, cliente, limiteMs) {
    const ctl = new AbortController(); const reloj = setTimeout(() => ctl.abort(), limiteMs);
    try {
      let r;
      try { r = await fetch(FIRMAS_CONFIG.API_URL, {method: 'POST', credentials: 'omit', signal: ctl.signal, body: JSON.stringify(Object.assign({accion, cliente}, datos))}); }
      catch (e) { const err = new Error(e && e.name === 'AbortError' ? 'El servidor de firmas tardó demasiado en responder. Pulsa de nuevo la pestaña; si se repite, espera un minuto e intenta otra vez.' : 'No hay conexión con el servidor de firmas. Intenta de nuevo.'); err.reintentable = true; throw err; }
      let j; try { j = await r.json(); } catch (e) { const err = new Error('El servidor de firmas respondió de forma inesperada.'); err.reintentable = true; throw err; }
      if (!j.ok) { const err = new Error(j.error || 'Ocurrió un error.'); err.codigo = j.codigo; throw err; }
      return j.data;
    } finally { clearTimeout(reloj); }
  },
  async llamar(accion, datos = {}, conIp = false) {
    if (!FIRMAS_CONFIG.API_URL) throw new Error('El servidor de firmas aún no está instalado.');
    const cliente = {agente: navigator.userAgent, zona: (Intl.DateTimeFormat().resolvedOptions().timeZone || ''), pantalla: screen.width + 'x' + screen.height, ip: conIp ? await ipPublicaFE() : ''};
    /* Las consultas normalmente responden en 2 a 5 s. Si una se cuelga (pasa a veces con Apps Script), se repite pronto en lugar de esperar 45 s. */
    const lectura = FE_LECTURAS.has(accion), intentos = lectura ? 3 : 1, limite = lectura ? 15000 : (FIRMAS_CONFIG.TIEMPO_LIMITE_MS || 45000);
    for (let i = 1; ; i++) {
      try { return await this.intento(accion, datos, cliente, limite); }
      catch (err) { if (!err.reintentable || i >= intentos) throw err; }
    }
  },
  /* Panel: de una en una, para no saturar el arranque en frío de Apps Script con peticiones simultáneas. */
  memoria: new Map(),   // respuestas recientes de plantillas y ajustes, para no pedirlas de nuevo al cambiar de pestaña
  admin(accion, datos = {}) {
    const clave = 'fadmin_' + accion;
    if (FE_MEMORIA.has(clave)) { const m = this.memoria.get(clave); if (m && Date.now() - m.t < 60000) return Promise.resolve(JSON.parse(m.j)); }
    else if (!FE_LECTURAS.has(clave)) this.memoria.clear();   // una escritura invalida lo guardado
    const ejecutar = async () => {
      try { const r = await this.llamar(clave, Object.assign({token: Sesion.token()}, datos)); if (FE_MEMORIA.has(clave)) this.memoria.set(clave, {t: Date.now(), j: JSON.stringify(r)}); return r; }
      catch (err) { if (err.codigo === 'SESION') { Sesion.salir(); avisar('La sesión venció. Ingresa de nuevo.', 'error'); enrutar(); } throw err; }
    };
    const p = this.cola.then(ejecutar, ejecutar);
    this.cola = p.catch(() => {});
    return p;
  }
};
function descargarBase64FE(b64, nombre, tipo) {
  const bin = atob(b64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], {type: tipo || 'application/pdf'}));
  const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
const iframeDoc = (html, alto) => `<div class="fe-doc-marco" data-alto="${alto || '68vh'}"><iframe sandbox="" title="Documento" ${alto ? `style="height:${alto}"` : ''} srcdoc="${esc(html)}"></iframe></div>`;
/* La hoja carta mide unos 816 px: en pantallas angostas se reduce para verla completa, sin desplazarse hacia los lados. */
function escalarMarcosFE(raiz) {
  const W = 816;
  $$('.fe-doc-marco', raiz).forEach(marco => {
    const fr = $('iframe', marco); if (!fr) return;
    const alto = marco.dataset.alto || '68vh'; const H = /vh$/.test(alto) ? Math.max(420, window.innerHeight * parseFloat(alto) / 100) : parseFloat(alto) || 520;
    const ancho = marco.clientWidth; if (!ancho) return;
    if (ancho >= W) { fr.style.cssText = `height:${H}px`; marco.style.height = ''; return; }
    const k = ancho / W;
    fr.style.cssText = `width:${W}px;height:${Math.round(H / k)}px;transform:scale(${k});transform-origin:0 0`; marco.style.height = Math.round(H) + 'px';
  });
}
window.addEventListener('resize', () => { if (document.querySelector('.fe-doc-marco')) escalarMarcosFE(document); });
function vistaPreviaModal(html, titulo) {
  const {caja} = abrirModal(`<h2>${esc(titulo || 'Vista previa')}</h2>${iframeDoc(html, '65vh')}<div style="margin-top:14px;text-align:right"><button class="btn btn-sec btn-peq" data-cerrar type="button">Cerrar</button></div>`, {ancho: true});
  escalarMarcosFE(caja);
}
const waUrlFE = (celular, texto) => `https://wa.me/${celular || ''}?text=${encodeURIComponent(texto)}`;

/* ==========================================================================
   PANEL · sección "Firma electrónica"
   ========================================================================== */
SECCIONES_ADMIN.firmas = {titulo: 'Firma electrónica', pestanas: [['fdocs', 'Documentos'], ['fnuevo', 'Nuevo documento'], ['fplantillas', 'Plantillas'], ['fcobros', 'Cuentas por cobrar'], ['fanalitica', 'Analítica'], ['fajustes', 'Membrete y ajustes']]};

/* Precalentamiento: Apps Script tarda varios segundos en responder la primera vez tras un rato sin uso (arranque en frío y
   verificación de la sesión). Al abrir el panel, en cualquier sección, se hace una consulta silenciosa de solo lectura para
   que la sección Firma electrónica ya esté lista cuando se entre a ella. */
let feCalentado = false;
function precalentarFirmas() {
  if (feCalentado || !FIRMAS_CONFIG.API_URL) return;
  let token = ''; try { token = Sesion.token(); } catch (e) {}
  if (!token) return;
  feCalentado = true;
  FirmasApi.admin('config').catch(() => { feCalentado = false; });
}
/* Mientras el panel está abierto y ya se usó Firma electrónica, una consulta liviana cada 4 minutos mantiene despierto el servidor y recordada la sesión. */
setInterval(() => { if (feCalentado && !document.hidden && document.getElementById('admin-cuerpo')) { feCalentado = true; FirmasApi.admin('resumen').catch(() => {}); } }, 240000);
try {
  const pintarAdminOriginal = pintarAdmin;
  pintarAdmin = async function () { setTimeout(precalentarFirmas, 300); return pintarAdminOriginal.apply(this, arguments); };
} catch (e) { /* si el panel cambia, el precalentamiento simplemente no se activa */ }

const FirmasPanel = {
  async pintar(caja, pestana) {
    if (!FIRMAS_CONFIG.API_URL) { caja.innerHTML = instruccionesInstalacionFE(); return; }
    caja.onclick = null;
    const vistas = {fdocs: feDocumentos, fnuevo: feNuevo, fplantillas: fePlantillas, fcobros: feCobros, fanalitica: feAnalitica, fajustes: feAjustes};
    await (vistas[pestana] || feDocumentos)(caja);
  }
};
function instruccionesInstalacionFE() {
  return `<div class="tarjeta"><h3 style="margin-top:0">Instala el servidor de firmas</h3>
    <ol style="line-height:1.7"><li>Con la cuenta infobarakah.co@gmail.com abre script.google.com y crea el proyecto <b>Firmas Barakah</b>.</li>
    <li>Pega <code>servidor/firmas/FirmasCodigo.gs</code> (repo barakahco) y el manifiesto <code>appsscript.json</code>.</li>
    <li>Ejecuta <b>instalarFirmas</b> y acepta los permisos. Se crean una hoja y una carpeta privadas, independientes de la boletería.</li>
    <li>Implementa como aplicación web (Ejecutar como: yo · Acceso: cualquier usuario) y pega la URL /exec en <code>FIRMAS_CONFIG.API_URL</code> de <code>firmas.js</code>.</li></ol>
    <p class="nota">Este módulo no modifica el servidor de la boletería ni su hoja de cálculo.</p></div>`;
}
function irDocumentoFE(id) { FE.detalle = id; FE.editarDoc = null; if (ADMIN.pestana === 'fdocs') pintarAdmin(); else irPestana('fdocs'); }

/* ---------- Documentos: listado ---------- */
async function feDocumentos(caja) {
  if (FE.detalle) return feDetalle(caja, FE.detalle);
  const [res, docs] = await Promise.all([FirmasApi.admin('resumen'), FirmasApi.admin('documentos')]);
  const filtrar = () => docs.filter(d => (!!d.archivado === FE.verArchivados) && (!FE.estado || d.estado === FE.estado || (FE.estado === 'CURSO' && (d.estado === 'ENVIADO' || d.estado === 'PARCIAL'))) &&
    (!FE.filtro || sinTildes([d.id, d.titulo, d.cliente, d.referenciaExterna].join(' ')).includes(sinTildes(FE.filtro))));
  caja.innerHTML = `<div class="fe-kpis">
      <div class="fe-kpi"><b>${res.enFirma}</b><span>En proceso de firma</span></div>
      <div class="fe-kpi"><b>${res.completados}</b><span>Firmados</span></div>
      <div class="fe-kpi"><b>${res.borradores}</b><span>Borradores</span></div>
      <div class="fe-kpi"><b>${pesosFE(res.porCobrar)}</b><span>Por cobrar</span></div>
      <div class="fe-kpi"><b>${res.cupoCorreo}</b><span>Correos disponibles hoy (cuenta compartida con la boletería)</span></div></div>
    <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin-bottom:14px">
      <div class="campo" style="flex:1 1 260px"><label for="fe-buscar">Buscar</label><input id="fe-buscar" value="${esc(FE.filtro)}" placeholder="Código, título, cliente o referencia"></div>
      <div class="campo" style="flex:0 1 220px"><label for="fe-estado">Estado</label><select id="fe-estado"><option value="">Todos</option><option value="CURSO" ${FE.estado === 'CURSO' ? 'selected' : ''}>En proceso</option>
        ${Object.entries(FE_ESTADOS).map(([k, v]) => `<option value="${k}" ${FE.estado === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></div>
      <label class="mini" style="display:flex;gap:6px;align-items:center;padding-bottom:12px"><input type="checkbox" id="fe-arch" ${FE.verArchivados ? 'checked' : ''}> Ver archivados</label>
      <button class="btn btn-dorado btn-peq" id="fe-nuevo" type="button">+ Nuevo documento</button></div>
    <div class="tabla-marco"><table><thead><tr><th>Código</th><th>Documento</th><th>Cliente</th><th>Estado</th><th>Firmas</th><th>Fechas</th><th></th></tr></thead><tbody id="fe-filas"></tbody></table></div>
    <p class="mini secundario" style="margin-top:12px">Base de datos de firmas: <a href="${esc(res.hoja)}" target="_blank" rel="noopener">hoja privada</a> · <a href="${esc(res.carpeta)}" target="_blank" rel="noopener">carpeta de documentos</a> · servidor v${esc(res.version)}</p>`;
  const pintarFilas = () => {
    const lista = filtrar();
    $('#fe-filas', caja).innerHTML = lista.map(d => {
      const firmados = d.firmantes.filter(f => f.estado === 'FIRMADO').length;
      return `<tr><td><b>${esc(d.id)}</b>${Number(d.version) > 1 ? `<br><span class="mini secundario">v${esc(d.version)}</span>` : ''}</td>
        <td>${esc(d.titulo)}<br><span class="mini secundario">${esc(FE_TIPOS[d.tipo] || d.tipo)}${d.referenciaExterna ? ' · ' + esc(d.referenciaExterna) : ''}</span></td>
        <td>${esc(d.cliente || '—')}${Number(d.valor) ? `<br><span class="mini secundario">${pesosFE(d.valor)}</span>` : ''}</td>
        <td>${chipFE(FE_ESTADOS, d.estado)}</td>
        <td>${firmados}/${d.firmantes.length}<br><span class="mini secundario">${d.modo === 'SECUENCIAL' ? 'En orden' : 'Paralelo'}</span></td>
        <td class="mini">Creado ${esc(fechaHora(d.creado))}${d.completado ? '<br>Firmado ' + esc(fechaHora(d.completado)) : d.venceEnlace && d.estado !== 'BORRADOR' ? '<br>Vence ' + esc(fechaHora(d.venceEnlace)) : ''}${d.fechaVencimiento ? '<br>Contrato hasta ' + esc(d.fechaVencimiento) : ''}</td>
        <td><button class="btn btn-sec btn-peq" data-ver="${esc(d.id)}" type="button">Abrir</button></td></tr>`;
    }).join('') || `<tr><td colspan="7" class="vacio" style="padding:30px">${docs.length ? 'Ningún documento coincide con el filtro.' : 'Aún no hay documentos. Crea el primero con “Nuevo documento”.'}</td></tr>`;
  };
  pintarFilas();
  $('#fe-buscar', caja).addEventListener('input', e => { FE.filtro = e.target.value; pintarFilas(); });
  $('#fe-estado', caja).addEventListener('change', e => { FE.estado = e.target.value; pintarFilas(); });
  $('#fe-arch', caja).addEventListener('change', e => { FE.verArchivados = e.target.checked; pintarFilas(); });
  $('#fe-nuevo', caja).addEventListener('click', () => { FE.editarDoc = null; irPestana('fnuevo'); });
  caja.onclick = e => { const b = e.target.closest('[data-ver]'); if (b) irDocumentoFE(b.dataset.ver); };
}

/* ---------- Documentos: detalle ---------- */
async function feDetalle(caja, id) {
  const det = await FirmasApi.admin('documento', {id}); const d = det.doc;
  const enCurso = ['ENVIADO', 'PARCIAL', 'VENCIDO'].includes(d.estado);
  const acciones = [
    d.estado === 'BORRADOR' && `<button class="btn btn-dorado btn-peq" data-a="enviar" type="button">Enviar a firma</button>`,
    d.estado === 'BORRADOR' && `<button class="btn btn-sec btn-peq" data-a="editar" type="button">Editar borrador</button>`,
    d.estado === 'BORRADOR' && `<button class="btn btn-sec btn-peq" data-a="previa" type="button">Vista previa</button>`,
    d.pdfId && `<button class="btn btn-sec btn-peq" data-a="pdf" type="button">PDF enviado</button>`,
    d.pdfFinalId && `<button class="btn btn-dorado btn-peq" data-a="final" type="button">PDF firmado</button>`,
    d.estado !== 'BORRADOR' && `<button class="btn btn-sec btn-peq" data-a="expediente" type="button">Expediente de evidencias (.zip)</button>`,
    d.estado === 'COMPLETADO' && `<button class="btn btn-sec btn-peq" data-a="copias" type="button">Reenviar copias</button>`,
    (enCurso || d.estado === 'RECHAZADO') && `<button class="btn btn-sec btn-peq" data-a="version" type="button">Corregir (nueva versión)</button>`,
    d.estado !== 'COMPLETADO' && d.estado !== 'ANULADO' && `<button class="btn btn-peligro btn-peq" data-a="anular" type="button">Anular</button>`,
    `<button class="btn btn-sec btn-peq" data-a="archivar" type="button">Archivar</button>`,
    `<button class="btn btn-sec btn-peq" data-a="desarchivar" type="button">Restaurar</button>`,
    (d.estado === 'ANULADO' || d.estado === 'COMPLETADO') && `<button class="btn btn-peligro btn-peq" data-a="eliminar" type="button">Eliminar definitivamente</button>`
  ].filter(Boolean).join('');
  caja.innerHTML = `<button class="btn-texto" id="fe-volver" type="button">← Todos los documentos</button>
    <div class="tarjeta" style="margin:10px 0 16px"><div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:start">
      <div><h2 style="margin:0">${esc(d.titulo)}</h2><p class="mini secundario" style="margin:4px 0 0">${esc(d.id)} · versión ${esc(d.version)} · ${esc(FE_TIPOS[d.tipo] || d.tipo)} · ${d.modo === 'SECUENCIAL' ? 'firma en orden' : 'firma en paralelo'}${d.cliente ? ' · ' + esc(d.cliente) : ''}${Number(d.valor) ? ' · ' + pesosFE(d.valor) : ''}${d.referenciaExterna ? ' · ref. ' + esc(d.referenciaExterna) : ''}</p></div>
      ${chipFE(FE_ESTADOS, d.estado)}</div>
      ${d.hashPdf ? `<p class="mini" style="margin:12px 0 0">Huella SHA-256 del documento enviado <span class="fe-huella">${esc(d.hashPdf)}</span>${d.tsaPdfHora ? ` · sello de tiempo ${esc(fechaHora(d.tsaPdfHora))}` : ' · sello de tiempo pendiente'}</p>` : ''}
      ${d.hashFinal ? `<p class="mini" style="margin:6px 0 0">Huella del PDF firmado <span class="fe-huella">${esc(d.hashFinal)}</span>${d.tsaFinalHora ? ` · sello de tiempo ${esc(fechaHora(d.tsaFinalHora))}` : ' · sello de tiempo pendiente (se reintenta cada día)'}</p>` : ''}
      ${d.fechaVencimiento ? `<p class="mini" style="margin:6px 0 0">Vigencia del contrato hasta el ${esc(d.fechaVencimiento)} · recibirás alertas antes del vencimiento.</p>` : ''}
      <div class="fe-acciones" style="margin-top:14px">${acciones}</div></div>
    ${det.cobro ? `<div class="nota" style="margin-bottom:16px">Cuenta por cobrar <b>${esc(det.cobro.id)}</b> · ${pesosFE(det.cobro.valor)} · ${chipFE(FE_COBRO, det.cobro.estado)} ${det.cobro.vence ? '· vence ' + esc(det.cobro.vence) : ''} <button class="btn-texto" data-a="cobros" type="button">Ver cuentas por cobrar</button></div>` : ''}
    <div class="tarjeta" style="margin-bottom:16px"><h3 style="margin-top:0">Firmantes</h3><div style="display:grid;gap:10px">
      ${det.firmantes.map(f => `<article style="border:1px solid var(--borde);border-radius:var(--radio-sm);padding:12px" data-f="${esc(f.id)}">
        <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between"><div><b>${d.modo === 'SECUENCIAL' ? esc(f.orden) + '. ' : ''}${esc(f.nombre)}</b> ${f.rol ? '· ' + esc(f.rol) : ''}${f.representaA ? ` · en representación de ${esc(f.representaA)}` : ''}
          <br><span class="mini secundario">${esc(f.correo)}${f.celular ? ' · ' + esc(f.celular) : ''}${f.docUltimos ? ` · ${esc(f.docTipo)} ****${esc(f.docUltimos)} (se verifica al firmar)` : ''}</span></div>${chipFE(FE_EST_FIRMANTE, f.estado)}</div>
        <p class="mini secundario" style="margin:6px 0 0">${[f.notificado && 'Enviado ' + fechaHora(f.notificado), f.abierto && 'Abierto ' + fechaHora(f.abierto), f.firmado && 'Firmó ' + fechaHora(f.firmado), f.rechazado && 'Rechazó ' + fechaHora(f.rechazado) + ': ' + f.motivo, Number(f.recordatorios) ? f.recordatorios + ' recordatorio(s)' : ''].filter(Boolean).map(esc).join(' · ')}</p>
        ${enCurso && ['PENDIENTE', 'NOTIFICADO', 'ABIERTO'].includes(f.estado) ? `<div class="fe-acciones" style="margin-top:8px">
          <button class="btn btn-dorado btn-peq" data-e="wa" type="button">Enviar por WhatsApp</button>
          <button class="btn btn-sec btn-peq" data-e="correo" type="button">${f.tieneEnlace ? 'Reenviar correo' : 'Enviar por correo'}</button>
          <button class="btn btn-sec btn-peq" data-e="copiar" type="button">Copiar enlace</button>
          <button class="btn-texto" data-e="nuevo" type="button">Generar enlace nuevo</button></div>` : ''}</article>`).join('')}</div></div>
    <div style="display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(320px,1fr))">
      <div class="tarjeta"><h3 style="margin-top:0">Registro de auditoría</h3><div class="fe-tiempo">${det.auditoria.slice().reverse().map(e => `<div><b>${esc(e.evento.replace(/_/g, ' ').toLowerCase())}</b> · <span class="secundario">${esc(fechaHora(e.fecha))}</span><br>${esc(e.detalle)}${e.ip ? `<br><span class="secundario">IP ${esc(e.ip)}</span>` : ''}</div>`).join('') || 'Sin eventos.'}</div></div>
      <div class="tarjeta"><h3 style="margin-top:0">Versiones</h3>${det.versiones.map(v => `<div class="mini" style="margin-bottom:8px">Versión ${esc(v.version)} · ${esc(fechaHora(v.fecha))} · ${esc(v.motivo)}<br><span class="fe-huella">${esc(v.hashPdf)}</span> <button class="btn-texto" data-v="${esc(v.version)}" type="button">Descargar</button></div>`).join('') || '<p class="mini secundario">Todavía no se ha enviado ninguna versión.</p>'}
        ${det.anteriores.length ? `<p class="mini secundario">${det.anteriores.length} firma(s) de versiones anteriores quedaron anuladas.</p>` : ''}
        ${d.nota ? `<h3>Nota interna</h3><p class="mini">${esc(d.nota)}</p>` : ''}</div></div>`;
  $('#fe-volver', caja).addEventListener('click', () => { FE.detalle = null; pintarAdmin(); });
  caja.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    try {
      if (b.dataset.a === 'enviar') return feConfirmarEnvio(d, det.firmantes);
      if (b.dataset.a === 'editar') { FE.editarDoc = det; FE.detalle = null; return irPestana('fnuevo'); }
      if (b.dataset.a === 'previa') { bloquear(b, '…'); const r = await FirmasApi.admin('vista_previa', {id: d.id, version: d.version, titulo: d.titulo, cuerpo: d.datos._fuente || d.cuerpo, datos: d.datos, firmantes: det.firmantes}); desbloquear(b); return vistaPreviaModal(r.html, d.titulo); }
      if (b.dataset.a === 'pdf' || b.dataset.a === 'final') { bloquear(b, 'Descargando…'); const r = await FirmasApi.admin('pdf', {id: d.id, cual: b.dataset.a === 'final' ? 'final' : 'original'}); descargarBase64FE(r.base64, r.nombre); }
      else if (b.dataset.v) { bloquear(b, '…'); const r = await FirmasApi.admin('pdf', {id: d.id, cual: 'version', version: b.dataset.v}); descargarBase64FE(r.base64, r.nombre); }
      else if (b.dataset.a === 'expediente') { bloquear(b, 'Preparando…'); const r = await FirmasApi.admin('expediente', {id: d.id}); descargarBase64FE(r.base64, r.nombre, 'application/zip'); }
      else if (b.dataset.a === 'copias') { bloquear(b, 'Enviando…'); const r = await FirmasApi.admin('reenviar_copias', {id: d.id}); avisar(`Copias enviadas a ${r.enviados} firmante(s).`, 'ok'); }
      else if (b.dataset.a === 'cobros') return irPestana('fcobros');
      else if (b.dataset.a === 'archivar' || b.dataset.a === 'desarchivar') { bloquear(b, '…'); try { await FirmasApi.admin(b.dataset.a, {id: d.id}); avisar(b.dataset.a === 'archivar' ? 'Documento archivado.' : 'Documento restaurado.', 'ok'); caja.querySelector('#fe-volver')?.click(); } catch (err) { desbloquear(b); avisar(err.message, 'error'); } }
      else if (b.dataset.a === 'eliminar') {
        const {caja: m, cerrar} = abrirModal(`<h2>Eliminar documento</h2>
          <p class="mini">Se borrarán <b>${esc(d.id)}</b>, sus firmantes, pagos, versiones y cobros. Sus PDF, incluido el firmado, pasan a la papelera de Drive. El registro de auditoría se conserva. ${d.estado === 'COMPLETADO' ? '<b>Este documento tiene firmas completas: su firma y certificado dejarán de estar disponibles en el panel.</b> ' : ''}<b>No se puede deshacer desde el panel.</b></p>
          <div class="campo"><label for="fe-conf">Escribe ELIMINAR para confirmar</label><input id="fe-conf" autocomplete="off"></div>
          <div class="campo"><label for="fe-clave-adm">Contraseña de administrador</label><input id="fe-clave-adm" type="password" autocomplete="off"></div>
          <div class="fe-acciones" style="justify-content:flex-end;margin-top:14px"><button class="btn btn-sec btn-peq" data-cerrar type="button">Cancelar</button><button class="btn btn-peligro btn-peq" id="fe-ok-eliminar" type="button">Eliminar</button></div>`);
        $('#fe-ok-eliminar', m).addEventListener('click', async e => {
          if ($('#fe-conf', m).value.trim() !== 'ELIMINAR') { avisar('Escribe ELIMINAR para confirmar.', 'error'); return; }
          const clave = $('#fe-clave-adm', m).value;
          if (!clave) { avisar('Escribe la contraseña de administrador.', 'error'); return; }
          const bb = e.currentTarget; bloquear(bb, '…');
          try { await FirmasApi.admin('eliminar', {id: d.id, claveAdmin: clave}); cerrar(); avisar('Documento eliminado.', 'ok'); caja.querySelector('#fe-volver')?.click(); }
          catch (err) { desbloquear(bb); avisar(err.message, 'error'); }
        });
      }
      else if (b.dataset.a === 'version' || b.dataset.a === 'anular') return feMotivo(d, b.dataset.a);
      else if (b.dataset.e) {
        const fid = b.closest('[data-f]').dataset.f;
        if (b.dataset.e === 'nuevo' && !confirm('Se generará un enlace nuevo y el anterior dejará de funcionar. ¿Continuar?')) return;
        bloquear(b, '…');
        const r = await FirmasApi.admin('enlace', {firmanteId: fid, porCorreo: b.dataset.e === 'correo', nuevo: b.dataset.e === 'nuevo'});
        if (b.dataset.e === 'wa') window.open(waUrlFE(r.celular, r.whatsapp), '_blank', 'noopener');
        else if (b.dataset.e === 'copiar' || b.dataset.e === 'nuevo') { try { await navigator.clipboard.writeText(r.url); avisar('Enlace copiado. Compártelo solo con ' + r.nombre + '.', 'ok'); } catch (err) { prompt('Copia el enlace:', r.url); } }
        else avisar('Correo enviado a ' + r.nombre + '.', 'ok');
        desbloquear(b); return pintarAdmin();
      } else return;
      desbloquear(b);
    } catch (err) { desbloquear(b); avisar(err.message, 'error'); }
  };
}
function feConfirmarEnvio(d, firmantes) {
  const primeros = d.modo === 'SECUENCIAL' ? firmantes.filter(f => Number(f.orden) === Math.min(...firmantes.map(x => Number(x.orden)))) : firmantes;
  const {caja, cerrar} = abrirModal(`<h2>Enviar a firma</h2>
    <p>Se generará el PDF definitivo con el membrete, su huella SHA-256 y su sello de tiempo. Después ya no se podrá editar: los cambios se hacen con una nueva versión.</p>
    <p class="mini">${d.modo === 'SECUENCIAL' ? 'Firma en orden: ahora se envía solo a ' : 'Firma en paralelo: se envía a '}<b>${primeros.map(f => esc(f.nombre)).join(', ')}</b>.</p>
    <label class="fe-check"><input type="checkbox" id="fe-por-correo" checked> Enviar el enlace por correo (además podrás enviarlo por WhatsApp)</label>
    <div class="fe-acciones" style="justify-content:flex-end;margin-top:16px"><button class="btn btn-sec btn-peq" data-cerrar type="button">Cancelar</button><button class="btn btn-dorado btn-peq" id="fe-ok" type="button">Generar y enviar</button></div>`);
  $('#fe-ok', caja).addEventListener('click', async e => {
    const b = e.currentTarget; bloquear(b, 'Generando PDF…');
    try {
      const r = await FirmasApi.admin('documento_enviar', {id: d.id, porCorreo: $('#fe-por-correo', caja).checked});
      cerrar();
      abrirModal(`<h2>Documento enviado</h2><p class="mini">Huella SHA-256: <span class="fe-huella">${esc(r.hash)}</span><br>${r.selloTiempo ? 'Sello de tiempo: ' + esc(fechaHora(r.selloTiempo)) : 'El sello de tiempo se obtendrá en el próximo reintento automático.'}</p>
        <div style="display:grid;gap:10px">${r.enlaces.map(x => `<div class="tarjeta" style="padding:12px"><b>${esc(x.nombre)}</b> ${x.correoEnviado ? '<span class="chip chip-ok">Correo enviado</span>' : ''}
          <div class="fe-acciones" style="margin-top:8px"><a class="btn btn-dorado btn-peq" href="${esc(waUrlFE(x.celular, x.whatsapp))}" target="_blank" rel="noopener">Enviar por WhatsApp</a></div></div>`).join('')}</div>
        <div style="text-align:right;margin-top:14px"><button class="btn btn-sec btn-peq" data-cerrar type="button">Listo</button></div>`, {alCerrar: () => pintarAdmin()});
    } catch (err) { desbloquear(b); avisar(err.message, 'error'); }
  });
}
function feMotivo(d, tipo) {
  const version = tipo === 'version';
  const {caja, cerrar} = abrirModal(`<h2>${version ? 'Corregir con una nueva versión' : 'Anular documento'}</h2>
    <p class="mini">${version ? 'Las firmas y los enlaces de la versión actual quedarán anulados. El documento vuelve a borrador para que lo corrijas y lo envíes de nuevo. Todo queda en el registro de auditoría.' : 'Los enlaces de firma dejarán de funcionar. El documento y su historial se conservan.'}</p>
    <div class="campo"><label for="fe-motivo">Motivo</label><textarea id="fe-motivo" maxlength="300"></textarea></div>
    <div class="fe-acciones" style="justify-content:flex-end;margin-top:14px"><button class="btn btn-sec btn-peq" data-cerrar type="button">Cancelar</button><button class="btn ${version ? 'btn-dorado' : 'btn-peligro'} btn-peq" id="fe-ok" type="button">${version ? 'Crear nueva versión' : 'Anular'}</button></div>`);
  $('#fe-ok', caja).addEventListener('click', async e => {
    const b = e.currentTarget; bloquear(b, '…');
    try { await FirmasApi.admin(version ? 'nueva_version' : 'anular', {id: d.id, motivo: $('#fe-motivo', caja).value}); cerrar(); avisar(version ? 'Nueva versión creada como borrador.' : 'Documento anulado.', 'ok'); pintarAdmin(); }
    catch (err) { desbloquear(b); avisar(err.message, 'error'); }
  });
}

/* ---------- Editor de texto enriquecido (salida saneada en el servidor) ---------- */
function editorFE(contenedor, html, variables) {
  contenedor.innerHTML = `<div class="fe-barra-ed" role="toolbar" aria-label="Formato">
      <button type="button" data-c="bold" title="Negrita"><b>N</b></button><button type="button" data-c="italic" title="Cursiva"><i>C</i></button><button type="button" data-c="underline" title="Subrayado"><u>S</u></button>
      <button type="button" data-b="h2">Título</button><button type="button" data-b="h3">Subtítulo</button><button type="button" data-b="p">Párrafo</button>
      <button type="button" data-c="insertUnorderedList">• Lista</button><button type="button" data-c="insertOrderedList">1. Lista</button>
      <button type="button" data-c="justifyLeft">Izq.</button><button type="button" data-c="justifyCenter">Centro</button><button type="button" data-c="justifyFull">Justificar</button>
      <select data-var aria-label="Insertar variable"><option value="">Insertar variable…</option>${variables.map(([k, t]) => `<option value="${esc(k)}">${esc(t)} · {{${esc(k)}}}</option>`).join('')}</select>
      <button type="button" data-html>Ver HTML</button></div>
    <div class="fe-editor" contenteditable="true" spellcheck="true" aria-label="Texto del documento"></div><textarea class="fe-html" hidden aria-label="HTML del documento"></textarea>`;
  const ed = $('.fe-editor', contenedor), ta = $('.fe-html', contenedor);
  ed.innerHTML = html || '<p></p>';
  let modoHtml = false;
  $('.fe-barra-ed', contenedor).addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
  $('.fe-barra-ed', contenedor).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-html')) { modoHtml = !modoHtml; if (modoHtml) ta.value = ed.innerHTML; else ed.innerHTML = ta.value; ed.hidden = modoHtml; ta.hidden = !modoHtml; b.textContent = modoHtml ? 'Ver formato' : 'Ver HTML'; return; }
    ed.focus();
    if (b.dataset.c) document.execCommand(b.dataset.c, false, null);
    if (b.dataset.b) document.execCommand('formatBlock', false, b.dataset.b);
  });
  $('[data-var]', contenedor).addEventListener('change', e => { const v = e.target.value; if (!v) return; if (modoHtml) ta.setRangeText('{{' + v + '}}'); else { ed.focus(); document.execCommand('insertText', false, '{{' + v + '}}'); } e.target.value = ''; });
  return {html: () => modoHtml ? ta.value : ed.innerHTML, poner: h => { ed.innerHTML = h; ta.value = h; }};
}

/* ---------- Nuevo documento / editar borrador ---------- */
async function feNuevo(caja) {
  const [plantillas, cfg] = await Promise.all([FirmasApi.admin('plantillas'), FirmasApi.admin('config')]);
  FE.plantillas = plantillas;
  const activas = plantillas.filter(p => p.activa !== 'NO');
  const ed = FE.editarDoc; const d = ed ? ed.doc : null;
  const datos = d ? d.datos : {};
  caja.innerHTML = `${ed ? `<button class="btn-texto" id="fe-volver" type="button">← Volver al documento ${esc(d.id)}</button>` : ''}
    <form id="fe-form" class="form-grid" novalidate>
      <div class="tarjeta form-grid"><h3 style="margin:0">${ed ? 'Editar borrador ' + esc(d.id) + ' · versión ' + esc(d.version) : '1. Plantilla y datos'}</h3>
        <div style="display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">
          <div class="campo"><label for="fe-plantilla">Plantilla</label><select id="fe-plantilla"><option value="">Documento en blanco</option>${activas.map(p => `<option value="${esc(p.id)}" ${d && d.plantillaId === p.id ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select></div>
          <div class="campo"><label for="fe-titulo">Título del documento</label><input id="fe-titulo" maxlength="160" value="${esc(d ? d.titulo : '')}"></div>
          <div class="campo"><label for="fe-tipo">Tipo</label><select id="fe-tipo">${Object.entries(FE_TIPOS).map(([k, t]) => `<option value="${k}" ${d && d.tipo === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
        <div id="fe-campos" style="display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))"></div></div>
      <div class="tarjeta form-grid"><h3 style="margin:0">2. Datos para seguimiento</h3>
        <div style="display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
          <div class="campo"><label for="fe-cliente">Cliente o contraparte</label><input id="fe-cliente" maxlength="150" value="${esc(d ? d.cliente : '')}"><span class="ayuda">Se usa en la analítica por cliente.</span></div>
          <div class="campo"><label for="fe-valor">Valor (COP)</label><input id="fe-valor" inputmode="numeric" value="${esc(d && Number(d.valor) ? d.valor : '')}"></div>
          <div class="campo"><label for="fe-vence">Vigencia del contrato hasta</label><input id="fe-vence" type="date" value="${esc(d ? d.fechaVencimiento : '')}"><span class="ayuda">Activa las alertas de vencimiento.</span></div>
          <div class="campo"><label for="fe-pago">Fecha límite de pago</label><input id="fe-pago" type="date" value="${esc(d ? d.fechaPago : '')}"></div>
          <div class="campo"><label for="fe-ref">Referencia relacionada</label><input id="fe-ref" maxlength="40" placeholder="BK-…, CT-…, AR-…, IN-…" value="${esc(d ? d.referenciaExterna : '')}"><span class="ayuda">Vincula con una venta, contratación o inscripción del panel.</span></div>
          <div class="campo"><label for="fe-modo">Orden de firma</label><select id="fe-modo"><option value="PARALELO">Paralelo: todos a la vez</option><option value="SECUENCIAL" ${d && d.modo === 'SECUENCIAL' ? 'selected' : ''}>Secuencial: uno tras otro</option></select></div></div>
        <label class="fe-check"><input type="checkbox" id="fe-cobro" ${d && /^s/i.test(d.generaCobro) ? 'checked' : ''}> Al firmarse, registrar el valor en cuentas por cobrar (las cuentas de cobro lo hacen siempre)</label>
        <div class="campo"><label for="fe-nota">Nota interna (no aparece en el documento)</label><input id="fe-nota" maxlength="1000" value="${esc(d ? d.nota : '')}"></div></div>
      <div class="tarjeta form-grid"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;align-items:center"><h3 style="margin:0">3. Firmantes</h3>
          <div class="fe-acciones"><button class="btn btn-sec btn-peq" id="fe-rep" type="button" title="La representante firmaría con un enlace, como cualquier otro firmante">+ Representante (por enlace)</button><button class="btn btn-sec btn-peq" id="fe-mas" type="button">+ Firmante</button></div></div>
        <label class="fe-check" style="margin:0"><input type="checkbox" id="fe-firmarep" ${cfg.firmaRepresentanteId ? (d ? (d.datos && d.datos._firmaRep === 'SI' ? 'checked' : '') : 'checked') : 'disabled'}> <span>Aplicar automáticamente la firma de la representante legal${cfg.representante ? ' (' + esc(cfg.representante) + ')' : ''} al enviar. ${cfg.firmaRepresentanteId ? 'Los firmantes verán el documento ya firmado por ella.' : '<b>Primero carga su firma en Membrete y ajustes.</b>'}</span></label>
        <p class="mini secundario" style="margin:0">El correo es obligatorio: allí llega el código de verificación. Si escribes el número de documento, se le pedirá al firmar (se guarda solo como huella cifrada y los 4 últimos dígitos). Para un menor de edad, firma su acudiente indicando “en representación de”.</p>
        <div id="fe-firmantes"></div></div>
      <div class="tarjeta form-grid"><h3 style="margin:0">4. Texto del documento</h3><p class="mini secundario" style="margin:0">Las variables entre {{llaves}} se reemplazan con los datos del paso 1 al enviar. Filtros: {{valor|pesos}}, {{valor|letras}}, {{fecha_inicio|fecha}}.</p><div id="fe-editor"></div></div>
      <div class="fe-acciones" style="justify-content:flex-end"><button class="btn btn-sec" id="fe-previa" type="button">Vista previa con membrete</button><button class="btn btn-sec" id="fe-guardar" type="submit">Guardar borrador</button><button class="btn btn-dorado" id="fe-guardar-enviar" type="button">Guardar y enviar a firma</button></div>
    </form>`;
  if (ed) $('#fe-volver', caja).addEventListener('click', () => irDocumentoFE(d.id));
  let campos = [];
  const variables = () => campos.map(c => [c.clave, c.etiqueta]).concat(FE_VARIABLES_AUTO);
  let editor = editorFE($('#fe-editor', caja), d ? (d.datos._fuente || d.cuerpo) : '', variables());
  const pintarCampos = (lista, valores) => {
    campos = lista;
    $('#fe-campos', caja).innerHTML = lista.map(c => `<div class="campo" ${c.tipo === 'area' ? 'style="grid-column:1/-1"' : ''}><label for="fc-${esc(c.clave)}">${esc(c.etiqueta)}${c.requerido ? ' *' : ''}</label>
      ${c.tipo === 'area' ? `<textarea id="fc-${esc(c.clave)}" data-campo="${esc(c.clave)}" maxlength="3000">${esc(valores[c.clave] ?? c.defecto ?? '')}</textarea>`
        : `<input id="fc-${esc(c.clave)}" data-campo="${esc(c.clave)}" type="${c.tipo === 'fecha' ? 'date' : c.tipo === 'correo' ? 'email' : 'text'}" ${c.tipo === 'numero' ? 'inputmode="numeric"' : ''} value="${esc(valores[c.clave] ?? c.defecto ?? '')}">`}</div>`).join('');
  };
  const plantillaSel = () => plantillas.find(p => p.id === $('#fe-plantilla', caja).value);
  pintarCampos(plantillaSel() ? plantillaSel().campos : [], datos);
  $('#fe-plantilla', caja).addEventListener('change', () => {
    const p = plantillaSel();
    if (p && editor.html().replace(/<[^>]+>/g, '').trim().length > 20 && !confirm('Se reemplazará el texto actual por el de la plantilla. ¿Continuar?')) return;
    pintarCampos(p ? p.campos : [], {});
    editor = editorFE($('#fe-editor', caja), p ? p.cuerpo : '', variables());
    if (p) { $('#fe-tipo', caja).value = p.tipo; if (!$('#fe-titulo', caja).value) $('#fe-titulo', caja).value = p.nombre; }
  });
  /* Los datos clave del paso 1 alimentan el seguimiento */
  $('#fe-campos', caja).addEventListener('input', e => {
    const k = e.target.dataset.campo; const v = e.target.value;
    if (k === 'valor') $('#fe-valor', caja).value = v.replace(/[^\d]/g, '');
    if (k === 'fecha_pago') $('#fe-pago', caja).value = v;
    if (k === 'fecha_fin') $('#fe-vence', caja).value = v;
    if (/^(cliente_nombre|deudor_nombre|contratista_nombre|participante_nombre)$/.test(k)) $('#fe-cliente', caja).value = v;
  });
  const lista = $('#fe-firmantes', caja);
  const filaFirmante = (f = {}) => {
    const div = document.createElement('div'); div.className = 'fe-firmante';
    div.innerHTML = `<div class="campo"><label>Orden</label><input data-k="orden" inputmode="numeric" value="${esc(f.orden || lista.children.length + 1)}"></div>
      <div class="campo"><label>Nombre completo</label><input data-k="nombre" maxlength="120" value="${esc(f.nombre || '')}"></div>
      <div class="campo"><label>Correo</label><input data-k="correo" type="email" maxlength="120" value="${esc(f.correo || '')}"></div>
      <div class="campo"><label>Celular (WhatsApp)</label><input data-k="celular" inputmode="tel" maxlength="15" value="${esc(f.celular || '')}"></div>
      <div class="campo"><label>Rol</label><input data-k="rol" maxlength="80" placeholder="Contratista, Cliente…" value="${esc(f.rol || '')}"></div>
      <div class="fe-pago"><div class="campo"><label>Medio de pago (opcional)</label><select data-k="medioPago">${[['CUENTA', 'Cuenta bancaria'], ['BREB', 'Llave Bre-B'], ['NEQUI', 'Nequi']].map(([v, t]) => `<option value="${v}" ${(f.medioPago || 'CUENTA') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="campo"><label>Cuenta, llave Bre-B o Nequi</label><input data-k="numeroPago" maxlength="40" autocomplete="off" placeholder="Solo para pagarle; no sale en el PDF ni en los correos" value="${esc(f.numeroPago || '')}"></div></div>
      <div class="fe-extra"><div class="campo"><label>N.º de documento (opcional)</label><input data-k="documento" maxlength="20" placeholder="${f.docUltimos ? 'Registrado ****' + esc(f.docUltimos) + ' (se conserva)' : 'Se pedirá al firmar'}"></div>
        <div class="campo"><label>Tipo</label><select data-k="docTipo">${['CC', 'CE', 'NIT', 'PA', 'TI', 'PPT'].map(t => `<option ${f.docTipo === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="campo"><label>En representación de (opcional)</label><input data-k="representaA" maxlength="150" placeholder="Empresa, entidad o menor de edad" value="${esc(f.representaA || '')}"></div>
        <button class="btn btn-peligro btn-peq" type="button" data-quitar>Quitar</button></div>`;
    lista.appendChild(div);
  };
  (ed ? ed.firmantes : []).forEach(filaFirmante);
  if (!lista.children.length) filaFirmante();
  $('#fe-mas', caja).addEventListener('click', () => filaFirmante());
  $('#fe-rep', caja).addEventListener('click', () => filaFirmante({nombre: cfg.representante, correo: cfg.correoAdmin, rol: 'Representante legal · ' + cfg.entidad, docTipo: 'CC'}));
  lista.addEventListener('click', e => { if (e.target.closest('[data-quitar]')) { e.target.closest('.fe-firmante').remove(); } });

  const recoger = () => {
    const datosForm = {}; $$('[data-campo]', caja).forEach(i => { datosForm[i.dataset.campo] = i.value.trim(); });
    const faltan = campos.filter(c => c.requerido && !datosForm[c.clave]).map(c => c.etiqueta);
    const firmantes = $$('.fe-firmante', lista).map(div => { const o = {}; $$('[data-k]', div).forEach(i => { o[i.dataset.k] = i.value.trim(); }); return o; })
      .filter(f => f.nombre || f.correo);
    if (ed) firmantes.forEach((f, i) => { const prev = ed.firmantes[i]; if (prev && !f.documento && prev.docUltimos && prev.correo === f.correo) f.mantenerDocumento = true; });
    return {faltan, datos: {id: d ? d.id : undefined, titulo: $('#fe-titulo', caja).value, tipo: $('#fe-tipo', caja).value, plantillaId: $('#fe-plantilla', caja).value, cuerpo: editor.html(), datos: datosForm,
      cliente: $('#fe-cliente', caja).value, valor: $('#fe-valor', caja).value, fechaVencimiento: $('#fe-vence', caja).value, fechaPago: $('#fe-pago', caja).value,
      referenciaExterna: $('#fe-ref', caja).value, generaCobro: $('#fe-cobro', caja).checked, firmaRepresentante: $('#fe-firmarep', caja).checked, modo: $('#fe-modo', caja).value, nota: $('#fe-nota', caja).value, firmantes}};
  };
  $('#fe-previa', caja).addEventListener('click', async e => {
    const b = e.currentTarget; const r = recoger(); bloquear(b, 'Generando…');
    try { const v = await FirmasApi.admin('vista_previa', r.datos); vistaPreviaModal(v.html, r.datos.titulo); } catch (err) { avisar(err.message, 'error'); }
    desbloquear(b);
  });
  const guardar = async (b, enviar) => {
    const r = recoger();
    if (r.faltan.length) { avisar('Faltan datos: ' + r.faltan.join(', ') + '.', 'error'); return; }
    bloquear(b, 'Guardando…');
    try {
      const res = await FirmasApi.admin('documento_guardar', r.datos);
      avisar('Borrador guardado: ' + res.id, 'ok');
      FE.editarDoc = null; FE.detalle = res.id;
      if (enviar) { const det = await FirmasApi.admin('documento', {id: res.id}); irPestana('fdocs'); feConfirmarEnvio(det.doc, det.firmantes); }
      else irPestana('fdocs');
    } catch (err) { desbloquear(b); avisar(err.message, 'error'); }
  };
  $('#fe-form', caja).addEventListener('submit', e => { e.preventDefault(); guardar($('#fe-guardar', caja), false); });
  $('#fe-guardar-enviar', caja).addEventListener('click', e => guardar(e.currentTarget, true));
}

/* ---------- Plantillas ---------- */
async function fePlantillas(caja) {
  const plantillas = await FirmasApi.admin('plantillas'); FE.plantillas = plantillas;
  if (FE.editarPlantilla !== undefined) return feEditarPlantilla(caja, FE.editarPlantilla);
  caja.innerHTML = `<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px"><p class="mini secundario" style="margin:0;max-width:720px">Las plantillas iniciales son modelos de referencia: revísalas con tu asesor jurídico y tu contador antes de usarlas. Cada cambio aumenta la versión de la plantilla; los documentos ya enviados no cambian.</p>
      <button class="btn btn-dorado btn-peq" id="fe-pl-nueva" type="button">+ Nueva plantilla</button></div>
    <div style="display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(280px,1fr))">${plantillas.map(p => `<article class="tarjeta" style="padding:16px">
      <div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(p.nombre)}</b>${p.activa === 'NO' ? '<span class="chip">Inactiva</span>' : ''}</div>
      <p class="mini secundario" style="margin:6px 0">${esc(FE_TIPOS[p.tipo] || p.tipo)} · versión ${esc(p.version)} · ${p.campos.length} campos</p><p class="mini">${esc(p.descripcion)}</p>
      <div class="fe-acciones"><button class="btn btn-sec btn-peq" data-ed="${esc(p.id)}" type="button">Editar</button><button class="btn btn-sec btn-peq" data-dup="${esc(p.id)}" type="button">Duplicar</button>
        <button class="btn-texto" data-act="${esc(p.id)}" type="button">${p.activa === 'NO' ? 'Activar' : 'Desactivar'}</button></div></article>`).join('')}</div>`;
  $('#fe-pl-nueva', caja).addEventListener('click', () => { FE.editarPlantilla = null; pintarAdmin(); });
  caja.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    const p = plantillas.find(x => x.id === (b.dataset.ed || b.dataset.dup || b.dataset.act));
    if (b.dataset.ed) { FE.editarPlantilla = p.id; pintarAdmin(); }
    else if (b.dataset.dup) { bloquear(b, '…'); try { await FirmasApi.admin('plantilla_guardar', {plantilla: Object.assign({}, p, {id: undefined, nombre: p.nombre + ' (copia)'})}); avisar('Plantilla duplicada.', 'ok'); pintarAdmin(); } catch (err) { desbloquear(b); avisar(err.message, 'error'); } }
    else if (b.dataset.act) { bloquear(b, '…'); try { await FirmasApi.admin('plantilla_guardar', {plantilla: Object.assign({}, p, {activa: p.activa === 'NO'})}); pintarAdmin(); } catch (err) { desbloquear(b); avisar(err.message, 'error'); } }
  };
}
function feEditarPlantilla(caja, id) {
  const p = FE.plantillas.find(x => x.id === id) || {nombre: '', tipo: 'CONTRATO', descripcion: '', campos: [], cuerpo: '<p></p>', activa: 'SÍ'};
  caja.innerHTML = `<button class="btn-texto" id="fe-volver" type="button">← Plantillas</button>
    <div class="tarjeta form-grid" style="margin-top:10px"><h3 style="margin:0">${id ? 'Editar plantilla' : 'Nueva plantilla'}</h3>
      <div style="display:grid;gap:12px;grid-template-columns:2fr 1fr"><div class="campo"><label for="pl-nombre">Nombre</label><input id="pl-nombre" maxlength="120" value="${esc(p.nombre)}"></div>
        <div class="campo"><label for="pl-tipo">Tipo</label><select id="pl-tipo">${Object.entries(FE_TIPOS).map(([k, t]) => `<option value="${k}" ${p.tipo === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
      <div class="campo"><label for="pl-desc">Descripción (para quién y cuándo usarla)</label><input id="pl-desc" maxlength="300" value="${esc(p.descripcion)}"></div>
      <h3 style="margin:8px 0 0">Campos que se piden al crear el documento</h3><p class="mini secundario" style="margin:0">Use la clave en el texto así: {{clave}}. Claves especiales: <b>valor</b>, <b>fecha_pago</b> y <b>fecha_fin</b> alimentan el seguimiento y las alertas.</p>
      <div id="pl-campos" style="display:grid;gap:6px"></div><div><button class="btn btn-sec btn-peq" id="pl-mas" type="button">+ Campo</button></div>
      <h3 style="margin:8px 0 0">Texto</h3><div id="pl-editor"></div>
      <div class="fe-acciones" style="justify-content:flex-end"><button class="btn btn-sec" id="pl-previa" type="button">Vista previa</button><button class="btn btn-dorado" id="pl-guardar" type="button">Guardar plantilla</button></div></div>`;
  const cont = $('#pl-campos', caja);
  const filaCampo = (c = {}) => { const d = document.createElement('div'); d.style.cssText = 'display:grid;gap:6px;grid-template-columns:1fr 1.4fr 120px 1.4fr 90px auto;align-items:center';
    d.innerHTML = `<input data-k="clave" placeholder="clave" value="${esc(c.clave || '')}" aria-label="Clave"><input data-k="etiqueta" placeholder="Etiqueta visible" value="${esc(c.etiqueta || '')}" aria-label="Etiqueta">
      <select data-k="tipo" aria-label="Tipo de campo">${[['texto', 'Texto'], ['area', 'Texto largo'], ['numero', 'Número'], ['fecha', 'Fecha'], ['correo', 'Correo']].map(([k, t]) => `<option value="${k}" ${c.tipo === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <input data-k="defecto" placeholder="Valor por defecto" value="${esc(c.defecto || '')}" aria-label="Valor por defecto">
      <label class="mini"><input type="checkbox" data-k="requerido" ${c.requerido ? 'checked' : ''}> Oblig.</label><button class="btn-texto" type="button" data-quitar>Quitar</button>`;
    $$('input:not([type=checkbox]),select', d).forEach(i => { i.style.cssText = 'min-height:40px;border-radius:8px;border:0;padding:6px 10px;font:inherit'; });
    cont.appendChild(d); };
  p.campos.forEach(filaCampo);
  $('#pl-mas', caja).addEventListener('click', () => filaCampo());
  cont.addEventListener('click', e => { if (e.target.closest('[data-quitar]')) e.target.closest('div').remove(); });
  const camposForm = () => $$(':scope > div', cont).map(d => { const o = {}; $$('[data-k]', d).forEach(i => { o[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.value.trim(); }); return o; }).filter(c => c.clave);
  const editor = editorFE($('#pl-editor', caja), p.cuerpo, p.campos.map(c => [c.clave, c.etiqueta]).concat(FE_VARIABLES_AUTO));
  $('#fe-volver', caja).addEventListener('click', () => { FE.editarPlantilla = undefined; pintarAdmin(); });
  $('#pl-previa', caja).addEventListener('click', async e => { const b = e.currentTarget; bloquear(b, '…'); try { const v = await FirmasApi.admin('vista_previa', {titulo: $('#pl-nombre', caja).value, cuerpo: editor.html(), datos: {}}); vistaPreviaModal(v.html); } catch (err) { avisar(err.message, 'error'); } desbloquear(b); });
  $('#pl-guardar', caja).addEventListener('click', async e => {
    const b = e.currentTarget; bloquear(b, 'Guardando…');
    try { await FirmasApi.admin('plantilla_guardar', {plantilla: {id: id || undefined, nombre: $('#pl-nombre', caja).value, tipo: $('#pl-tipo', caja).value, descripcion: $('#pl-desc', caja).value, campos: camposForm(), cuerpo: editor.html(), activa: p.activa !== 'NO'}});
      avisar('Plantilla guardada.', 'ok'); FE.editarPlantilla = undefined; pintarAdmin(); }
    catch (err) { desbloquear(b); avisar(err.message, 'error'); }
  });
}

/* ---------- Cuentas por cobrar (vinculadas a los documentos firmados) ---------- */
async function feCobros(caja) {
  const cobros = await FirmasApi.admin('cobros');
  const suma = est => cobros.filter(c => est.includes(c.estado)).reduce((a, c) => a + Number(c.valor || 0), 0);
  const mes = new Date().toISOString().slice(0, 7);
  caja.innerHTML = `<div class="fe-kpis"><div class="fe-kpi"><b>${pesosFE(suma(['PENDIENTE']))}</b><span>Pendiente por cobrar</span></div>
      <div class="fe-kpi"><b>${pesosFE(suma(['VENCIDO']))}</b><span>Vencido</span></div>
      <div class="fe-kpi"><b>${pesosFE(cobros.filter(c => c.estado === 'PAGADO' && String(c.fechaPago).slice(0, 7) === mes).reduce((a, c) => a + Number(c.valor || 0), 0))}</b><span>Recaudado este mes</span></div></div>
    <p class="mini secundario">Se crean solas cuando una cuenta de cobro (o un documento marcado para cobro) queda firmado por todas las partes. Exporta el CSV para el contador o para la app contable.</p>
    <div style="text-align:right;margin-bottom:10px"><button class="btn btn-sec btn-peq" id="fe-csv" type="button">Exportar CSV</button></div>
    <div class="tabla-marco"><table><thead><tr><th>Cobro</th><th>Cliente y concepto</th><th>Valor</th><th>Vence</th><th>Estado</th><th>Pago</th><th></th></tr></thead><tbody>
    ${cobros.map(c => `<tr data-id="${esc(c.id)}"><td><b>${esc(c.id)}</b><br><button class="btn-texto mini" data-doc="${esc(c.docId)}" type="button">${esc(c.docId)}</button>${c.referenciaExterna ? '<br><span class="mini secundario">' + esc(c.referenciaExterna) + '</span>' : ''}</td>
      <td>${esc(c.cliente)}<br><span class="mini secundario">${esc(String(c.concepto).slice(0, 120))}</span></td><td>${pesosFE(c.valor)}</td>
      <td><input type="date" data-k="vence" value="${esc(c.vence)}" style="min-height:38px;border-radius:8px;border:0;padding:4px 8px"></td>
      <td><select data-k="estado" style="min-height:38px;border-radius:8px;border:0;padding:4px 8px">${Object.entries(FE_COBRO).map(([k, v]) => `<option value="${k}" ${c.estado === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></td>
      <td><input type="date" data-k="fechaPago" value="${esc(c.fechaPago)}" style="min-height:38px;border-radius:8px;border:0;padding:4px 8px"><br><input data-k="medio" placeholder="Medio de pago" value="${esc(c.medio)}" style="min-height:34px;border-radius:8px;border:0;padding:4px 8px;margin-top:4px;width:140px"></td>
      <td><button class="btn btn-dorado btn-peq" data-guardar type="button">Guardar</button></td></tr>`).join('') || '<tr><td colspan="7" class="vacio" style="padding:30px">Todavía no hay cuentas por cobrar.</td></tr>'}</tbody></table></div>`;
  caja.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'fe-csv') {
      const cols = ['id', 'docId', 'cliente', 'concepto', 'valor', 'emitido', 'vence', 'estado', 'referenciaExterna', 'fechaPago', 'medio', 'nota'];
      const csv = '﻿' + [cols.join(';')].concat(cobros.map(c => cols.map(k => '"' + String(c[k] ?? '').replace(/"/g, '""').replace(/^([=+\-@])/, "'$1") + '"').join(';'))).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'})); a.download = 'cuentas-por-cobrar-barakah.csv'; a.click(); return;
    }
    if (b.dataset.doc) return irDocumentoFE(b.dataset.doc);
    if (b.hasAttribute('data-guardar')) {
      const tr = b.closest('tr'); const c = {id: tr.dataset.id}; $$('[data-k]', tr).forEach(i => { c[i.dataset.k] = i.value; });
      if (c.estado === 'PAGADO' && !c.fechaPago) { avisar('Indica la fecha de pago.', 'error'); return; }
      bloquear(b, '…'); try { await FirmasApi.admin('cobro_guardar', {cobro: c}); avisar('Cobro actualizado.', 'ok'); pintarAdmin(); } catch (err) { desbloquear(b); avisar(err.message, 'error'); }
    }
  };
}

/* ---------- Analítica ---------- */
async function feAnalitica(caja) {
  const a = await FirmasApi.admin('analitica'); const t = a.totales;
  const horas = h => h == null ? '—' : h < 1 ? Math.round(h * 60) + ' min' : h < 48 ? h + ' h' : Math.round(h / 24 * 10) / 10 + ' días';
  const barra = (n, max) => `<i style="width:${max ? Math.max(1, Math.round(n / max * 100)) : 0}%"></i>`;
  const tabla = (filas, nombre) => `<div class="tabla-marco"><table><thead><tr><th>${nombre}</th><th>Enviados</th><th>Firmados</th><th>Rechazados</th><th>En curso</th><th>Conversión</th><th>Tiempo típico</th><th>Valor</th></tr></thead><tbody>
    ${filas.map(g => `<tr><td>${esc(FE_TIPOS[g.nombre] || g.nombre)}</td><td>${g.enviados}</td><td>${g.completados}</td><td>${g.rechazados}</td><td>${g.pendientes}</td><td><b>${g.conversion}%</b></td><td>${horas(g.medianaHoras)}</td><td>${pesosFE(g.valor)}</td></tr>`).join('') || '<tr><td colspan="8">Sin datos todavía.</td></tr>'}</tbody></table></div>`;
  const e = a.embudo; const maxMes = Math.max(1, ...a.porMes.map(m => m.enviados));
  caja.innerHTML = `<div class="fe-kpis">
      <div class="fe-kpi"><b>${t.conversion}%</b><span>Conversión (firmados / enviados)</span></div>
      <div class="fe-kpi"><b>${horas(t.medianaHorasDocumento)}</b><span>Tiempo típico hasta firma completa (mediana)</span></div>
      <div class="fe-kpi"><b>${horas(t.medianaHorasAbrir)}</b><span>Tiempo típico hasta abrir el enlace</span></div>
      <div class="fe-kpi"><b>${horas(t.medianaHorasFirmar)}</b><span>De abrir a firmar</span></div>
      <div class="fe-kpi"><b>${t.firmasMovil}%</b><span>Firmas hechas desde el celular</span></div>
      <div class="fe-kpi"><b>${t.enCurso} · ${t.vencidos}</b><span>En curso · plazo vencido</span></div></div>
    <div style="display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));margin-bottom:16px">
      <div class="tarjeta"><h3 style="margin-top:0">Embudo de firmantes</h3><div class="fe-barras">
        <div><span>Enlaces enviados</span>${barra(e.notificados, e.notificados)}<b>${e.notificados}</b></div>
        <div><span>Abrieron el documento</span>${barra(e.abiertos, e.notificados)}<b>${e.abiertos}</b></div>
        <div><span>Firmaron</span>${barra(e.firmados, e.notificados)}<b>${e.firmados}</b></div>
        <div><span>Rechazaron</span>${barra(e.rechazados, e.notificados)}<b>${e.rechazados}</b></div></div></div>
      <div class="tarjeta"><h3 style="margin-top:0">Documentos por mes</h3><div class="fe-barras">${a.porMes.slice(-12).map(m => `<div><span>${esc(m.mes)}</span>${barra(m.enviados, maxMes)}<b>${m.completados}/${m.enviados}</b></div>`).join('') || '<p class="mini secundario">Sin datos todavía.</p>'}</div></div></div>
    <h3>Por cliente</h3>${tabla(a.porCliente, 'Cliente')}<h3 style="margin-top:18px">Por tipo de documento</h3>${tabla(a.porTipo, 'Tipo')}
    <p class="mini secundario" style="margin-top:12px">“Tiempo típico” es la mediana: la mitad de los documentos se firma en menos tiempo. Úsalo para decidir cuándo enviar un recordatorio o llamar al cliente.</p>`;
}

/* ---------- Membrete y ajustes ---------- */
async function feAjustes(caja) {
  const c = await FirmasApi.admin('config');
  const campo = (k, t, extra = '', ayuda = '') => `<div class="campo"><label for="cf-${k}">${t}</label><input id="cf-${k}" data-cf="${k}" value="${esc(c[k] ?? '')}" ${extra}>${ayuda ? `<span class="ayuda">${ayuda}</span>` : ''}</div>`;
  const rej = 'style="display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))"';
  caja.innerHTML = `<div class="tarjeta form-grid"><h3 style="margin:0">Membrete oficial</h3>
      <div ${rej}>${campo('entidad', 'Nombre de uso público')}${campo('razonSocial', 'Razón social registrada', '', 'Úsela en documentos que exijan la razón social legal.')}${campo('nit', 'NIT')}${campo('direccion', 'Dirección')}
        ${campo('telefono', 'Teléfono')}${campo('correo', 'Correo')}${campo('web', 'Sitio web')}${campo('ciudad', 'Ciudad de firma')}${campo('representante', 'Representante legal')}${campo('representanteDocumento', 'Documento del representante')}${campo('redes', 'Redes sociales del pie', '', 'Ej.: @barakah.co')}${campo('telefonoPie', 'Teléfono del pie del membrete', '', 'Administrativo: +57 3003220443')}</div>
      <div ${rej}>${campo('logoUrl', 'Logo (URL https o enlace de Drive)', '', 'PNG o JPG de menos de 70 KB.')}
        <div class="campo"><label for="cf-colorPrimario">Color principal</label><input id="cf-colorPrimario" type="color" data-cf="colorPrimario" value="${esc(c.colorPrimario)}" style="padding:4px;height:48px"></div>
        <div class="campo"><label for="cf-colorAcento">Color de acento</label><input id="cf-colorAcento" type="color" data-cf="colorAcento" value="${esc(c.colorAcento)}" style="padding:4px;height:48px"></div></div>
      <h3 style="margin:10px 0 0">Funcionamiento</h3>
      <div ${rej}>${campo('correoAdmin', 'Correo que recibe avisos y resúmenes', 'type="email"')}${campo('diasEnlace', 'Días de vigencia del enlace', 'inputmode="numeric"')}${campo('diasRecordatorio', 'Recordar cada (días)', 'inputmode="numeric"')}
        ${campo('maxRecordatorios', 'Máximo de recordatorios', 'inputmode="numeric"')}${campo('reservaCorreos', 'Correos diarios reservados para la boletería', 'inputmode="numeric"', 'Gmail gratuito permite unos 100 al día en total.')}
        ${campo('alertasVencimiento', 'Alertas de vencimiento (días antes)', '', 'Ej.: 30,15,7,1')}${campo('notificarFirmas', 'Avisar cada firma parcial (SÍ/NO)')}${campo('exigirCodigo', 'Pedir código al correo para firmar (SÍ/NO)', '', 'SÍ es más seguro: confirma que el firmante controla ese correo.')}${campo('retencionAnios', 'Años de conservación de evidencias')}
        ${campo('tsaUrl', 'Servidor de sello de tiempo (RFC 3161)')}${campo('sitio', 'Dirección de la página de firma')}</div>
      <div class="fe-acciones" style="justify-content:flex-end"><button class="btn btn-sec" id="cf-previa" type="button">Ver membrete</button><button class="btn btn-dorado" id="cf-guardar" type="button">Guardar</button></div></div>
    <div class="tarjeta" style="margin-top:16px" id="cf-firmarep"><h3 style="margin-top:0">Firma de la representante legal</h3>
      <p class="mini secundario" style="margin:0 0 10px">Se carga una sola vez y se coloca sola en los documentos que lo indiquen al enviarlos. Queda registrado en la auditoría y en el certificado de cada documento. Úsala solo con autorización de la representante.</p>
      <div id="cf-rep-actual"></div><div id="cf-rep-creador" style="margin-top:12px"></div>
      <div class="fe-acciones" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-sec btn-peq" id="cf-rep-quitar" type="button" hidden>Quitar firma</button><button class="btn btn-dorado btn-peq" id="cf-rep-guardar" type="button">Guardar firma</button></div></div>
    <div class="tarjeta" style="margin-top:16px"><h3 style="margin-top:0">Comprobaciones de seguridad</h3>
      <div class="fe-acciones"><button class="btn btn-sec btn-peq" id="cf-tsa" type="button">Probar sello de tiempo</button><button class="btn btn-sec btn-peq" id="cf-cadena" type="button">Verificar integridad del registro de auditoría</button>
        <a class="btn btn-sec btn-peq" href="#/verificar-firma" target="_blank" rel="noopener">Página pública de verificación</a></div><p class="mini" id="cf-res" style="margin-bottom:0"></p></div>`;
  const leerCfg = () => { const o = {}; $$('[data-cf]', caja).forEach(i => { o[i.dataset.cf] = i.value.trim(); }); return o; };
  /* Firma de la representante legal */
  const creadorRep = creadorFirmaFE($('#cf-rep-creador', caja), {escribir: false});
  const pintarRep = async () => {
    const r = await FirmasApi.admin('firma_rep');
    $('#cf-rep-actual', caja).innerHTML = r.existe ? `<p class="mini" style="margin:0 0 6px">Firma cargada actualmente:</p><div class="fe-firma-vista"><img src="${esc(r.imagen)}" alt="Firma de la representante legal"></div>` : '<p class="mini secundario" style="margin:0">Todavía no hay una firma cargada.</p>';
    $('#cf-rep-quitar', caja).hidden = !r.existe;
  };
  pintarRep().catch(() => {});
  $('#cf-rep-guardar', caja).addEventListener('click', async e => { const b = e.currentTarget;
    if (!creadorRep.listo()) { avisar(creadorRep.mensaje(), 'error'); return; }
    bloquear(b, 'Guardando…'); try { await FirmasApi.admin('firma_rep_guardar', {imagen: creadorRep.png()}); avisar('Firma de la representante guardada.', 'ok'); FirmasApi.memoria.clear(); await pintarRep(); } catch (err) { avisar(err.message, 'error'); } desbloquear(b); });
  $('#cf-rep-quitar', caja).addEventListener('click', async e => { const b = e.currentTarget; if (!confirm('¿Quitar la firma de la representante? Los documentos nuevos ya no la llevarán.')) return;
    bloquear(b, '…'); try { await FirmasApi.admin('firma_rep_guardar', {imagen: ''}); FirmasApi.memoria.clear(); await pintarRep(); avisar('Firma eliminada.', 'ok'); } catch (err) { avisar(err.message, 'error'); } desbloquear(b); });
  $('#cf-guardar', caja).addEventListener('click', async e => { const b = e.currentTarget; bloquear(b, 'Guardando…'); try { await FirmasApi.admin('config_guardar', {config: leerCfg()}); avisar('Ajustes guardados. Se aplican a los documentos que se envíen desde ahora.', 'ok'); } catch (err) { avisar(err.message, 'error'); } desbloquear(b); });
  $('#cf-previa', caja).addEventListener('click', async e => { const b = e.currentTarget; bloquear(b, '…'); try { await FirmasApi.admin('config_guardar', {config: leerCfg()}); const v = await FirmasApi.admin('vista_previa', {titulo: 'Ejemplo de membrete', cuerpo: '<p>Así se verá el encabezado y el pie de los contratos y cuentas de cobro de {{entidad}}.</p>', datos: {}}); vistaPreviaModal(v.html, 'Membrete'); } catch (err) { avisar(err.message, 'error'); } desbloquear(b); });
  $('#cf-tsa', caja).addEventListener('click', async e => { const b = e.currentTarget; bloquear(b, 'Probando…'); try { const r = await FirmasApi.admin('probar_tsa'); $('#cf-res', caja).textContent = r.ok ? '✓ Sello de tiempo obtenido: ' + fechaHora(r.hora) + ' · ' + r.tsa : '✗ ' + r.error; } catch (err) { avisar(err.message, 'error'); } desbloquear(b); });
  $('#cf-cadena', caja).addEventListener('click', async e => { const b = e.currentTarget; bloquear(b, 'Verificando…'); try { const r = await FirmasApi.admin('auditoria_verificar'); $('#cf-res', caja).textContent = r.ok ? `✓ Registro íntegro: ${r.eventos} eventos encadenados sin alteraciones.` : `✗ ALERTA: el evento n.º ${r.n} fue modificado (${r.motivo}). Revisa quién editó la hoja de firmas.`; } catch (err) { avisar(err.message, 'error'); } desbloquear(b); });
}

/* ==========================================================================
   PÁGINA PÚBLICA DE FIRMA · #/firmar/<código>/<enlace>
   Funciona en celulares sin instalar aplicaciones.
   ========================================================================== */
function avisoPrivacidadFE(r) {
  abrirModal(`<h2>Aviso de privacidad para la firma electrónica</h2><div class="mini" style="line-height:1.6">
    <p><b>Responsable:</b> ${esc(r.entidad)}, NIT ${esc(r.nit)}. Contacto: ${esc(r.correoEntidad)}.</p>
    <p><b>Datos que se tratan:</b> nombre, correo, celular, número de documento (guardado como huella cifrada y sus 4 últimos dígitos), la imagen o el nombre de tu firma, la fecha y hora de cada paso, la dirección IP, el navegador y la zona horaria del dispositivo.</p>
    <p><b>Finalidad:</b> verificar tu identidad, registrar tu firma, conservar la evidencia de autenticidad e integridad del documento y enviarte copia y recordatorios.</p>
    <p><b>Encargados:</b> Google (almacenamiento y correo de la Corporación), un servicio de sello de tiempo que recibe solo la huella del documento (no su contenido) y api.ipify.org, que informa la IP pública de tu conexión.</p>
    <p><b>Conservación:</b> durante la vigencia del documento y el plazo legal de conservación de soportes.</p>
    <p><b>Tus derechos</b> (Ley 1581 de 2012): conocer, actualizar, rectificar y suprimir tus datos cuando proceda, revocar la autorización y presentar quejas ante la Superintendencia de Industria y Comercio. Escríbenos a ${esc(r.correoEntidad)}.</p>
    <p class="secundario">Versión ${esc(r.politica)}.</p></div><div style="text-align:right"><button class="btn btn-sec btn-peq" data-cerrar type="button">Cerrar</button></div>`, {ancho: true});
}
function padFirmaFE(canvas) {
  const ctx = canvas.getContext('2d'); let dibujando = false, puntos = 0, ult = null, tinta = '#1b1b6b';
  const ajustar = () => { const r = canvas.getBoundingClientRect(); const dpr = Math.min(2, window.devicePixelRatio || 1); canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = tinta; puntos = 0; };
  const pos = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', e => { e.preventDefault(); dibujando = true; ult = pos(e); canvas.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.arc(ult[0], ult[1], 1.2, 0, 7); ctx.fillStyle = '#1b1b6b'; ctx.fill(); });
  canvas.addEventListener('pointermove', e => { if (!dibujando) return; const p = pos(e); ctx.beginPath(); ctx.moveTo(ult[0], ult[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); ult = p; puntos++; });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => canvas.addEventListener(t, () => { dibujando = false; }));
  ajustar();
  let ancho = window.innerWidth;
  window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - ancho) > 40 && document.body.contains(canvas)) { ancho = window.innerWidth; ajustar(); avisar('La pantalla cambió de tamaño: dibuja tu firma de nuevo.', 'info'); } });
  return {reajustar: ajustar, tocado: () => puntos > 0, color: c => { tinta = c; ctx.strokeStyle = c; }, vacio: () => puntos < 12, limpiar: () => { ctx.clearRect(0, 0, canvas.width, canvas.height); puntos = 0; }, png: () => canvas.toDataURL('image/png')};
}

/* Creador de firma (como iLovePDF): escribir el nombre en varios estilos, dibujar o subir una imagen, con color. Devuelve {listo(), png()}. */
const FE_FUENTES = [['Great Vibes', 44], ['Dancing Script', 40], ['Allura', 46], ['Caveat', 42], ['Homemade Apple', 30]];
function creadorFirmaFE(cont, {nombre = '', escribir = true} = {}) {
  const COLORES = [['#111111', 'Negro'], ['#c62828', 'Rojo'], ['#1b4fd8', 'Azul'], ['#0b7a35', 'Verde']];
  let modo = escribir ? 'escribir' : 'dibujar', color = escribir ? '#111111' : '#1b1b6b', imgSubida = null, fuente = 0;
  FE_FUENTES.forEach(([f]) => { try { document.fonts.load('40px "' + f + '"', 'Abc'); } catch (e) {} });
  const tabs = [escribir ? ['escribir', 'Escribir'] : null, ['dibujar', 'Dibujar'], ['subir', 'Subir imagen']].filter(Boolean);
  cont.innerHTML = `<div class="fe-seg" role="group" aria-label="Forma de crear la firma">${tabs.map(([m, t]) => `<button type="button" data-m="${m}" aria-pressed="${m === modo}">${t}</button>`).join('')}</div>
    ${escribir ? `<div data-p="escribir"><div class="campo"><label>Nombre completo</label><input data-nombre maxlength="60" value="${esc(nombre)}" autocomplete="name"></div>
      <div class="fe-fuentes" data-fuentes role="radiogroup" aria-label="Estilo de la firma">${FE_FUENTES.map(([f, tam], i) => `<label><input type="radio" name="fe-fuente" value="${i}" ${i === 0 ? 'checked' : ''}><span data-fx="${i}" style="font-family:'${f}',cursive;font-size:${tam * 0.78}px;color:${color}">${esc(nombre)}</span></label>`).join('')}</div></div>` : ''}
    <div data-p="dibujar" ${escribir ? 'hidden' : ''}><canvas class="fe-pad" aria-label="Recuadro para dibujar la firma con el dedo o el mouse"></canvas>
      <div style="display:flex;justify-content:space-between;margin-top:6px"><span class="mini secundario">Firma con el dedo o con el mouse.</span><button class="btn-texto" type="button" data-limpiar>Borrar</button></div></div>
    <div data-p="subir" hidden><div class="fe-subir"><p class="mini" style="margin:0 0 10px">Sube una foto o imagen de tu firma (PNG o JPG). Mejor si está sobre papel blanco.</p><input type="file" data-archivo accept="image/png,image/jpeg,image/webp"></div>
      <div class="fe-firma-vista" data-vista hidden style="margin-top:10px"><img alt="Vista de la firma subida"></div></div>
    <div class="fe-colores" role="group" aria-label="Color de la firma"><span class="mini secundario">Color:</span>${COLORES.map(([c, t]) => `<button type="button" data-c="${c}" aria-label="${t}" title="${t}" style="background:${c}" aria-pressed="${c === color}"></button>`).join('')}</div>`;
  const pad = padFirmaFE($('canvas', cont));
  const panel = n => $('[data-p="' + n + '"]', cont);
  const pintarMuestras = () => { const t = inpNombre ? inpNombre.value : ''; $$('[data-fx]', cont).forEach(e => { e.textContent = t; e.style.color = color; }); };
  $$('[data-m]', cont).forEach(b => b.addEventListener('click', () => {
    modo = b.dataset.m; $$('[data-m]', cont).forEach(x => x.setAttribute('aria-pressed', x === b));
    ['escribir', 'dibujar', 'subir'].forEach(n => { const e = panel(n); if (e) e.hidden = n !== modo; });
    if (modo === 'dibujar') { const cv = $('canvas', cont); if (!pad.tocado()) pad.reajustar(); }
  }));
  $$('[data-c]', cont).forEach(b => b.addEventListener('click', () => {
    color = b.dataset.c; $$('[data-c]', cont).forEach(x => x.setAttribute('aria-pressed', x === b)); pad.color(color); pintarMuestras();
  }));
  pad.color(color);
  $('[data-limpiar]', cont).addEventListener('click', () => pad.limpiar());
  const inpNombre = $('[data-nombre]', cont);
  if (inpNombre) inpNombre.addEventListener('input', pintarMuestras);
  $$('[name="fe-fuente"]', cont).forEach(r => r.addEventListener('change', () => { fuente = Number(r.value); }));
  /* Imagen subida: se reduce, se pasa a PNG y el fondo claro se vuelve transparente. */
  $('[data-archivo]', cont).addEventListener('change', e => {
    const arch = e.target.files && e.target.files[0]; if (!arch) return;
    if (arch.size > 8 * 1024 * 1024) { avisar('La imagen es demasiado grande (máximo 8 MB).', 'error'); return; }
    const lector = new FileReader();
    lector.onload = () => { const im = new Image(); im.onload = () => {
      const esc2 = Math.min(1, 560 / im.width, 200 / im.height), w = Math.max(1, Math.round(im.width * esc2)), h = Math.max(1, Math.round(im.height * esc2));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c2 = cv.getContext('2d'); c2.drawImage(im, 0, 0, w, h);
      const dat = c2.getImageData(0, 0, w, h), px = dat.data;
      for (let i = 0; i < px.length; i += 4) { const claro = Math.min(px[i], px[i + 1], px[i + 2]); if (claro > 225) px[i + 3] = 0; else if (claro > 170) px[i + 3] = Math.round(px[i + 3] * (225 - claro) / 55); }
      c2.putImageData(dat, 0, 0); imgSubida = cv.toDataURL('image/png');
      const v = $('[data-vista]', cont); v.hidden = false; $('img', v).src = imgSubida;
    }; im.onerror = () => avisar('No se pudo leer esa imagen. Prueba con otra.', 'error'); im.src = lector.result; };
    lector.readAsDataURL(arch);
  });
  const escrita = () => {
    const t = (inpNombre ? inpNombre.value : '').trim(); if (t.length < 2) return '';
    const [fam, tam] = FE_FUENTES[fuente];
    const cv = document.createElement('canvas'); cv.width = 600; cv.height = 180; const c2 = cv.getContext('2d');
    let px = tam * 2; do { c2.font = px + 'px "' + fam + '",cursive'; px -= 4; } while (c2.measureText(t).width > 560 && px > 20);
    c2.fillStyle = color; c2.textBaseline = 'middle'; c2.fillText(t, 20, 92); return cv.toDataURL('image/png');
  };
  return {
    listo: () => modo === 'dibujar' ? !pad.vacio() : modo === 'escribir' ? !!escrita() : !!imgSubida,
    png: () => modo === 'dibujar' ? pad.png() : modo === 'escribir' ? escrita() : imgSubida,
    modo: () => modo,
    mensaje: () => modo === 'dibujar' ? 'Dibuja tu firma en el recuadro.' : modo === 'escribir' ? 'Escribe tu nombre completo para crear la firma.' : 'Sube una imagen de tu firma.'
  };
}
/* Ventana "Establece los detalles de tu firma". Llama alAplicar(png). */
function modalCrearFirmaFE(nombre, alAplicar) {
  const {caja, cerrar} = abrirModal(`<h2>Establece los detalles de tu firma</h2><div id="fe-creador"></div>
    <div class="fe-acciones" style="justify-content:flex-end;margin-top:14px"><button class="btn btn-sec btn-peq" data-cerrar type="button">Cancelar</button><button class="btn btn-dorado" id="fe-aplicar" type="button">Aplicar</button></div>`, {ancho: true});
  const cr = creadorFirmaFE($('#fe-creador', caja), {nombre});
  $('#fe-aplicar', caja).addEventListener('click', () => {
    if (!cr.listo()) { avisar(cr.mensaje(), 'error'); return; }
    const png = cr.png(); if (!png || png.length < 600) { avisar('No se pudo crear la firma. Intenta de nuevo.', 'error'); return; }
    cerrar(); alAplicar(png);
  });
}

async function vistaFirmar(main, id, token) {
  document.title = 'Firma electrónica · ' + CONFIG.NOMBRE_CORTO;
    if (!FIRMAS_CONFIG.API_URL) { main.innerHTML = `<div class="contenedor vacio"><h1>Firma electrónica</h1><p>El servicio de firma aún no está disponible.</p></div>`; return; }
  const r = await FirmasApi.llamar('firma_abrir', {id, token}, true);
  const d = r.doc, f = r.firmante;
  const firmados = r.firmantes.filter(x => x.estado === 'FIRMADO').length;
  const cabecera = `<div class="fe-cab"><p class="mini secundario" style="margin:0">${esc(r.entidad)} · NIT ${esc(r.nit)}</p>
      <h1 style="font-size:clamp(1.3rem,4.2vw,1.8rem);margin:4px 0">${esc(d.titulo)}</h1>
      <p class="mini" style="margin:0">Documento ${esc(d.id)} · versión ${esc(d.version)} · ${firmados} de ${r.firmantes.length} firmas · para <b>${esc(f.nombre)}</b>${f.rol ? ' · ' + esc(f.rol) : ''}${f.representaA ? ' · en representación de ' + esc(f.representaA) : ''}</p>
      <details style="margin-top:6px"><summary class="mini" style="cursor:pointer">Huella digital del documento (SHA-256)</summary><p class="fe-huella" style="margin:6px 0 0">${esc(d.hash)}</p></details></div>`;
  const descargar = `<button class="btn btn-sec btn-peq" id="fe-descargar" type="button">Descargar PDF</button>`;
  const base = (contenido, ancho) => {
    main.innerHTML = `<div class="contenedor" style="max-width:${ancho || 900}px">${cabecera}${contenido}</div>`;
    escalarMarcosFE(main);
    const bd = $('#fe-descargar', main);
    if (bd) bd.addEventListener('click', async () => { bloquear(bd, 'Descargando…'); try { const p = await FirmasApi.llamar('firma_pdf', {id, token}, true); descargarBase64FE(p.base64, p.nombre); } catch (err) { avisar(err.message, 'error'); } desbloquear(bd); });
  };
  if (r.bloqueo && f.estado !== 'FIRMADO') return base(`<div class="nota">${esc(r.bloqueo)}</div>`);
  if (f.estado === 'FIRMADO') return base(`<div class="tarjeta" style="text-align:center"><div class="fe-ok">✓</div><h2>Ya firmaste este documento</h2><p class="mini">Firma registrada el ${esc(fechaHora(f.firmado))}.${d.estado === 'COMPLETADO' ? ' Todas las partes firmaron: el PDF incluye el certificado de finalización.' : ' Te enviaremos la copia final por correo cuando firmen todas las partes.'}</p>${descargar}</div>
    <div style="margin-top:16px">${iframeDoc(d.html)}</div>`);
  if (!r.turno) return base(`<div class="nota">Este documento se firma en orden y aún no es tu turno. Te avisaremos por correo cuando puedas firmar.</div><div style="margin-top:16px">${iframeDoc(d.html)}</div>`);

  const exigeCodigo = r.exigirCodigo !== false;
  const yaFirmo = r.firmantes.some(x => x.estado === 'FIRMADO' && !x.yo);
  /* PASO 1 · leer el documento (sin membrete) */
  const paso1 = () => {
    base(`<div class="fe-intro"><b>Hola, ${esc(f.nombre)}.</b> Lee el documento${yaFirmo ? ' (ya tiene la firma de ' + esc(r.entidad) + ')' : ''}. Cuando termines, pulsa <b>Siguiente</b> para firmar.</div>
      ${iframeDoc(d.html, '74vh')}
      <div class="fe-barra-firma"><div class="fe-acciones">${descargar}<button class="btn-texto" id="fe-rechazar" type="button">Rechazar</button></div>
        <button class="btn btn-dorado btn-grande" id="fe-siguiente" type="button">Siguiente →</button></div>`);
    $('#fe-siguiente', main).addEventListener('click', paso2);
    $('#fe-rechazar', main).addEventListener('click', rechazar);
    window.scrollTo(0, 0);
  };
  const rechazar = () => {
    const {caja, cerrar} = abrirModal(`<h2>Rechazar el documento</h2><p class="mini">Barakah recibirá tu motivo y podrá enviarte una versión corregida.</p>
      <div class="campo"><label for="fe-motivo">Motivo</label><textarea id="fe-motivo" maxlength="500"></textarea></div>
      <div class="fe-acciones" style="justify-content:flex-end;margin-top:14px"><button class="btn btn-sec btn-peq" data-cerrar type="button">Volver</button><button class="btn btn-peligro btn-peq" id="fe-ok" type="button">Rechazar</button></div>`);
    $('#fe-ok', caja).addEventListener('click', async e => { const b = e.currentTarget; bloquear(b, '…');
      try { await FirmasApi.llamar('firma_rechazar', {id, token, motivo: $('#fe-motivo', caja).value}, true); cerrar(); main.innerHTML = `<div class="contenedor vacio"><h1>Documento rechazado</h1><p>Informamos a ${esc(r.entidad)} tu motivo. Gracias.</p></div>`; }
      catch (err) { desbloquear(b); avisar(err.message, 'error'); } });
  };
  /* PASO 2 · escoger el tipo de firma y firmar */
  const paso2 = () => {
    main.innerHTML = `<div class="contenedor" style="max-width:720px"><div class="fe-cab"><p class="mini secundario" style="margin:0">${esc(r.entidad)} · NIT ${esc(r.nit)}</p>
      <h1 style="font-size:clamp(1.4rem,4.5vw,2rem);margin:4px 0">Firma tu documento</h1>
      <p class="mini" style="margin:0">${esc(d.titulo)} · ${esc(d.id)} · para <b>${esc(f.nombre)}</b></p></div>
      <div class="tarjeta" style="margin-top:14px"><h3 style="margin:0 0 10px">Escoge cómo quieres firmar</h3><div id="fe-creador"></div></div>
      ${f.pagoNumero ? `<div class="tarjeta" style="margin-top:14px"><h3 style="margin:0 0 6px">Cuenta para tu pago</h3>
        <p class="mini" style="margin:0 0 8px">${esc(f.pagoMedio === 'BREB' ? 'Llave Bre-B' : f.pagoMedio === 'NEQUI' ? 'Nequi' : 'Cuenta bancaria')}: <b>${esc(f.pagoNumero)}</b></p>
        <label class="fe-check"><input type="checkbox" name="c4"> <span>Confirmo que esta cuenta es mía y que Barakah la usará solo para pagarme este servicio.</span></label></div>` : ''}
      <div class="tarjeta" style="margin-top:14px"><h3 style="margin:0 0 6px">Confirma</h3>
      <label class="fe-check"><input type="checkbox" name="c1"> <span>Acepto firmar electrónicamente este documento. Reconozco que mi firma electrónica tiene la misma validez que mi firma manuscrita (Ley 527 de 1999 y Decreto 2364 de 2012).</span></label>
      <label class="fe-check"><input type="checkbox" name="c2"> <span>Autorizo el tratamiento de mis datos para esta firma según el <button type="button" class="btn-texto" id="fe-aviso" style="padding:0">aviso de privacidad</button>.</span></label>
      <label class="fe-check"><input type="checkbox" name="c3"> <span>Leí el documento ${esc(d.id)} versión ${esc(d.version)} (huella ${esc(String(d.hash).slice(0, 12))}…) y estoy de acuerdo con su contenido.</span></label>
      ${f.requiereDocumento ? `<div class="campo" style="max-width:320px;margin-top:10px"><label for="fe-doc">Tu número de documento${f.docTipo ? ' (' + esc(f.docTipo) + ')' : ''}</label><input id="fe-doc" inputmode="numeric" autocomplete="off" maxlength="20"></div>` : ''}
      ${exigeCodigo ? `<div class="fe-paso"><h3>Código de verificación</h3><p class="mini" style="margin:0 0 8px">Te enviaremos un código de 6 dígitos a <b>${esc(f.correo)}</b>.</p>
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:end"><button class="btn btn-sec" type="button" id="fe-codigo">Enviarme el código</button>
          <div class="campo" style="width:200px"><label for="fe-otp">Código</label><input id="fe-otp" class="fe-otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" disabled></div></div></div>` : ''}</div>
      <div class="fe-barra-firma"><button class="btn-texto" id="fe-volver" type="button">← Volver al documento</button>
        <button class="btn btn-dorado btn-grande" id="fe-enviar" type="button" ${exigeCodigo ? 'disabled' : ''}>Firmar</button></div></div>`;
    window.scrollTo(0, 0);
    const cr = creadorFirmaFE($('#fe-creador', main), {nombre: f.nombre});
    const enviar = $('#fe-enviar', main), otp = $('#fe-otp', main), q = n => main.querySelector('[name=' + n + ']');
    const puede = () => { enviar.disabled = exigeCodigo && (!otp || otp.value.length !== 6); };
    $('#fe-volver', main).addEventListener('click', paso1);
    $('#fe-aviso', main).addEventListener('click', () => avisoPrivacidadFE(r));
    if (otp) otp.addEventListener('input', () => { otp.value = otp.value.replace(/\D/g, '').slice(0, 6); puede(); });
    if (exigeCodigo) $('#fe-codigo', main).addEventListener('click', async e => {
      const b = e.currentTarget; bloquear(b, 'Enviando…');
      try { await FirmasApi.llamar('firma_codigo', {id, token}, true); avisar('Código enviado a ' + f.correo + '. Revisa también la carpeta de spam.', 'ok', 8000); otp.disabled = false; otp.focus();
        let s = 60; b.disabled = true; const t = setInterval(() => { s--; b.textContent = s > 0 ? `Reenviar en ${s} s` : 'Reenviar código'; if (s <= 0) { clearInterval(t); b.disabled = false; } }, 1000); b.textContent = 'Reenviar en 60 s'; }
      catch (err) { desbloquear(b); avisar(err.message, 'error'); }
    });
    enviar.addEventListener('click', async () => {
      if (!cr.listo()) { avisar(cr.mensaje(), 'error'); return; }
      const firmaPng = cr.png(); if (!firmaPng || firmaPng.length < 600) { avisar('No se pudo crear la firma. Intenta de nuevo.', 'error'); return; }
      if (!q('c1').checked || !q('c2').checked || !q('c3').checked) { avisar('Marca las tres declaraciones para firmar.', 'error'); return; }
      if (f.pagoNumero && !q('c4').checked) { avisar('Confirma que la cuenta de pago es tuya.', 'error'); return; }
      if (f.requiereDocumento && !$('#fe-doc', main).value.trim()) { avisar('Escribe tu número de documento.', 'error'); return; }
      bloquear(enviar, 'Registrando tu firma…');
      try {
        const res = await FirmasApi.llamar('firma_firmar', {id, token, codigo: exigeCodigo ? otp.value : '', hashVisto: d.hash, documento: f.requiereDocumento ? $('#fe-doc', main).value : '',
          consentimiento: {firmaElectronica: true, datos: true, contenido: true}, tipoFirma: 'TRAZO', firma: firmaPng, nombreEscrito: '', cuentaConfirmada: !!f.pagoNumero && q('c4').checked}, true);
        avisar('Documento firmado con éxito, infinita gratitud por tus servicios', 'ok', 12000);
        pantallaFirmadoFE(main, {id, token, r, d, f, res});
      } catch (err) { desbloquear(enviar); puede(); avisar(err.message, 'error', 8000); }
    });
  };
  paso1();
}
/* Pantalla final: "Has firmado correctamente", descargas y resumen. */
async function pantallaFirmadoFE(main, {id, token, r, d, f, res}) {
  const completo = !!res.completo;
  /* Se vuelve a pedir el documento: ya firmado se muestra con membrete y con la firma puesta. */
  let html = d.html; try { const n = await FirmasApi.llamar('firma_abrir', {id, token}, true); html = n.doc.html; } catch (e) {}
  main.innerHTML = `<div class="contenedor" style="max-width:900px;text-align:center"><h1 style="font-size:clamp(1.7rem,6vw,2.4rem);margin:28px 0 8px">Has firmado correctamente</h1>
    <p style="font-size:1.1rem;margin:0 0 16px">Documento firmado con éxito, infinita gratitud por tus servicios.</p>
    <button class="btn btn-dorado btn-grande" id="fe-dl" type="button">${completo ? 'Descargar documento firmado' : 'Descargar copia del documento'}</button>
        <p style="margin:10px 0 22px">${completo ? 'Te enviamos por correo una copia del documento firmado con membrete. Barakah también recibió su copia.' : 'Recibirás un correo electrónico con el documento firmado cuando firmen todas las partes.'}</p>
    <div class="tarjeta fe-resumen"><div class="fe-mini">${iframeDoc(html, '360px')}</div>
      <div style="text-align:left"><p style="margin:0 0 4px"><b>Tus datos:</b></p><p style="margin:0">${esc(f.nombre)}<br>${esc(f.correo)}<br><b>ID:</b> ${esc(f.id || '')}<br><b>Documento:</b> ${esc(d.titulo)} (${esc(d.id)})<br><b>Fecha:</b> ${esc(fechaHora(res.firmado))}<br><b>Estado:</b> Firmado</p></div></div></div>`;
  escalarMarcosFE(main); window.scrollTo(0, 0);
  const bajar = (sel, accion) => { const b = $(sel, main); b.addEventListener('click', async () => { bloquear(b, 'Descargando…'); try { const p = await FirmasApi.llamar(accion, {id, token}, true); descargarBase64FE(p.base64, p.nombre); } catch (err) { avisar(err.message, 'error'); } desbloquear(b); }); };
  bajar('#fe-dl', 'firma_pdf');
}

/* ==========================================================================
   VERIFICACIÓN PÚBLICA · #/verificar-firma (el archivo nunca sale del navegador)
   ========================================================================== */
async function vistaVerificarFirma(main) {
  document.title = 'Verificar documento firmado · ' + CONFIG.NOMBRE_CORTO;
  main.innerHTML = `<div class="contenedor" style="max-width:720px"><h1 style="font-size:clamp(1.6rem,5vw,2.2rem);margin-top:24px">Verificar un documento firmado</h1>
    <p>Carga el PDF que recibiste. Tu navegador calcula su huella digital (SHA-256) y la compara con el registro de ${esc(CONFIG.ENTIDAD)}. <b>El archivo no se sube a ningún servidor.</b></p>
    <div class="tarjeta"><div class="campo"><label for="fe-archivo">Documento PDF</label><input id="fe-archivo" type="file" accept="application/pdf,.pdf"></div><div id="fe-resultado" style="margin-top:14px"></div></div></div>`;
  $('#fe-archivo', main).addEventListener('change', async e => {
    const archivo = e.target.files[0]; const out = $('#fe-resultado', main); if (!archivo) return;
    out.innerHTML = cargando('Calculando la huella…');
    try {
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await archivo.arrayBuffer()))).map(b => b.toString(16).padStart(2, '0')).join('');
      const r = await FirmasApi.llamar('firma_verificar', {hash});
      out.innerHTML = r.encontrado ? `<div class="nota" style="border-left-color:var(--exito)"><b style="color:var(--exito)">✓ Documento auténtico e íntegro.</b> Coincide exactamente con el registrado por ${esc(r.entidad)}.</div>
        <p class="mini" style="margin-top:12px">${esc(r.id)} · ${esc(r.titulo)} · versión ${esc(r.version)}<br>${esc(r.tipoArchivo)} · estado: ${esc((FE_ESTADOS[r.estado] || [r.estado])[0])}${r.completado ? '<br>Completado el ' + esc(fechaHora(r.completado)) : ''}${r.selloTiempo ? '<br>Sello de tiempo independiente: ' + esc(fechaHora(r.selloTiempo)) : ''}</p>
        <p class="mini">Firmantes: ${r.firmantes.map(x => esc(x.nombre) + (x.firmado ? ' (firmó ' + esc(fechaHora(x.firmado)) + ')' : ' (' + esc(((FE_EST_FIRMANTE[x.estado] || [x.estado])[0]).toLowerCase()) + ')')).join(', ')}</p>
        <p class="fe-huella">${esc(hash)}</p>`
        : `<div class="nota" style="border-left-color:var(--error)"><b style="color:var(--error)">✗ No encontramos este archivo en el registro.</b> Puede haber sido modificado, ser una copia impresa y escaneada o no provenir de ${esc(CONFIG.ENTIDAD)}. Escríbenos a ${esc(CONFIG.CORREO)} para confirmarlo.</div><p class="fe-huella" style="margin-top:10px">${esc(hash)}</p>`;
    } catch (err) { out.innerHTML = `<div class="nota">${esc(err.message)}</div>`; }
  });
}

/* Al cambiar de pestaña dentro de la sección se vuelve a la vista principal de cada pestaña */
document.addEventListener('click', e => { if (e.target.closest('[data-tab],[data-seccion]')) { FE.detalle = null; FE.editarDoc = null; FE.editarPlantilla = undefined; } }, true);

/* Rutas públicas del módulo (se agregan a las del sitio) */
RUTAS.push([/^#\/firmar\/(FR-[A-Z0-9]{5})\/([0-9a-f]{40})$/, vistaFirmar], [/^#\/verificar-firma$/, vistaVerificarFirma]);
