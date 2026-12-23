/* Mi plata — la plata dibujada como billetes.
   Un billete lleno es plata que tienes; uno punteado, plata que te falta.
   Los colores y las formas están en css/estilos.css. */
import { $$, html } from './dom.js';
import { icono } from './iconos.js';
import { iconoCategoria } from './categorias.js';
import { BILLETES, billeteDe, enBilletes, miles, plata, plataOculta, suma } from './util.js';

// Cada billete queda un poquito torcido y corrido, siempre igual para que no baile.
const GIROS = [.4, -.5, .5, -.2, .2, -.4, .3, -.5, .5, -.3, .4];
const CORRIDOS = [1, -3, 2, 0, 3, -2, 2, -3, 0, 3, -1];
const MAX_CANTOS = 8;

/** Cómo se apilan los billetes de un valor, de atrás (los grandes) hacia adelante.
    y: cuánto asoma cada uno. Del mismo valor se ve completo el de adelante; de los demás, el canto.
    Si no caben en `espacio`, se juntan. */
export function apilar(v, espacio = 190) {
  const { grupos } = enBilletes(v);
  const cantos = suma(grupos, ([, c]) => Math.min(c - 1, MAX_CANTOS));
  let frente = 31;
  let canto = 8;
  const cabe = () => grupos.length * frente + cantos * canto <= espacio;
  if (!cabe() && cantos) canto = Math.max(2.5, (espacio - grupos.length * frente) / cantos);
  if (!cabe()) frente = Math.max(24, (espacio - cantos * canto) / grupos.length);
  const billetes = [];
  let y = 0;
  [...grupos].reverse().forEach(([n, c]) => {
    for (let k = 0; k <= Math.min(c - 1, MAX_CANTOS); k++) {
      y += k ? canto : frente;
      billetes.push({ clave: n + '-' + k, n, cuantos: k ? 0 : c, y, i: (BILLETES.indexOf(n) * 4 + k) % GIROS.length });
    }
  });
  return { billetes: billetes.reverse(), alto: y };
}

/** Pinta la pila en una caja que se queda en la pantalla. Con animar, los billetes nuevos entran y los
    gastados salen; los que siguen se acomodan. */
export function pintarPila(caja, v, { espacio, animar = false } = {}) {
  const { billetes, alto } = apilar(v, espacio);
  const habia = new Map([...caja.children].filter((e) => !e.classList.contains('sale')).map((e) => [e.dataset.clave, e]));
  const siguen = billetes.map((b) => habia.get(b.clave));
  caja.style.height = alto + 'px';
  billetes.forEach((b, i) => {
    let el = siguen[i];
    if (!el) {
      el = html`<div class=${'billete' + (animar ? ' entra' : '')} data-clave=${b.clave} data-n=${b.n}><span></span><span></span></div>`;
      caja.insertBefore(el, siguen.slice(i + 1).find(Boolean) || null);
    }
    el.style.setProperty('--y', b.y.toFixed(1) + 'px');
    el.style.setProperty('--x', CORRIDOS[b.i] + 'px');
    el.style.setProperty('--giro', GIROS[b.i] + 'deg');
    el.firstChild.textContent = b.cuantos ? b.n + ' mil' : '';
    el.lastChild.textContent = b.cuantos > 1 ? '× ' + miles(b.cuantos) : '';
    habia.delete(b.clave);
  });
  habia.forEach((el) => { if (!animar) el.remove(); else { el.classList.add('sale'); setTimeout(() => el.remove(), 500); } });
  if (animar) { caja.getBoundingClientRect(); $$('.entra', caja).forEach((el) => el.classList.remove('entra')); }
}

/** Un billetico suelto, con su número o con un dibujo. */
export const billetico = (n, dentro = n, clase = '') => html`<span class=${'billetico ' + clase} data-n=${n} aria-hidden="true">${dentro}</span>`;
/** El de un gasto: el color dice de qué tamaño fue y el dibujo, en qué. */
export const billeteGasto = (g) => html`<span class="linea-billete">${billetico(billeteDe(plataOculta() ? 0 : g.valor), icono(iconoCategoria(g.categoria)))}</span>`;

/** Los billetes de un valor pequeño, en abanico. */
export function abanico(v) {
  if (plataOculta()) return '';
  const ns = enBilletes(v).grupos.flatMap(([n, c]) => Array(Math.min(c, 5)).fill(n)).slice(0, v < 1e6 ? 5 : 3);
  const medio = (ns.length - 1) / 2;
  const nodo = html`<div class="abanico" aria-hidden="true">${ns.map((n, i) => {
    const b = billetico(n);
    b.style.setProperty('--i', i - medio);
    b.style.setProperty('--baja', ((i - medio) ** 2 * 2.2).toFixed(1) + 'px');
    return b;
  })}</div>`;
  nodo.style.width = 58 + (ns.length - 1) * 28 + 'px';
  return nodo;
}

/** Los billetes que arman un valor, uno de cada uno y cuántos van. Sirve para notar si sobra o falta un cero. */
export function fajo(v) {
  if (plataOculta()) return [];
  const { grupos, monedas } = enBilletes(v);
  return [...grupos.map(([n, c]) => html`<span class="fajo-uno">${billetico(n)}${c > 1 ? html`<b>×${miles(c)}</b>` : ''}</span>`), ...(grupos.length && monedas ? [html`<span class="fajo-uno">y ${plata(monedas)}</span>`] : [])];
}

