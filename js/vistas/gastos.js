/* Mi plata — Gastos: en qué se va la plata, venga de donde venga. Cada gasto es un billete. */
import { billeteGasto, filaDeBilletes } from '../billetes.js';
import { comoSeUsa, html, paso, titulo, vacio } from '../dom.js';
import { estado } from '../estado.js';
import { gastosDe, mesDe, totales } from '../modelo.js';
import { fechaCorta, fechaHablada, hoyISO, mayuscula, plata, plural, suma } from '../util.js';
import { hojaEditarGasto } from '../hojas/anotar.js';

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
    html`<section class="card"><div><p class="ceja">Has gastado</p><p class="grande num">${plata(t.gastado)}</p>
      <p class="ceja">${t.libreMes > 0 ? 'de los ' + plata(t.libreMes) + ' que tenías libres este mes' : 'de tu disponible este mes'}</p></div>
      ${t.libre > 0 ? html`<p class="ayuda-txt">Lo que te queda alcanza para unos <b>${plata(t.porDia)}</b> al día hasta el ${fechaCorta(mes.fin)}.</p>` : ''}</section>`,
    todos.length ? html`<section class="card">${titulo('En qué se fue', hay('tarjeta') || hay('bolsillo') ? plata(suma(deOrigen, (g) => g.valor)) : '')}
      ${hay('tarjeta') || hay('bolsillo') ? html`<div class="chips corrida" role="group" aria-label="Filtrar por origen">${ORIGENES.filter(([o]) => o === 'todos' || hay(o)).map(([o, n]) => html`<button type="button" class="chip" aria-pressed=${String(filtro.origen === o)} onclick=${() => { filtro.origen = o; repintar(); }}><span>${n}</span></button>`)}</div>` : ''}
      ${filasPorCategoria(deOrigen, (c) => { filtro.categoria = filtro.categoria === c ? '' : c; repintar(); }, filtro.categoria)}
      <p class="ayuda-txt">Cada billete es un gasto. ${losChiquitos(deOrigen)}</p></section>` : '',
    html`<section class="card">${filtro.categoria ? titulo(filtro.categoria, html`<button type="button" class="link" onclick=${() => { filtro.categoria = ''; repintar(); }}>Ver todos</button>`) : ''}
      ${visibles.length ? html`<div class="dias">${porDias(visibles)}</div>` : vacio('Todavía no has anotado gastos este mes. Toca «Gasté» y queda aquí.')}</section>`,
    comoSeUsa([
      paso`Toca ${'Gasté'}: escribe cuánto, toca en qué fue y listo.`,
      paso`El color es el del billete más grande que cabe en ese gasto: azul y café son los chiquitos; morado y verde, los grandes.`,
      paso`En ${'¿Con qué pagaste?'} escoge si salió de tu disponible, de un bolsillo o de la tarjeta de crédito.`,
      paso`Lo que compras con la tarjeta no baja tu libre de hoy: suma a tu deuda y lo pagas después.`,
      paso`Si alguien te va a devolver esa plata, prende ${'Alguien me lo devuelve'} y queda en Entradas.`,
      paso`Los pagos de tu lista (arriendo, celular…) no van aquí: márcalos en ${'Pagos'}.`,
    ]),
  ];
}

/** Los gastos hormiga: de menos de 10.000, los azules y los cafés. */
function losChiquitos(gastos) {
  const chicos = gastos.filter((g) => g.valor < 10000);
  if (chicos.length < 3) return 'Toca una categoría para ver solo esos.';
  return ['Los ' + chicos.length + ' chiquitos, azules y cafés, ya suman ', html`<b>${plata(suma(chicos, (g) => g.valor))}</b>`, '.'];
}

/** Una fila por categoría con sus gastos en billetes. Con alTocar, sirve de filtro. */
export function filasPorCategoria(gastos, alTocar, elegida) {
  const cats = [...new Set(gastos.map((g) => g.categoria))].map((c) => { const suyos = gastos.filter((g) => g.categoria === c).sort((a, b) => b.valor - a.valor); return { c, suyos, total: suma(suyos, (g) => g.valor) }; }).sort((a, b) => b.total - a.total);
  return html`<div class="cat-filas">${cats.map(({ c, suyos, total }) => {
    const dentro = [html`<span class="cat-lab">${c}</span>`, filaDeBilletes(suyos), html`<span class="num">${plata(total)}</span>`];
    return alTocar ? html`<button type="button" class="cat-fila" aria-pressed=${String(elegida === c)} aria-label=${c + ': ' + plata(total) + ' en ' + plural(suyos.length, 'gasto', 'gastos')} onclick=${() => alTocar(c)}>${dentro}</button>` : html`<div class="cat-fila">${dentro}</div>`;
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
  return dias.map((d) => html`<div class="lista"><h3 class="dia">${mayuscula(fechaHablada(d.fecha, hoy))}<span class="num">${plata(suma(d.gastos, (g) => g.valor))}</span></h3>${d.gastos.map((g) => filaGasto(g))}</div>`);
}
