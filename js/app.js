/* Mi plata — arranque: navegación, encabezado y lo que se repinta con cada cambio.
   Cómo está repartido el código:
     util.js, dom.js, iconos.js, categorias.js   ayudas
     billetes.js, semaforos.js                   los dibujos
     modelo.js        las cuentas (solo leen)
     movimientos.js   los cambios a los datos
     estado.js        guardar, cargar y deshacer
     nube.js          copia automática con la cuenta de Google
     hojas/           los formularios que suben desde abajo
     vistas/          las pantallas */
import { abrirHoja, aviso, cerrarHoja, hojaAbierta, prepararAviso, prepararHoja } from './avisos.js';
import { $, $$, html, poner } from './dom.js';
import { alCambiar, cargar, estado, pref, reemplazar, sePuedeGuardar } from './estado.js';
import { icono } from './iconos.js';
import { prepararInstalacion } from './instalar.js';
import { mesDe, totales } from './modelo.js';
import { fajo, formaBilletera, pintarPila } from './billetes.js';
import { fechaCorta, hoyISO, ocultarPlata, plata, plataConSigno, plataOculta } from './util.js';
import * as nube from './nube.js';
import { hojaAnotar, hojaGasto, hojaMeLlego } from './hojas/anotar.js';
import { hojaNovedades, novedadesVistas } from './novedades.js';
import { vistaInicio } from './vistas/inicio.js';
import { vistaBolsillos, vistaPagos } from './vistas/pagos.js';
import { vistaEntradas } from './vistas/entradas.js';
import { vistaGastos } from './vistas/gastos.js';
import { vistaProximo } from './vistas/proximo.js';
import { vistaDeudas } from './vistas/deudas.js';
import { vistaMetas } from './vistas/metas.js';
import { vistaCuadrar } from './vistas/cuadrar.js';
import { hojaConflicto, vistaBienvenida, vistaDatos } from './vistas/datos.js';
import { vistaAyuda, vistaFechas, vistaFijos, vistaHistorial, vistaInstalar, vistaMas } from './vistas/mas.js';

/* ---------- Vistas ---------- */
// Cada vista: qué pinta y a qué pestaña pertenece.
const VISTAS = {
  inicio: [vistaInicio, 'inicio'], pagos: [vistaPagos, 'pagos'], bolsillos: [vistaBolsillos, 'pagos'], entradas: [vistaEntradas, 'entradas'], gastos: [vistaGastos, 'gastos'],
  mas: [vistaMas, 'mas'], proximo: [vistaProximo, 'mas'], deudas: [vistaDeudas, 'mas'], metas: [vistaMetas, 'mas'], cuadrar: [vistaCuadrar, 'mas'], fijos: [vistaFijos, 'mas'],
  historial: [vistaHistorial, 'mas'], fechas: [vistaFechas, 'mas'], datos: [vistaDatos, 'mas'], instalar: [vistaInstalar, 'mas'], ayuda: [vistaAyuda, 'mas'],
};
const PRINCIPALES = ['inicio', 'pagos', 'entradas', 'gastos', 'mas'];
const APODOS = { mesnuevo: 'proximo' }; // direcciones de versiones anteriores
// En Inicio no hace falta el botón de abajo: ahí están los cuatro.
const CON_ANOTAR = ['pagos', 'bolsillos', 'entradas', 'gastos', 'mas'];
const BOTONES = { gastos: ['Gasté', () => hojaGasto()], entradas: ['Me llegó', () => hojaMeLlego()] }; // en las demás, «Anotar»
let vista = 'inicio';
let diaPintado = '';

function ir(nombre, { guardar = true, arriba = true } = {}) {
  const v = APODOS[nombre] || nombre;
  vista = VISTAS[v] ? v : 'inicio';
  pintarVista();
  if (arriba) window.scrollTo(0, 0);
  if (!estado || location.hash === '#' + vista) return;
  try { history[guardar && !PRINCIPALES.includes(vista) ? 'pushState' : 'replaceState'](null, '', '#' + vista); } catch (e) { /* algunos visores no dejan cambiar la dirección */ }
}

