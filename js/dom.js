/* Mi plata — ayudas para armar la pantalla sin frameworks. */
import { aNumero, miles } from './util.js';
import { icono } from './iconos.js';

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => Array.from(raiz.querySelectorAll(sel));

/** Convierte lo que se pone entre ${} en nodos: textos, nodos, listas o nada. */
const aNodos = (v) => (v == null || v === false || v === true ? [] : Array.isArray(v) ? v.flatMap(aNodos) : v instanceof Node ? [v] : [document.createTextNode(String(v))]);

/** Plantilla: html`<p class="x">${texto}</p>` devuelve el elemento ya armado.
    Lo que va entre ${} nunca se interpreta como HTML, así que es seguro con lo que escribe la persona.
    - En atributos: texto, true/false (pone o quita el atributo) y funciones para los eventos (onclick=${fn}).
    - En el contenido: textos, nodos o listas de nodos. */
export function html(partes, ...valores) {
  const t = document.createElement('template');
  t.innerHTML = partes.reduce((s, p, i) => s + p + (i < valores.length ? '⟦' + i + '⟧' : ''), '');
  const textos = [];
  const w = document.createTreeWalker(t.content, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode;
    if (n.nodeType === Node.TEXT_NODE) { if (n.data.includes('⟦')) textos.push(n); continue; }
    [...n.attributes].filter((a) => a.value.includes('⟦')).forEach((a) => {
      const solo = a.value.match(/^⟦(\d+)⟧$/);
      const v = solo ? valores[solo[1]] : null;
      if (a.name.startsWith('on')) { n.removeAttribute(a.name); if (typeof v === 'function') n.addEventListener(a.name.slice(2), v); } else if (solo && (v == null || v === false)) n.removeAttribute(a.name);
      else if (solo && v === true) n.setAttribute(a.name, '');
      else n.setAttribute(a.name, a.value.replace(/⟦(\d+)⟧/g, (_, i) => (valores[i] == null || valores[i] === false ? '' : valores[i])));
    });
  }
  textos.forEach((n) => n.replaceWith(...n.data.split(/⟦(\d+)⟧/).flatMap((p, i) => (i % 2 ? aNodos(valores[p]) : p ? [p] : []))));
  [...t.content.childNodes].forEach((n) => { if (n.nodeType === Node.TEXT_NODE && !n.data.trim()) n.remove(); });
  return t.content.childNodes.length === 1 ? t.content.firstChild : t.content;
}

/** Cambia todo el contenido de un elemento. */
export const poner = (el, ...hijos) => { el.replaceChildren(...hijos.flatMap(aNodos)); return el; };

export const boton = (texto, alTocar, clase = 'btn') => html`<button type="button" class=${clase} onclick=${alTocar}>${texto}</button>`;

/* ---------- Campos ---------- */
export const campo = (etiqueta, control, ayuda) => html`<label class="campo"><span class="campo-lab">${etiqueta}</span>${control}${control.fajo || ''}${ayuda ? html`<span class="campo-ayuda">${ayuda}</span>` : ''}</label>`;
export const entradaTexto = (atributos = {}) => ponerAtributos(html`<input class="input" autocomplete="off">`, atributos);
export const selector = (opciones, valor, alCambiar) => {
  const s = html`<select class="input" onchange=${alCambiar || null}>${opciones.map(([v, t]) => html`<option value=${v}>${t}</option>`)}</select>`;
  if (valor != null) s.value = valor;
  return s;
};
function ponerAtributos(el, a) {
  Object.entries(a).forEach(([k, v]) => { if (v != null) { if (k === 'value') el.value = v; else el.setAttribute(k, v); } });
  return el;
}

/** Campo de plata: va poniendo los puntos de miles mientras escribes. */
export function entradaPlata(valor, atributos = {}) {
  const i = ponerAtributos(html`<input class="input" inputmode="numeric" autocomplete="off" placeholder="$ 0">`, atributos);
  if (valor != null && valor !== '') i.value = miles(valor);
  i.addEventListener('input', () => conPuntos(i));
  return i;
}
function conPuntos(i) {
  const antes = i.value.slice(0, i.selectionStart).replace(/[^0-9]/g, '').length;
  const digitos = i.value.replace(/[^0-9]/g, '').slice(0, 12);
  i.value = digitos ? miles(digitos) : '';
  // El cursor se queda después del mismo dígito.
  let pos = 0;
  for (let vistos = 0; pos < i.value.length && vistos < antes; pos++) if (/[0-9]/.test(i.value[pos])) vistos++;
  try { i.setSelectionRange(pos, pos); } catch (e) { /* nada */ }
}
export const valorDe = (input) => aNumero(input.value);
export const alEnter = (input, fn) => input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); fn(); } });

/* ---------- Piezas que se repiten ---------- */
/** Barra con partes de colores: [[valor, 'clase de color', 'nombre'], …] */
export function barra(partes, total, clase = '') {
  const tot = Math.max(1, total);
  const visibles = partes.filter(([v]) => v > 0);
  return html`<div class=${'barra ' + clase} role="img" aria-label=${visibles.map(([v, , n]) => n + ' ' + Math.round(v / tot * 100) + '%').join(', ') || 'Vacío'}>
    ${visibles.map(([v, color]) => { const s = html`<span class=${color}></span>`; s.style.width = Math.min(100, v / tot * 100).toFixed(2) + '%'; return s; })}</div>`;
}
/** «¿Cómo se usa?» de cada sección. */
export const comoSeUsa = (pasos) => html`<details class="card ayuda"><summary>${icono('ayuda')}<span>¿Cómo se usa?</span></summary><ol class="pasos">${pasos.map((p) => html`<li>${p}</li>`)}</ol></details>`;
/** Un paso de ayuda con partes en negrilla: paso`Toca ${'Pagué'} y listo` */
export const paso = (partes, ...negrillas) => partes.flatMap((p, i) => [p, i < negrillas.length ? html`<b>${negrillas[i]}</b>` : '']);
export const vacio = (texto) => html`<p class="ayuda-txt vacio">${texto}</p>`;
export const titulo = (texto, sub) => html`<div class="card-head"><h2>${texto}</h2>${sub ? html`<p class="sub">${sub}</p>` : ''}</div>`;
export const volverA = (texto, vista = 'mas') => html`<div class="subhead"><button type="button" class="volver" data-go=${vista}>${icono('volver')}<span>${vista === 'mas' ? 'Más' : 'Volver'}</span></button><h2>${texto}</h2></div>`;
