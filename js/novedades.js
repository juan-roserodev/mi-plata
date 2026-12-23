/* Mi plata — lo nuevo de cada versión grande. Se muestra una sola vez. */
import { abrirHoja, cerrarHoja } from './avisos.js';
import { billetico } from './billetes.js';
import { html } from './dom.js';
import { pref } from './estado.js';
import { icono } from './iconos.js';

const VERSION = '3';
const COSAS = [
  [() => html`<span class="muestra">${billetico(100)}${billetico(20)}</span>`, 'Tu libre es una billetera', 'Los billetes que asoman son lo que puedes gastar. Gastas y salen; te llega plata y entran.'],
  [() => html`<span class="muestra">${billetico(5, icono('mecato'))}${billetico(50, icono('ropa'))}</span>`, 'Cada gasto es un billete', 'El color dice de qué tamaño fue: azul y café, los chiquitos; morado y verde, los grandes.'],
  [() => html`<span class="muestra tela"></span>`, 'Los bolsillos son bolsillos', 'Tócalos para ver para qué son, meterles o sacarles plata.'],
  [() => html`<span class="muestra">${icono('nube-ok')}</span>`, 'Tus datos ya no se pierden', 'Entra con Google en Más, «Tus datos y copias», y todo se guarda solo.'],
];
export function hojaNovedades() {
  if (pref.leer('novedades') === VERSION) return;
  pref.poner('novedades', VERSION);
  abrirHoja('Tu plata ahora se ve como plata', html`<div class="pila"><div class="opciones novedades">${COSAS.map(([dibujo, t, d]) => html`<div class="opcion">${dibujo()}<span class="opcion-txt"><b>${t}</b><span>${d}</span></span></div>`)}</div>
    <div class="hoja-ok"><button type="button" class="btn" onclick=${cerrarHoja}>Entendido</button></div></div>`);
}