const salirDelEjemplo = (texto) => html`<button type="button" class="pill suave" onclick=${() => { reemplazar(null); ir('inicio'); }}>${texto}</button>`;

/** Pinta la vista actual, dejando abiertos los plegables que la persona abrió. */
function pintarVista() {
  const caja = $('#vista');
  diaPintado = hoyISO();
  if (!estado) { poner(caja, vistaBienvenida()); return; }
  const clave = (d) => d.dataset.plegable || d.querySelector('summary').textContent.replace(/[\d$.()·]/g, '').trim();
  const abiertos = caja.dataset.vista === vista ? $$('details[open]', caja).map(clave) : [];
  // En Inicio, el aviso de que son datos de ejemplo va en el encabezado, para que el resumen quepa.
  const conEjemplo = estado.ejemplo && vista !== 'inicio' ? html`<div class="franja ejemplo"><span>Estás viendo datos de ejemplo.</span>${salirDelEjemplo('Salir')}</div>` : '';
  poner(caja, conEjemplo, VISTAS[vista][0]());
  caja.dataset.vista = vista;
  document.body.dataset.vista = vista;
  document.body.dataset.anotar = CON_ANOTAR.includes(vista) ? 'si' : 'no';
  $('#anotar span').textContent = (BOTONES[vista] || ['Anotar'])[0];
  $$('details', caja).forEach((d) => { if (abiertos.includes(clave(d))) d.open = true; });
  $$('.tab').forEach((t) => { if (t.dataset.tab === VISTAS[vista][1]) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
}

/* ---------- La billetera ---------- */
// En Inicio está abierta, con tu libre en billetes. En las demás pantallas queda doblada arriba.
let antes = null;
function pintarNumero(caja, valor, previo, animar) {
  const num = $('.kpi-val', caja);
  cancelAnimationFrame(caja._cuadro);
  num.classList.toggle('neg', valor < 0);
  caja.style.setProperty('--letras', plata(valor).length); // un número largo va más chiquito
  if (!animar || previo == null || previo === valor || plataOculta() || matchMedia('(prefers-reduced-motion: reduce)').matches) { num.textContent = plata(valor); return; }
  let t0 = null;
  const paso = (ts) => {
    if (t0 === null) t0 = ts;
    const p = Math.min(1, (ts - t0) / 600);
    num.textContent = plata(previo + (valor - previo) * (1 - (1 - p) ** 3));
    if (p < 1) caja._cuadro = requestAnimationFrame(paso);
  };
  caja._cuadro = requestAnimationFrame(paso);
  const delta = $('.kpi-delta', caja);
  delta.textContent = plataConSigno(valor - previo);
  delta.classList.toggle('baja', valor < previo);
  delta.classList.add('ver');
  clearTimeout(caja._reloj);
  caja._reloj = setTimeout(() => delta.classList.remove('ver'), 2400);
}

function pintarBilletes(t, animar) {
  const caja = $('#billetera');
  const oculta = plataOculta();
  caja.classList.toggle('vacia', oculta || t.libre === 0);
  caja.classList.toggle('faltan', t.libre < 0);
  // En el celular los billetes se juntan lo que haga falta para que todo el Inicio quepa en la pantalla.
  const espacio = window.innerWidth >= 960 ? 196 : Math.min(170, Math.max(80, window.innerHeight - 708));
  pintarPila($('#billetes'), oculta ? 0 : Math.abs(t.libre), { espacio, animar: animar && !document.hidden });
  $('#kpi-libre .kpi-sub').textContent = oculta ? '' : t.libre < 0 ? 'Es lo que te falta para cubrir el mes' : t.libre === 0 ? 'Tu billetera está vacía' : 'Lo que te queda después de pagar todo';
}
function medirCuero() {
  const s = $('#solapa');
  if (!s.clientWidth) return;
  const f = formaBilletera(s.clientWidth, s.clientHeight);
  $('.tela', s).setAttribute('d', f.tela);
  $('.hilo', s).setAttribute('d', f.hilo);
}

function pintarEncabezado(animar) {
  document.body.classList.toggle('sin-datos', !estado);
  $('#no-guarda').hidden = sePuedeGuardar;
  pintarNube();
  if (!estado) { $('#periodo').textContent = ''; antes = null; return; }
  const mes = mesDe(estado);
  const t = totales(mes);
  poner($('#periodo'), estado.ejemplo ? salirDelEjemplo('Salir del ejemplo') : fechaCorta(mes.inicio) + ' a ' + fechaCorta(mes.fin));
  pintarNumero($('#kpi-libre'), t.libre, antes && antes.libre, animar);
  pintarNumero($('#kpi-cuenta'), t.cuenta, antes && antes.cuenta, animar);
  pintarNumero($('#kpi-bolsillos'), t.bolsillos, antes && antes.bolsillos, animar);
  pintarBilletes(t, animar && !!antes);
  const globo = (id, n) => { $(id).textContent = String(n); $(id).hidden = !n; };
  globo('#globo-pagos', t.nPorSeparar);
  globo('#globo-entradas', t.nPorRecibir);
  antes = { cuenta: t.cuenta, libre: t.libre, bolsillos: t.bolsillos };
}

function pintarNube() {
  const b = $('#btn-nube');
  b.hidden = !nube.conectada();
  if (b.hidden) return;
  const i = nube.info();
  const mal = i.fase === 'error' || i.fase === 'conflicto' || i.fase === 'sin-red';
  b.className = 'ico-btn ' + (mal ? 'ojo' : i.fase === 'quieta' && !i.pendiente ? 'bien' : '');
  b.setAttribute('aria-label', mal ? 'Nube: necesita atención' : i.pendiente || i.fase === 'guardando' ? 'Nube: guardando' : 'Nube: todo guardado');
  poner(b, icono(mal ? 'nube-no' : i.pendiente || i.fase === 'guardando' ? 'nube-sube' : 'nube-ok'));
}

function pintarTodo(animar) {
  pintarEncabezado(animar);
  pintarVista();
}

/** Tocar «Disponible» o «Libre»: la cuenta completa, línea por línea. */
function hojaCuentas() {
  const t = totales(mesDe(estado));
  const linea = (op, texto, valor, clase = '') => html`<div class=${clase}><dt><span class="op">${op}</span>${texto}</dt><dd>${plata(valor)}</dd></div>`;
  abrirHoja('¿De dónde salen estos números?', html`<div class="pila">
    <div class="bloque"><div class="card-head"><b>Disponible</b><b class="num">${plata(t.cuenta)}</b></div><p class="ayuda-txt">Lo que tienes hoy en la cuenta, sin contar bolsillos. Debe ser igual a lo que dice tu banco.</p>
      <dl class="recibo">${linea('+', 'Te ha llegado', t.recibido)}${linea('−', 'Has pagado', t.pagado)}${linea('−', 'Guardaste en bolsillos', t.bolsillos)}${linea('−', 'Has gastado', t.gastado)}${linea('=', 'Disponible', t.cuenta, 'total')}</dl></div>
    <div class="bloque"><div class="card-head"><b>Libre para gastar</b><b class="num">${plata(t.libre)}</b></div><p class="ayuda-txt">Lo que te queda cuando llegue todo lo que esperas y pagues todo lo que falta.${t.libre > 0 && !plataOculta() ? ' Son los billetes que asoman en tu billetera:' : ''}</p>
      ${t.libre > 0 ? html`<div class="fajo">${fajo(t.libre)}</div>` : ''}
      <dl class="recibo">${linea('', 'Disponible', t.cuenta)}${linea('+', 'Te va a llegar', t.porRecibir)}${linea('−', 'Te falta pagar', t.porPagar)}${linea('=', 'Libre', t.libre, 'total')}</dl></div>
    <button type="button" class="btn sec" onclick=${() => { cerrarHoja(); ir('cuadrar'); }}>${icono('cuadrar')}Cuadrar con el banco</button></div>`);
}

/* ---------- Eventos ---------- */
$$('.tab').forEach((t) => { t.prepend(icono(t.dataset.tab)); t.addEventListener('click', () => ir(t.dataset.tab)); });
$('#anotar').prepend(icono('sumar'));
$('#anotar').addEventListener('click', () => (BOTONES[vista] || [0, hojaAnotar])[1]());
$('#kpi-cuenta').addEventListener('click', hojaCuentas);
$('#kpi-libre').addEventListener('click', hojaCuentas);
$('#btn-nube').addEventListener('click', () => (nube.info().fase === 'conflicto' ? hojaConflicto() : ir('datos')));
document.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) ir(b.dataset.go); });
document.addEventListener('ir', (e) => ir(e.detail));
document.addEventListener('pintar', () => pintarVista());
addEventListener('popstate', () => { cerrarHoja(); ir(location.hash.slice(1) || 'inicio', { guardar: false }); });

