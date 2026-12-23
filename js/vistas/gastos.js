/* Mi plata — Gastos: en qué se va la plata, venga de donde venga. Cada gasto es un billete y cada
   categoría con tope tiene su semáforo. */
import { pasoHoja } from '../avisos.js';
import { billeteGasto, filaDeBilletes } from '../billetes.js';
import { comoSeUsa, html, paso, titulo, vacio } from '../dom.js';
import { estado } from '../estado.js';
import { gastosDe, mesDe, semaforoDelMes, semaforosDe, totales } from '../modelo.js';
import { comparacion, fraseTope, leyenda, semaforito, semaforoGrande } from '../semaforos.js';
import { fechaHablada, hoyISO, mayuscula, plata, suma } from '../util.js';
import { hojaEditarGasto } from '../hojas/anotar.js';
import { hojaComoVas, hojaElegirTope, hojaTope } from '../hojas/topes.js';

let origen = 'todos';
const ORIGENES = [['todos', 'Todos'], ['libre', 'Disponible'], ['tarjeta', 'Tarjeta'], ['bolsillo', 'Bolsillos']];

export function vistaGastos() {
  const mes = mesDe(estado);
  const t = totales(mes);
  const luces = semaforosDe(estado);
  const todos = gastosDe(estado, mes);
  const hay = (o) => todos.some((g) => g.clase === o);
  if (origen !== 'todos' && !hay(origen)) origen = 'todos';
  const visibles = todos.filter((g) => origen === 'todos' || g.clase === origen);
  const aparte = suma(todos.filter((g) => g.clase !== 'libre'), (g) => g.valor);
  const escoger = (o) => { origen = o; document.dispatchEvent(new CustomEvent('pintar')); };
  return [
    html`<section class="con-luz"><div><p class="ceja">Has gastado</p><p class="grande num">${plata(t.gastado)}</p>
      <p class="ceja">${t.libreMes > 0 ? 'de ' + plata(t.libreMes) + ' libres' : 'de tu disponible este mes'}</p></div>
      ${t.libreMes > 0 ? html`<button type="button" class="sin-borde" onclick=${hojaComoVas}>${semaforoGrande(semaforoDelMes(mes).color)}</button>` : ''}</section>`,
    luces.length ? '' : html`<section class="card nota">${titulo('Ponle un tope a lo que más gastas')}${leyenda()}<button type="button" class="btn sm" onclick=${hojaElegirTope}>Poner un tope</button></section>`,
    todos.length || luces.length ? html`<section class="card">${titulo('En qué se fue', luces.length ? html`<button type="button" class="link" onclick=${hojaElegirTope}>Poner otro tope</button>` : '')}
      ${filasPorCategoria(todos, luces, hojaCategoria)}
      <p class="ayuda-txt">${aparte > 0 ? ['También cuenta ', html`<b>${plata(aparte)}</b>`, ' de la tarjeta y los bolsillos, que no tocan tu libre. '] : ''}${losChiquitos(todos)}</p></section>` : '',
    html`<section class="card">${todos.length && luces.length + todos.length > 3 ? titulo('Uno por uno') : ''}
      ${hay('tarjeta') || hay('bolsillo') ? html`<div class="chips corrida" role="group" aria-label="Con qué pagaste">${ORIGENES.filter(([o]) => o === 'todos' || hay(o)).map(([o, n]) => html`<button type="button" class="chip" aria-pressed=${String(origen === o)} onclick=${() => escoger(o)}><span>${n}</span></button>`)}</div>` : ''}
      ${visibles.length ? html`<div class="dias">${porDias(visibles)}</div>` : vacio('Todavía no has anotado gastos este mes. Toca «Gasté» y queda aquí.')}</section>`,
    comoSeUsa([
      paso`Toca ${'Gasté'}: escribe cuánto, toca en qué fue y listo.`,
      paso`Toca una categoría para ver sus gastos y ponerle un ${'tope'}: lo máximo que quieres gastar en eso al mes.`,
      paso`El semáforo te dice cómo vas. ${'Verde'}: vas bien. ${'Amarillo'}: a este paso no te alcanza para todo el mes. ${'Rojo'}: te pasaste.`,
      paso`Cada gasto es un billete y su color dice el tamaño: azul y café son los chiquitos; morado y verde, los grandes.`,
      paso`Lo que compras con la tarjeta no baja tu libre de hoy: suma a tu deuda y lo pagas después.`,
      paso`Si alguien te va a devolver esa plata, prende ${'Alguien me lo devuelve'} y queda en Entradas.`,
      paso`Los pagos de tu lista (arriendo, celular…) no van aquí: márcalos en ${'Pagos'}.`,
    ]),
  ];
}

