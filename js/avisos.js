/* Mi plata — el aviso de abajo (con «Deshacer») y la hoja que sube con los formularios. */
import { $, html, poner } from './dom.js';
import { icono } from './iconos.js';

/* ---------- Aviso ---------- */
let reloj = null;
let deshacer = null;
export function aviso(titulo, detalle = '', alDeshacer = null, tarda) {
  deshacer = alDeshacer;
  $('#aviso-titulo').textContent = titulo;
  $('#aviso-detalle').textContent = detalle;
  $('#aviso-detalle').hidden = !detalle;
  $('#aviso-deshacer').hidden = !alDeshacer;
  $('#aviso').classList.add('visible');
  clearTimeout(reloj);
  reloj = setTimeout(cerrarAviso, tarda || (alDeshacer ? 7000 : 3500));
}
export function cerrarAviso() { $('#aviso').classList.remove('visible'); deshacer = null; }
export function prepararAviso() {
  $('#aviso-deshacer').addEventListener('click', () => {
    const fn = deshacer;
    cerrarAviso();
    if (fn) { fn(); aviso('Listo, lo deshice'); }
  });
}

/* ---------- Hoja ---------- */
const pasos = [];
const hoja = () => $('#hoja');
export const hojaAbierta = () => !!(hoja() && hoja().open);

/** Abre la hoja con un título y su contenido. */
export function abrirHoja(titulo, contenido) {
  pasos.length = 0;
  pasos.push({ titulo, contenido });
  pintarPaso();
  if (!hoja().open) hoja().showModal();
  $('#hoja-cuerpo').scrollTop = 0; // cerrada no se puede mover, y se acuerda de dónde quedó la anterior
  document.documentElement.classList.add('con-hoja');
  enfocar();
}
/** Pasa a otro paso dentro de la hoja; la flecha devuelve al anterior. */
export function pasoHoja(titulo, contenido) {
  if (!hojaAbierta()) { abrirHoja(titulo, contenido); return; }
  pasos.push({ titulo, contenido });
  pintarPaso();
  enfocar();
}
export function atrasHoja() {
  if (pasos.length <= 1) { cerrarHoja(); return; }
  pasos.pop();
  pintarPaso();
}
export function cerrarHoja() { if (hojaAbierta()) hoja().close(); }

function pintarPaso() {
  const p = pasos[pasos.length - 1];
  $('#hoja-titulo').textContent = p.titulo;
  $('#hoja-atras').hidden = pasos.length <= 1;
  poner($('#hoja-cuerpo'), p.contenido);
  $('#hoja-cuerpo').scrollTop = 0;
}
function enfocar() {
  const f = $('[data-foco]', $('#hoja-cuerpo'));
  if (f) { f.focus(); if (f.select && f.value) f.select(); } else $('#hoja-titulo').focus();
}
export function prepararHoja() {
  const d = hoja();
  $('#hoja-atras').append(icono('volver'));
  $('#hoja-cerrar').append(icono('cerrar'));
  $('#hoja-atras').addEventListener('click', atrasHoja);
  $('#hoja-cerrar').addEventListener('click', cerrarHoja);
  d.addEventListener('click', (e) => { if (e.target === d) cerrarHoja(); });
  d.addEventListener('close', () => { document.documentElement.classList.remove('con-hoja'); pasos.length = 0; poner($('#hoja-cuerpo')); });
}

/** Lista de opciones grandes para tocar: [{ icono, titulo, detalle, valor, al }] */
export const opciones = (lista) => html`<div class="opciones">${lista.map((o) => html`
  <button type="button" class="opcion" onclick=${o.al}>
    <span class=${'opcion-ico ' + (o.color || '')}>${icono(o.icono)}</span>
    <span class="opcion-txt"><b>${o.titulo}</b>${o.detalle ? html`<span>${o.detalle}</span>` : ''}</span>
    ${o.valor ? html`<span class="opcion-val num">${o.valor}</span>` : ''}
    ${icono('siguiente', 'chev')}
  </button>`)}</div>`;