// Qué tan largo se ve el billete de un gasto en «En qué se fue»: los grandes pesan más que los chiquitos.
const LARGOS = { 100: 70, 50: 58, 20: 46, 10: 38, 5: 28, 2: 22 };
/** Los gastos de una categoría, cada uno como un billete. Si son muchos, se montan. */
export function filaDeBilletes(gastos, max = 18) {
  const vistos = gastos.slice(0, max);
  const apretados = suma(vistos, (g) => LARGOS[billeteDe(g.valor)] + 3) > 175; // si se encogen, solo va el color
  return html`<span class=${'mazo' + (apretados ? ' apretado' : '')} aria-hidden="true">${vistos.map((g) => { const n = billeteDe(plataOculta() ? 0 : g.valor); const b = billetico(n, apretados ? '' : n); b.style.width = LARGOS[n] + 'px'; return b; })}${gastos.length > max ? html`<b>+${gastos.length - max}</b>` : ''}</span>`;
}

/** Una billetera quieta, para la bienvenida. */
export function billeteraDibujada(v, dentro) {
  const f = formaBilletera(332, 118);
  const nodo = html`<div class="billetera quieta" aria-hidden="true"><div class="pila-billetes"></div><div class="solapa"><svg class="cuero" viewBox="0 0 332 118"><path class="tela" d=${f.tela}></path><path class="hilo" d=${f.hilo}></path></svg>${dentro}</div></div>`;
  pintarPila(nodo.firstChild, v, { espacio: 150 });
  return nodo;
}

/** El cuero de la billetera, a la medida de la caja: la forma con su muesca y la costura. */
export function formaBilletera(w, h) {
  const c = w / 2;
  return {
    tela: `M0 20C0 9 9 0 20 0H${c - 53}C${c - 31} 0 ${c - 29} 20 ${c} 20S${c + 31} 0 ${c + 53} 0H${w - 20}C${w - 9} 0 ${w} 9 ${w} 20V${h - 24}C${w} ${h - 11} ${w - 11} ${h} ${w - 24} ${h}H24C11 ${h} 0 ${h - 11} 0 ${h - 24}Z`,
    hilo: `M9 24C9 15 14 9 23 9H${c - 59}C${c - 38} 9 ${c - 31} 29 ${c} 29S${c + 38} 9 ${c + 59} 9H${w - 23}C${w - 14} 9 ${w - 9} 15 ${w - 9} 24V${h - 26}C${w - 9} ${h - 16} ${w - 16} ${h - 9} ${w - 26} ${h - 9}H26C16 ${h - 9} 9 ${h - 16} 9 ${h - 26}Z`,
  };
}

/* ---------- Bolsillos de jean ---------- */
/** Un bolsillo con su plata asomada (los tres billetes más grandes). Vacío se ve desteñido. */
export function bolsilloJean(b, { chico = false, atributos = {} } = {}) {
  const billetes = plataOculta() ? [] : enBilletes(b.total).grupos.flatMap(([n, c]) => Array(Math.min(c, 3)).fill(n)).slice(0, 3);
  const nota = b.falta > 0 ? 'Le faltan ' + plata(b.falta) : 'Completo';
  const nodo = html`<button type="button" class=${'jean' + (chico ? ' chico' : '') + (b.total > 0 ? '' : ' vacio')} data-bolsillo=${b.nombre}>
    <span class="jean-billetes" aria-hidden="true">${billetes.map((n, i) => { const x = html`<span class="billete" data-n=${n}><span>${n} mil</span></span>`; x.style.setProperty('--k', billetes.length - i); x.style.setProperty('--giro', [-1.6, 1.2, -.8][i] + 'deg'); return x; })}</span>
    <svg class="tela" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="pano" d="M0 2C0 .8 1 0 2.5 0H97.5C99 0 100 .8 100 2V75L50 100L0 75Z"/><path class="hebra" d="M5 3V72.5L50 95L95 72.5V3M5 10H95M5 13.5H95"/></svg>
    <span class="jean-txt"><b>${b.nombre}</b><span class="jean-val num">${plata(b.total)}</span><small>${nota}</small></span></button>`;
  nodo.style.setProperty('--letras', plata(b.total).length);
  Object.entries(atributos).forEach(([k, v]) => (typeof v === 'function' ? nodo.addEventListener(k, v) : nodo.setAttribute(k, v)));
  return nodo;
}

/** Cuánto va de una meta: diez billeticos, cada uno es el 10 %. Los punteados faltan; los claritos vienen en camino. */
export function barraBilletes(parte, total, nombre, viene = 0) {
  const va = (v) => (total > 0 ? Math.max(0, Math.min(1, v / total)) : 0);
  const lleno = (v, i) => (Math.max(0, Math.min(1, va(v) * 10 - i)) * 100).toFixed(0) + '%';
  return html`<span class="diez" role="img" aria-label=${nombre + ' ' + Math.floor(va(parte) * 100) + '%'}>${Array.from({ length: 10 }, (_, i) => { const x = html`<i></i>`; x.style.setProperty('--lleno', lleno(parte, i)); x.style.setProperty('--viene', lleno(parte + viene, i)); return x; })}</span>`;
}