/** Los gastos hormiga: de menos de 10.000, los azules y los cafés. */
function losChiquitos(gastos) {
  const chicos = gastos.filter((g) => g.valor < 10000);
  return chicos.length < 3 ? '' : ['Los ' + chicos.length + ' gastos chiquitos, azules y cafés, ya suman ', html`<b>${plata(suma(chicos, (g) => g.valor))}</b>`, '.'];
}

/** Una fila por categoría: su semáforo, sus gastos en billetes y cuánto va. Con alTocar, abre el detalle.
    luces: los semáforos de semaforosDe(); una categoría sin tope sale con el semáforo apagado. */
export function filasPorCategoria(gastos, luces, alTocar) {
  const filas = [...new Set([...gastos, ...luces].map((x) => x.categoria))].map((c) => {
    const suyos = gastos.filter((g) => g.categoria === c).sort((a, b) => b.valor - a.valor);
    return { c, suyos, total: suma(suyos, (g) => g.valor), luz: luces.find((x) => x.categoria === c) };
  }).sort((a, b) => b.total - a.total || (b.luz ? b.luz.tope : 0) - (a.luz ? a.luz.tope : 0));
  return html`<div class=${'cat-filas' + (luces.length ? '' : ' sin-luces')}>${filas.map(({ c, suyos, total, luz }) => {
    const dentro = [luces.length ? semaforito(luz ? luz.color : 'apagado') : '', html`<span class="cat-lab">${c}</span>`, filaDeBilletes(suyos), html`<span class="cat-val num">${plata(total)}</span>`,
      ...(luces.length ? [html`<span class="cat-nota">${luz ? fraseTope(luz) : 'Sin tope'}</span>`, luz ? html`<span class="cat-tope num">de ${plata(luz.tope)}</span>` : ''] : [])];
    return alTocar ? html`<button type="button" class="cat-fila" data-categoria=${c} onclick=${() => alTocar(c)}>${dentro}</button>` : html`<div class="cat-fila">${dentro}</div>`;
  })}</div>`;
}

/** Tocar una categoría: cómo va, su tope y sus gastos. */
function hojaCategoria(c) {
  const mes = mesDe(estado);
  const gastos = gastosDe(estado, mes).filter((g) => g.categoria === c);
  const x = semaforosDe(estado, mes).find((y) => y.categoria === c);
  const total = suma(gastos, (g) => g.valor);
  pasoHoja(c, html`<div class="pila">
    <div class="con-luz"><div><p class="ceja">Has gastado</p><p class="medio num">${plata(total)}</p><p class="ceja">${x ? 'de un tope de ' + plata(x.tope) : 'este mes'}</p></div>${semaforoGrande(x ? x.color : 'apagado')}</div>
    ${x ? html`<div class="bloque"><b>${fraseTope(x)}</b>${comparacion(x, 'del tope')}</div>` : ''}
    <button type="button" class=${'btn' + (x ? ' sec' : '')} onclick=${() => hojaTope(c)}>${x ? 'Cambiar el tope' : 'Ponerle un tope'}</button>
    ${gastos.length ? html`<div class="lista">${gastos.map((g) => filaGasto(g, { conDia: true }))}</div>` : vacio('Este mes no has gastado en esto.')}</div>`);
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
