/* Mi plata — los semáforos: verde, vas bien; amarillo, vas rápido; rojo, te pasaste.
   Las cuentas están en modelo.js y los colores en css/estilos.css. El color nunca va solo: al lado
   siempre dice con palabras qué pasa. */
import { html } from './dom.js';
import { minuscula, plata, plural } from './util.js';

const NOMBRES = { verde: 'En verde', amarillo: 'En amarillo', rojo: 'En rojo', apagado: 'Sin tope' };
export const COMO_VAS = { verde: 'Vas bien', amarillo: 'Vas rápido', rojo: 'Te pasaste' };

/** El semáforo dibujado, con una luz prendida. «apagado» es una categoría sin tope. */
export const semaforito = (color, clase = '') => html`<span class=${'semaforo ' + color + ' ' + clase} role="img" aria-label=${NOMBRES[color]}><i></i><i></i><i></i></span>`;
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

/** Cuánto llevas, con una marca en el día de hoy: si la barra va más allá de la marca, vas rápido.
    de: «del tope» o «de tu libre». */
export function pista(x, de) {
  const va = Math.round(x.gastado / x.tope * 100);
  const hoy = Math.min(100, Math.round((x.dias - x.faltan + 1) / x.dias * 100));
  const nodo = html`<div><div class="pista" aria-hidden="true"><span></span><i></i></div><p class="ayuda-txt"><b>${fraseTope(x)}.</b> Llevas el ${va}\u00a0% ${de} y va el ${hoy}\u00a0% del mes.</p></div>`;
  nodo.firstChild.style.setProperty('--va', Math.min(100, va) + '%');
  nodo.firstChild.style.setProperty('--hoy', hoy + '%');
  return nodo;
}

/** Qué quiere decir cada color. */
export const leyenda = () => html`<ul class="leyenda-semaforo">
  <li>${semaforito('verde')}<span><b>${COMO_VAS.verde}</b>Te alcanza para todo el mes.</span></li>
  <li>${semaforito('amarillo')}<span><b>${COMO_VAS.amarillo}</b>A este paso no te alcanza para todo el mes.</span></li>
  <li>${semaforito('rojo')}<span><b>${COMO_VAS.rojo}</b>Ya gastaste más de lo que querías.</span></li></ul>`;
