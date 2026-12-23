/* Mi plata — lo nuevo de cada versión grande. Se muestra una sola vez. */
import { abrirHoja, cerrarHoja } from './avisos.js';
import { html } from './dom.js';
import { pref } from './estado.js';
import { icono } from './iconos.js';
import { semaforito } from './semaforos.js';

const VERSION = '4';
const COSAS = [
  [() => semaforito('amarillo', 'grande'), 'Un semáforo por categoría', 'En Gastos, toca una categoría y ponle un tope. Verde: vas bien. Amarillo: vas rápido. Rojo: te pasaste.'],
  [() => icono('inicio'), 'El Inicio es un resumen', 'Cabe en la pantalla. Toca cualquier número para ver el detalle.'],
  [() => icono('mas'), 'Lo demás está en Más', 'Tus deudas, tus metas, las fechas y cuadrar con el banco.'],
];
export const novedadesVistas = () => pref.poner('novedades', VERSION);
export function hojaNovedades() {
  if (pref.leer('novedades') === VERSION) return;
  novedadesVistas();
  abrirHoja('Más corta y con semáforos', html`<div class="pila"><div class="opciones novedades">${COSAS.map(([dibujo, t, d]) => html`<div class="opcion"><span class="muestra">${dibujo()}</span><span class="opcion-txt"><b>${t}</b><span>${d}</span></span></div>`)}</div>
    <div class="hoja-ok"><button type="button" class="btn" onclick=${cerrarHoja}>Entendido</button></div></div>`);
}
