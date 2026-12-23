/* Mi plata — los gastos por dentro: por categoría y por semana, para ver cuándo, en qué y por qué. */
import { pasoHoja } from '../avisos.js';
import { billeteGasto, filaDeBilletes } from '../billetes.js';
import { html, poner, vacio } from '../dom.js';
import { estado } from '../estado.js';
import { icono } from '../iconos.js';
import { enSemana, gastosDe, mesDe, semaforosDe, semanaDe, totales, tuSemana } from '../modelo.js';
import { comparacion, fraseTope, semaforito, semaforoGrande } from '../semaforos.js';
import { billeteDe, diaCorto, diaDe, diasEntre, fechaCorta, fechaHablada, hoyISO, mayuscula, plata, plataCorta, plataOculta, plural, rango, redondo, suma, sumarDias } from '../util.js';
import { hojaEditarGasto } from './anotar.js';
import { hojaTope } from './topes.js';

/** Un gasto en una lista. Con conDia, dice cuándo fue. */
export function filaGasto(g, { conDia = false } = {}) {
  const sub = [
    g.nota ? g.categoria : '',
    g.clase === 'tarjeta' ? 'con ' + g.tarjeta : g.clase === 'bolsillo' ? 'del bolsillo ' + g.bolsillo : '',
    conDia ? fechaHablada(g.fecha).toLowerCase() : '',
  ].filter(Boolean).join(', ');
  return html`<button type="button" class="linea" onclick=${() => hojaEditarGasto(g.id)}>${billeteGasto(g)}<span class="linea-txt"><b>${g.nota || g.categoria}</b>${sub ? html`<span>${sub}</span>` : ''}</span><span class="linea-val">${plata(g.valor)}</span></button>`;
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

/** Tocar una categoría: cómo va en el mes, su tope y sus gastos. */
export function hojaCategoria(c) {
  const mes = mesDe(estado);
  const gastos = gastosDe(estado, mes).filter((g) => g.categoria === c);
  const x = semaforosDe(estado, mes).find((y) => y.categoria === c);
  pasoHoja(c, html`<div class="pila">
    <div class="con-luz"><div><p class="ceja">Este mes has gastado</p><p class="medio num">${plata(suma(gastos, (g) => g.valor))}</p>${x ? html`<p class="ceja">de un tope de ${plata(x.tope)}</p>` : ''}</div>${semaforoGrande(x ? x.color : 'apagado')}</div>
    ${x ? html`<div class="bloque"><b>${fraseTope(x)}</b>${comparacion(x, 'del tope')}</div>` : ''}
    <button type="button" class=${'btn' + (x ? ' sec' : '')} onclick=${() => hojaTope(c)}>${x ? 'Cambiar el tope' : 'Ponerle un tope'}</button>
    ${gastos.length ? html`<div class="lista">${gastos.map((g) => filaGasto(g, { conDia: true }))}</div>` : vacio('Este mes no has gastado en esto.')}</div>`);
}

/* ---------- Tu semana ---------- */
/** Cuándo gastaste, en qué y para cuánto te alcanza. Se puede ir a las semanas anteriores del mes. */
export function hojaSemana() {
  const caja = html`<div class="pila tu-semana"></div>`;
  const ver = (dia, elegido) => poner(caja, ...unaSemana(dia, elegido, ver));
  ver(hoyISO());
  pasoHoja('Tu semana', caja);
}
function unaSemana(dia, elegido, ver) {
  const mes = mesDe(estado);
  const hoy = hoyISO();
  const w = tuSemana(mes, dia);
  const esta = enSemana(mes, w, hoy);
  const gastos = gastosDe(estado, mes).filter((g) => enSemana(mes, w, g.fecha));
  const aparte = suma(gastos.filter((g) => g.clase !== 'libre'), (g) => g.valor);
  const suyos = elegido && gastos.filter((g) => g.fecha === elegido);
  const hace = Math.round(diasEntre(w.lunes, semanaDe(mes, hoy).lunes) / 7);
  const flecha = (ico, nombre, hay, a) => html`<button type="button" class="ico-btn" aria-label=${nombre} disabled=${!hay} onclick=${() => ver(a)}>${icono(ico)}</button>`;
  return [
    html`<div class="semanas">${flecha('volver', 'La semana anterior', w.desde > mes.inicio, sumarDias(w.desde, -1))}
      <p><b>${esta ? 'Esta semana' : hace === 1 ? 'La semana pasada' : 'Hace ' + hace + ' semanas'}</b><span>${rango(w.desde, w.hasta)}</span></p>
      ${flecha('siguiente', 'La semana siguiente', !esta, sumarDias(w.hasta, 1))}</div>`,
    html`<div><p class="ceja">${esta ? 'Has gastado' : 'Gastaste'}</p><p class="medio num">${plata(w.gastado)}</p>${aparte > 0 ? html`<p class="ayuda-txt">y <b>${plata(aparte)}</b> más con la tarjeta y los bolsillos, que no tocan tu libre.</p>` : ''}</div>`,
    columnas(w, gastos, elegido, (d) => ver(dia, d === elegido ? null : d)),
    !gastos.length ? vacio(esta ? 'Todavía no has gastado nada esta semana.' : 'Esa semana no gastaste nada.')
      : elegido ? html`<div class="lista"><h3 class="dia">${mayuscula(fechaHablada(elegido, hoy))}<span class="num">${plata(suma(suyos, (g) => g.valor))}</span></h3>${suyos.map((g) => filaGasto(g))}</div>`
        : html`<div><p class="ayuda-txt">Toca un día para ver qué fue.</p>${filasPorCategoria(gastos, [], hojaCategoria)}</div>`,
    esta ? referencia(mes, w) : '',
  ];
}

/** Un día por columna, con sus gastos como billetes: mientras más alto, más gastaste. */
function columnas(w, gastos, elegido, alTocar) {
  const hoy = hoyISO();
  const dias = Array.from({ length: 7 }, (_, i) => { const fecha = sumarDias(w.lunes, i); const suyos = gastos.filter((g) => g.fecha === fecha); return { fecha, suyos, total: suma(suyos, (g) => g.valor) }; });
  const max = Math.max(1, ...dias.map((d) => d.total));
  return html`<div class=${'columnas' + (gastos.length ? '' : ' vacias')}>${dias.map(({ fecha, suyos, total }) => html`
    <button type="button" class=${'columna' + (fecha === hoy ? ' hoy-dia' : '')} aria-pressed=${String(fecha === elegido)} disabled=${!total} aria-label=${fechaHablada(fecha, hoy) + ': ' + (total ? plata(total) + ' en ' + plural(suyos.length, 'gasto', 'gastos') : 'nada')} onclick=${() => alTocar(fecha)}>
      <span class="columna-val num">${total ? plataCorta(total) : ''}</span>
      <span class="columna-billetes">${suyos.map((g) => { const b = html`<i data-n=${billeteDe(plataOculta() ? 0 : g.valor)}></i>`; b.style.height = (plataOculta() ? 100 / suyos.length : g.valor / max * 100).toFixed(1) + '%'; return b; })}</span>
      <span class="columna-dia">${diaCorto(fecha)}<b>${diaDe(fecha)}</b></span></button>`)}</div>`;
}

/** Para cuánto te alcanza, solo como referencia. */
function referencia(mes, w) {
  const { libre } = totales(mes);
  if (!(libre > 0)) return '';
  if (!w.alcanza) return html`<div class="bloque"><b>Te quedan ${plata(libre)} hasta el ${fechaCorta(mes.fin)}</b><p class="ayuda-txt">Es la última semana del mes. Si te llega plata extra, anótala y sube sola.</p></div>`;
  return html`<div class="bloque"><b>Te alcanza para unos ${plata(redondo(w.alcanza))} por semana</b>
    <p class="ayuda-txt">Son los ${plata(w.tenias)} libres ${w.gastado ? 'con los que empezaste la semana' : 'que tienes'}, repartidos en lo que falta del mes. Es una referencia: una semana gastas más y otra menos. Si te llega plata extra, sube sola.</p></div>`;
}
