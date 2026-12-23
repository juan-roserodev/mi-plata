/* Mi plata — el semáforo del mes y los topes: lo máximo que quieres gastar al mes en cada categoría. */
import { pasoHoja } from '../avisos.js';
import { CATEGORIAS } from '../categorias.js';
import { alEnter, campo, html, poner, valorDe } from '../dom.js';
import { estado } from '../estado.js';
import { icono } from '../iconos.js';
import { gastadoAntes, mesDe, semaforoDelMes, semaforosDe, totales } from '../modelo.js';
import { ponerTope } from '../movimientos.js';
import { COMO_VAS, fraseTope, leyenda, pista, semaforito } from '../semaforos.js';
import { plata, suma } from '../util.js';
import { hacer, montoGrande, pieHoja } from './comunes.js';

/** El semáforo grande. Al tocarlo explica qué dice cada color y de dónde sale. */
export const luzDelMes = (color) => html`<button type="button" class="luz" aria-label=${'Semáforo del mes: ' + COMO_VAS[color].toLowerCase() + '. Ver qué quiere decir'} onclick=${hojaSemaforo}>${semaforito(color, 'grande')}</button>`;
function hojaSemaforo() {
  const x = semaforoDelMes(mesDe(estado));
  pasoHoja('¿Qué dice el semáforo?', html`<div class="pila">
    ${x.tope > 0 ? pista(x, 'de tu libre') : ''}
    ${leyenda()}
    <button type="button" class="btn sec" onclick=${hojaElegirTope}>Ponerle uno a una categoría</button></div>`);
}

/** Primero, ¿a qué categoría? Las que ya tienen tope salen con su semáforo. */
export function hojaElegirTope() {
  const luces = semaforosDe(estado);
  pasoHoja('¿A qué le pones tope?', html`<div class="cats">${CATEGORIAS.map((c) => {
    const x = luces.find((y) => y.categoria === c.nombre);
    return html`<button type="button" class="cat" onclick=${() => hojaTope(c.nombre)}><span>${x ? semaforito(x.color) : icono(c.icono)}${c.nombre}</span></button>`;
  })}</div>`);
}

/** Poner, cambiar o quitar el tope de una categoría. */
export function hojaTope(categoria) {
  const actual = estado.topes[categoria] || 0;
  const antes = gastadoAntes(estado, categoria);
  const libre = totales(mesDe(estado)).libreMes;
  const otros = suma(Object.entries(estado.topes).filter(([c]) => c !== categoria), ([, v]) => v);
  const monto = montoGrande(actual || null, { 'aria-label': 'Tope de ' + categoria });
  const cuentas = html`<p class="ayuda-txt"></p>`;
  const verCuentas = () => {
    const total = otros + valorDe(monto);
    cuentas.hidden = !total || !(libre > 0);
    cuentas.classList.toggle('ojo', total > libre);
    poner(cuentas, total > libre ? ['Tus topes suman ', html`<b>${plata(total)}</b>`, ' y este mes tenías ' + plata(libre) + ' libres: no te alcanza para todos.']
      : ['Tus topes suman ', html`<b>${plata(total)}</b>`, ' de los ' + plata(libre) + ' que tenías libres este mes.']);
  };
  monto.addEventListener('input', verCuentas);
  verCuentas();
  const mil = (v) => Math.ceil(v / 1000) * 1000;
  const sugeridos = antes > 0 ? [['Lo mismo', mil(antes)], ['Un poco menos', mil(antes * 0.9)]] : [];
  const pie = pieHoja(actual ? 'Guardar el tope' : 'Poner el tope', () => {
    const v = valorDe(monto);
    if (!(v > 0)) return 'Escribe cuánto es lo máximo.';
    hacer((s) => ponerTope(s, categoria, v), () => ['Tope de ' + categoria + ': ' + plata(v), fraseTope(semaforosDe(estado).find((x) => x.categoria === categoria)) + ' este mes.']);
    return undefined;
  }, actual ? html`<button type="button" class="btn peligro" onclick=${() => hacer((s) => ponerTope(s, categoria, 0), ['Quitaste el tope de ' + categoria, ''])}>Quitar</button>` : null);
  alEnter(monto, pie.aceptar);
  pasoHoja('Tope de ' + categoria, html`<div class="pila">
    ${campo('¿Cuánto es lo máximo que quieres gastar al mes?', monto)}
    ${sugeridos.length ? html`<div class="pila"><p class="ayuda-txt">El mes pasado gastaste <b>${plata(antes)}</b> en esto.</p><div class="chips">${sugeridos.map(([t, v]) => html`<button type="button" class="chip" onclick=${() => { monto.cambiar(v); verCuentas(); }}><span>${t}: ${plata(v)}</span></button>`)}</div></div>` : ''}
    ${cuentas}
    <p class="ayuda-txt">Vale para todos los meses y cuenta lo que gastes en ${categoria} con tu disponible, con bolsillos y con la tarjeta.</p>
    ${pie.nodo}</div>`);
}
