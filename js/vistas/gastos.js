/* Mi plata — Gastos: en qué se va la plata, venga de donde venga. */
import { iconoCategoria } from '../categorias.js';
import { comoSeUsa, html, paso, titulo, vacio } from '../dom.js';
import { estado } from '../estado.js';
import { icono } from '../iconos.js';
import { gastosDe, mesDe, porCategoria, totales } from '../modelo.js';
import { fechaCorta, fechaHablada, hoyISO, plata, suma } from '../util.js';
import { hojaEditarGasto, hojaGasto } from '../hojas/anotar.js';
import { billeteGasto } from '../billetes.js';

const filtro = { origen: 'todos', categoria: '' };
const ORIGENES = [['todos', 'Todos'], ['libre', 'Disponible'], ['tarjeta', 'Tarjeta'], ['bolsillo', 'Bolsillos']];
const repintar = () => document.dispatchEvent(new CustomEvent('pintar'));

export function vistaGastos() {
  const mes = mesDe(estado);
  const t = totales(mes);
  const todos = gastosDe(estado, mes);
  const hay = (o) => todos.some((g) => g.clase === o);
  if (filtro.origen !== 'todos' && !hay(filtro.origen)) filtro.origen = 'todos';
  const deOrigen = todos.filter((g) => filtro.origen === 'todos' || g.clase === filtro.origen);
  if (filtro.categoria && !deOrigen.some((g) => g.categoria === filtro.categoria)) filtro.categoria = '';
  const visibles = deOrigen.filter((g) => !filtro.categoria || g.categoria === filtro.categoria);
  return [
    html`<section class="card"><div><p class="ceja">Te queda libre para gastar</p><p class=${'grande num' + (t.libre < 0 ? ' neg' : '')}>${plata(t.libre)}</p></div>
      <p class="ayuda-txt">Gastaste <b>${plata(t.gastado)}</b> de tu libre de ${plata(t.libreMes)}.${t.libre > 0 ? ' Te alcanza con unos ' + plata(t.porDia) + ' al día hasta el ' + fechaCorta(mes.fin) + '.' : ''}</p>
      <button type="button" class="btn" onclick=${() => hojaGasto()}>${icono('sumar')}Anotar un gasto</button></section>`,
    todos.length ? html`<section class="card">${titulo('En qué se te va la plata', plata(suma(deOrigen, (g) => g.valor)))}
      ${hay('tarjeta') || hay('bolsillo') ? html`<div class="chips corrida" role="group" aria-label="Filtrar por origen">${ORIGENES.filter(([o]) => o === 'todos' || hay(o)).map(([o, n]) => html`<button type="button" class="chip" aria-pressed=${String(filtro.origen === o)} onclick=${() => { filtro.origen = o; repintar(); }}><span>${n}</span></button>`)}</div>` : ''}
      ${barrasCategorias(porCategoria(deOrigen), (c) => { filtro.categoria = filtro.categoria === c ? '' : c; repintar(); }, filtro.categoria)}
      <p class="ayuda-txt">Toca una categoría para ver solo esos gastos.</p></section>` : '',
    html`<section class="card">${titulo(filtro.categoria || 'Tus gastos', filtro.categoria ? html`<button type="button" class="link" onclick=${() => { filtro.categoria = ''; repintar(); }}>Ver todos</button>` : '')}
      ${visibles.length ? html`<div class="pila">${porDias(visibles)}</div>` : vacio('Todavía no has anotado gastos este mes.')}</section>`,
    comoSeUsa([
      paso`Toca ${'Anotar un gasto'}: escribe cuánto, toca en qué fue y listo.`,
      paso`En ${'¿Con qué pagaste?'} escoge si salió de tu disponible, de un bolsillo o de la tarjeta de crédito.`,
      paso`Lo que compras con la tarjeta no baja tu libre de hoy: suma a tu deuda y lo pagas después.`,
      paso`Si alguien te va a devolver esa plata, prende ${'Alguien me lo devuelve'} y queda en Entradas.`,
      paso`Los pagos de tu lista (arriendo, celular…) no van aquí: márcalos en ${'Pagos'}.`,
    ]),
  ];
}

/** Barras por categoría. Con alTocar, sirven de filtro. */
export function barrasCategorias(tot, alTocar, elegida) {
  const cats = Object.entries(tot).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...cats.map(([, v]) => v));
  return html`<div class="cat-barras">${cats.map(([c, v]) => {
    const pista = html`<span class="cat-pista"><span></span></span>`;
    pista.firstChild.style.width = (v / max * 100).toFixed(1) + '%';
    const dentro = [html`<span class="cat-lab">${icono(iconoCategoria(c))}${c}</span>`, pista, html`<span class="num">${plata(v)}</span>`];
    return alTocar ? html`<button type="button" class="cat-barra" aria-pressed=${String(elegida === c)} onclick=${() => alTocar(c)}>${dentro}</button>` : html`<div class="cat-barra">${dentro}</div>`;
  })}</div>`;
}

/** Un gasto en una lista. Con conDia, dice cuándo fue. */
export function filaGasto(g, { conDia = false } = {}) {
  const sub = [
    g.nota ? g.categoria : '',
    g.clase === 'tarjeta' ? 'con ' + g.tarjeta : g.clase === 'bolsillo' ? 'del bolsillo ' + g.bolsillo : '',
    conDia ? fechaHablada(g.fecha).toLowerCase() : '',
  ].filter(Boolean).join(', ');
  return html`<button type="button" class="linea" onclick=${() => hojaEditarGasto(g.id)}>${billeteGasto(g)}<span class="linea-txt"><b>${g.nota || g.categoria}</b>${sub ? html`<span>${sub}</span>` : ''}</span><span class="linea-val">${plata(g.valor)}</span></button>`;
}

function porDias(gastos) {
  const hoy = hoyISO();
  const dias = [];
  gastos.forEach((g) => { const u = dias[dias.length - 1]; if (u && u.fecha === g.fecha) u.gastos.push(g); else dias.push({ fecha: g.fecha, gastos: [g] }); });
  return dias.map((d) => html`<div class="lista"><h3 class="dia">${fechaHablada(d.fecha, hoy)}<span class="num">${plata(suma(d.gastos, (g) => g.valor))}</span></h3>${d.gastos.map((g) => filaGasto(g))}</div>`);
}
