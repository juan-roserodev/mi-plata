/* Mi plata — los semáforos: verde, vas bien; amarillo, vas rápido; rojo, te pasaste.
   Las cuentas están en modelo.js y los colores en css/estilos.css. El color nunca va solo: al lado
   siempre dice con palabras qué pasa. */
import { html } from './dom.js';
import { minuscula, plata, plural } from './util.js';

const NOMBRES = { verde: 'En verde', amarillo: 'En amarillo', rojo: 'En rojo', apagado: 'Sin tope' };
const COMO_VAS = { verde: 'Vas bien', amarillo: 'Vas rápido', rojo: 'Te pasaste', apagado: 'Sin tope' };

/** El semáforo dibujado, con una luz prendida. «apagado» es una categoría sin tope. */
export const semaforito = (color, clase = '') => html`<span class=${'semaforo ' + color + ' ' + clase} role="img" aria-label=${NOMBRES[color]}><i></i><i></i><i></i></span>`;
/** El grande, con lo que dice al lado. */
export const semaforoGrande = (color, dice = COMO_VAS[color]) => html`<span class="luz"><b>${dice}</b>${semaforito(color, 'grande')}</span>`;
/** Una sola luz, para una línea de texto. */
export const foco = (color) => html`<i class=${'foco ' + color} aria-hidden="true"></i>`;

/** Cómo vas con un tope: «Te quedan $45.000 para 18 días». */
export function fraseTope(x) {
  if (x.queda < 0) return 'Te pasaste ' + plata(-x.queda);
  if (x.queda === 0) return 'Llegaste al tope';
  if (x.color !== 'amarillo') return 'Te quedan ' + plata(x.queda);
  return 'Te quedan ' + plata(x.queda) + (x.faltan > 1 ? ' para ' + plural(x.faltan, 'día', 'días') : ' para hoy');
}

/** «En Comida te quedan $45.000.» */
export const fraseTopeEn = (x) => 'En ' + x.categoria + ' ' + minuscula(fraseTope(x)) + '.';

/** Las dos cosas que compara el semáforo: cuánto ha pasado del mes y cuánto has gastado.
    de: «del tope» o «de tu libre». */
export function comparacion(x, de) {
  const fila = (nombre, parte, clase = '') => { const v = Math.round(parte * 100); return html`<p class=${'compara ' + clase}><span>${nombre}</span><b class="num">${v}\u00a0%</b><i style=${'--va:' + Math.min(100, v) + '%'}></i></p>`; };
  return html`<div class="comparacion">${fila('Ha pasado del mes', (x.dias - x.faltan) / x.dias, 'mes')}${fila('Has gastado ' + de, x.gastado / x.tope)}</div>`;
}

/** Qué quiere decir cada color. Con «actual», marca en cuál estás. */
export function leyenda(actual) {
  const fila = (color, texto) => html`<li class=${color === actual ? 'aqui' : ''}>${semaforito(color)}<span><b>${COMO_VAS[color]}</b>${texto}</span></li>`;
  return html`<ul class="leyenda-semaforo">${fila('verde', 'A este paso te alcanza para todo el mes.')}${fila('amarillo', 'A este paso se te acaba antes.')}${fila('rojo', 'Ya gastaste más de la cuenta.')}</ul>`;
}