// El botón Anotar se encoge al bajar, para no tapar lo que lees.
let ultimoScroll = 0;
addEventListener('scroll', () => { const y = window.scrollY; if (Math.abs(y - ultimoScroll) < 12) return; $('#anotar').classList.toggle('chico', y > ultimoScroll && y > 80); ultimoScroll = y; }, { passive: true });

function pintarOjo() {
  const b = $('#btn-ocultar');
  poner(b, icono(plataOculta() ? 'ocultar' : 'ver'));
  b.setAttribute('aria-label', plataOculta() ? 'Mostrar los valores' : 'Ocultar los valores');
}
$('#btn-ocultar').addEventListener('click', () => { ocultarPlata(!plataOculta()); pref.poner('ocultar', plataOculta() ? '1' : null); pintarOjo(); pintarTodo(false); });

document.addEventListener('nube', () => {
  pintarNube();
  if (nube.info().fase === 'conflicto' && !hojaAbierta()) hojaConflicto();
  if (!estado || vista === 'datos') pintarVista();
});

// Al volver a la app otro día, cambian las fechas y los días que faltan. Si es el mismo día no se
// repinta, para no borrar lo que estabas escribiendo (por ejemplo, mientras miras la app del banco).
document.addEventListener('visibilitychange', () => { if (!document.hidden && diaPintado !== hoyISO() && !hojaAbierta()) pintarTodo(false); });

