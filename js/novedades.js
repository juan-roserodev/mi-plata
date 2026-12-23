/* Mi plata — lo nuevo de cada versión grande. Se muestra una sola vez. */
import { abrirHoja, cerrarHoja } from './avisos.js';
import { html } from './dom.js';
import { pref } from './estado.js';
import { icono } from './iconos.js';

const VERSION = '2';
const COSAS = [
  ['sumar', 'libre', 'Botón Anotar', 'Te pregunta qué pasó y te lleva: gasté, pagué, me llegó, compré con la tarjeta o moví un bolsillo.'],
  ['bolsillo', 'bolsillo', 'Bolsillos como en tu banco', 'Mete, saca o pasa plata de uno a otro. Están en Pagos → Bolsillos.'],
  ['proximo', 'cuenta', 'Tu próximo mes', 'Mira cuánto te va a quedar libre antes de que llegue y ajusta lo que quieras.'],
  ['tarjeta', 'deuda', 'Tarjeta de crédito', 'Anota compras, mira cuánto es el extracto y qué queda para el siguiente.'],
  ['cuadrar', '', 'Cuadrar con el banco', 'Escribes lo que ves allá y la app anota la diferencia.'],
];
export function hojaNovedades() {
  if (pref.leer('novedades') === VERSION) return;
  pref.poner('novedades', VERSION);
  abrirHoja('Mi plata se renovó', html`<div class="pila"><div class="opciones">${COSAS.map(([i, color, t, d]) => html`<div class="opcion"><span class=${'opcion-ico ' + color}>${icono(i)}</span><span class="opcion-txt"><b>${t}</b><span>${d}</span></span></div>`)}</div>
    <div class="hoja-ok"><button type="button" class="btn" onclick=${cerrarHoja}>Entendido</button></div></div>`);
}