/* ---------- Versiones nuevas ---------- */
const VERSION = 'mi-plata-v17'; // la misma de sw.js
const activada = (sw) => new Promise((listo) => { const ver = () => { if (sw.state === 'activated') listo(); }; sw.addEventListener('statechange', ver); ver(); });
function prepararActualizaciones() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  const primeraVez = !navigator.serviceWorker.controller;
  const abierta = Date.now();
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    // Cuando termina de activarse ya borró los archivos de la anterior: si los de esta página siguen, es la nueva.
    await activada(navigator.serviceWorker.controller);
    if (primeraVez || (await caches.keys()).includes(VERSION)) return;
    // Recién abierta y sin nada a medio escribir: se recarga sola. Si no, avisa.
    if (Date.now() - abierta < 6000 && !hojaAbierta() && vista !== 'cuadrar') location.reload();
    else aviso('Hay una versión nueva de Mi plata', 'Se activa la próxima vez que la abras.');
  });
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').then((r) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
  }).catch(() => {}));
}

/* ---------- Arranque ---------- */
prepararAviso();
prepararHoja();
prepararInstalacion();
ocultarPlata(!!pref.leer('ocultar'));
pintarOjo();
cargar();
alCambiar((animar) => {
  if (!estado && vista !== 'inicio') { vista = 'inicio'; try { history.replaceState(null, '', '#inicio'); } catch (e) { /* algunos visores no dejan cambiar la dirección */ } }
  pintarTodo(animar);
});
if ('ResizeObserver' in window) new ResizeObserver(medirCuero).observe($('#solapa'));
const pedida = location.hash.slice(1);
pintarEncabezado(false);
ir(pedida === 'gasto' ? 'gastos' : pedida || 'inicio', { guardar: false });
if (estado && pedida === 'gasto') hojaGasto();
else if (estado) hojaNovedades();
else novedadesVistas(); // quien empieza hoy no necesita saber qué cambió
nube.arrancar();
prepararActualizaciones();
