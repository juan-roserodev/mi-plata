/* Mi plata — Pagos y Bolsillos: qué falta pagar y dónde está guardada la plata. */
import { barra, comoSeUsa, html, paso, titulo, vacio } from '../dom.js';
import { estado } from '../estado.js';
import { icono } from '../iconos.js';
import { bolsillosDe, deudaDe, enBolsilloDe, mesDe, metaDe, nombreBolsillo, pagadoDe, porSepararDe, totales } from '../modelo.js';
import { fechaHablada, plata, plural, suma } from '../util.js';
import { hojaMeter, hojaNuevoBolsillo, hojaSacar } from '../hojas/bolsillos.js';
import { hojaGuardar, hojaNuevoPago, hojaPagar, hojaPago } from '../hojas/pagos.js';

const orden = (a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0);
const segmento = (activo) => html`<div class="segmento" role="group" aria-label="Pagos o bolsillos">
  <button type="button" aria-pressed=${String(activo === 'pagos')} data-go="pagos">Por pagar</button>
  <button type="button" aria-pressed=${String(activo === 'bolsillos')} data-go="bolsillos">Bolsillos</button></div>`;

export function vistaPagos() {
  const mes = mesDe(estado);
  const t = totales(mes);
  const sale = mes.items.filter((i) => i.tipo === 'sale' && !i.pasado && i.valor > 0);
  const pend = sale.filter((i) => !i.hecho).sort(orden);
  const faltan = pend.filter((i) => porSepararDe(i) > 0);
  const listos = pend.filter((i) => porSepararDe(i) <= 0 && !i.apartado);
  const hechos = sale.filter((i) => i.hecho).sort((a, b) => String(b.fecha_hecho || '').localeCompare(String(a.fecha_hecho || '')) || orden(a, b));
  return [
    segmento('pagos'),
    html`<section class="card"><div><p class="ceja">Te falta pagar</p><p class="grande num">${plata(t.porPagar)}</p></div>
      ${barra([[t.pagado, 'c-cuenta', 'Pagado'], [t.bolsillos, 'c-bolsillo', 'En bolsillos']], t.sale)}
      <p class="leyenda"><span><i class="punto c-cuenta"></i>Pagado <b>${plata(t.pagado)}</b></span><span><i class="punto c-bolsillo"></i>En bolsillos <b>${plata(t.bolsillos)}</b></span></p>
      ${sale.length && t.porPagar === 0 ? html`<p class="linea-ok">${icono('listo')}${t.bolsillos ? 'Todo lo del mes está pagado o guardado' : 'Pagaste todo lo del mes'}</p>` : ''}</section>`,
    html`<section class="card">${titulo('Por pagar', faltan.length ? plural(faltan.length, 'pago', 'pagos') : '')}
      ${faltan.length ? html`<ul class="lista">${faltan.map(filaPago)}</ul>` : vacio(sale.length ? 'No te falta nada por pagar ni por guardar.' : 'Todavía no tienes pagos este mes.')}
      <button type="button" class="link" onclick=${hojaNuevoPago}>${icono('sumar')}Agregar un pago</button></section>`,
    listos.length ? html`<section class="card">${titulo('Listos en bolsillos', plata(suma(listos, enBolsilloDe)))}<p class="ayuda-txt">Ya tienes la plata guardada. Cuando los pagues, toca «Pagué».</p><ul class="lista">${listos.map(filaPago)}</ul></section>` : '',
    hechos.length ? html`<details class="card"><summary>Ya pagaste (${hechos.length}) · ${plata(suma(hechos, (i) => i.valor))}</summary><ul class="lista">${hechos.map(filaHecha)}</ul></details>` : '',
    comoSeUsa([
      paso`Cuando pagues algo, toca ${'Pagué'}. Te pregunto cuánto fue: si pagaste solo una parte, escribe esa parte.`,
      paso`Si guardaste la plata pero aún no pagas, toca ${'Bolsillo'}. Sale de tu disponible y queda reservada para ese pago.`,
      paso`Si te pasaste de guardar o la usaste para otra cosa, ve a ${'Bolsillos'} y toca ${'Sacar'}.`,
      paso`Toca el nombre de un pago para cambiar el valor, hacerle descuentos, decir a qué deuda abona o quitarlo.`,
      paso`Tu ${'libre'} no cambia cuando pagas: esas cuentas ya estaban descontadas.`,
    ]),
  ];
}

function filaPago(it) {
  const enB = enBolsilloDe(it);
  const pagado = pagadoDe(it);
  const falta = porSepararDe(it);
  const parcial = enB > 0 || pagado > 0;
  const nb = nombreBolsillo(it);
  const detalle = [
    pagado > 0 ? 'Pagaste ' + plata(pagado) : '',
    enB > 0 ? 'tienes ' + plata(enB) + ' en el bolsillo ' + nb : '',
  ].filter(Boolean).join(' y ');
  const nota = [parcial ? (detalle[0].toUpperCase() + detalle.slice(1)) + ' de ' + plata(it.valor) : '', it.descuentos ? plata(it.base) + ' menos ' + it.descuentos.map((x) => x.nombre.toLowerCase()).join(', ') : '', it.vieneDe ? 'Viene de ' + it.vieneDe : '', it.nota].filter(Boolean).join('. ');
  const deuda = deudaDe(estado, it.deudaId);
  const meta = metaDe(estado, it.metaId);
  return html`<li class="fila" data-id=${it.id}>
    <button type="button" class="fila-info" onclick=${() => hojaPago(it.id)} aria-label=${'Cambiar ' + it.nombre}>
      <span class="fila-nombre">${it.nombre}</span>
      <span class="fila-valor">${falta > 0 ? (parcial ? 'Faltan ' : '') + plata(falta) : plata(enB) + ' en el bolsillo'}</span>
      ${parcial ? barra([[pagado, 'c-cuenta', 'Pagado'], [enB, 'c-bolsillo', 'En bolsillo']], it.valor, 'fina') : ''}
      ${nota ? html`<span class="fila-nota">${nota}</span>` : ''}
      ${deuda ? html`<span><span class="etiqueta deuda">${it.auto === 'saldo' ? 'Todo lo que debes, cambia solo' : it.auto === 'extracto' ? 'El extracto, cambia solo' : 'Abona a ' + deuda.nombre}</span></span>` : meta ? html`<span><span class="etiqueta ahorro">Va a ${meta.nombre}</span></span>` : ''}
    </button>
    <span class="fila-acc">
      ${falta > 0 ? html`<button type="button" class="pill bolsillo" onclick=${() => hojaGuardar(it.id)} aria-label=${'Guardar en un bolsillo para ' + it.nombre}>Bolsillo</button>` : ''}
      <button type="button" class="pill" onclick=${() => hojaPagar(it.id)} aria-label=${'Pagué ' + it.nombre}>${icono('listo')}Pagué</button>
    </span></li>`;
}
const filaHecha = (it) => html`<li class="fila hecha"><button type="button" class="fila-info" onclick=${() => hojaPago(it.id)}>
  <span class="fila-nombre">${it.nombre}</span><span class="fila-nota">${[it.fecha_hecho ? fechaHablada(it.fecha_hecho) : '', it.parcial ? 'una parte; lo demás pasó al otro mes' : ''].filter(Boolean).join(' · ')}</span></button><span class="linea-val">${plata(it.valor)}</span></li>`;

/* ---------- Bolsillos ---------- */
export function vistaBolsillos() {
  const mes = mesDe(estado);
  const t = totales(mes);
  const bs = bolsillosDe(mes);
  return [
    segmento('bolsillos'),
    html`<section class="card"><div><p class="ceja">Guardado en bolsillos</p><p class="grande num">${plata(t.bolsillos)}</p></div>
      <dl class="recibo"><div><dt>Disponible</dt><dd>${plata(t.cuenta)}</dd></div><div><dt>En bolsillos</dt><dd>${plata(t.bolsillos)}</dd></div><div class="total"><dt>Total en tu cuenta</dt><dd>${plata(t.enTotal)}</dd></div></dl></section>`,
    ...bs.map(tarjetaBolsillo),
    html`<section class="card">${bs.length ? '' : vacio('Todavía no tienes plata en bolsillos. En Pagos toca «Bolsillo» para guardar la de una cuenta, o abre uno para otra cosa.')}<button type="button" class="link" onclick=${() => hojaNuevoBolsillo()}>${icono('sumar')}Bolsillo nuevo</button></section>`,
    comoSeUsa([
      paso`Aquí ves los mismos bolsillos de tu banco. Si mueves plata allá, anótalo aquí para que cuadre.`,
      paso`${'Meter'}: sale de tu disponible o de otro bolsillo.`,
      paso`${'Sacar'}: te pregunto para dónde fue. Si era para lo que la guardaste, tu libre no cambia. Si la usaste en otra cosa, queda como gasto y te recuerdo reponerla.`,
      paso`Si metes más de lo que el bolsillo necesita, lo que sobra queda ${'apartado'}: no cuenta en tu libre hasta que lo saques.`,
    ]),
  ];
}

function tarjetaBolsillo(b) {
  const meta = b.total + b.falta;
  const pagos = b.items.filter((i) => !i.apartado);
  const apartado = suma(b.items.filter((i) => i.apartado), enBolsilloDe);
  return html`<section class="card" data-bolsillo=${b.nombre}><div class="card-head fija"><h3><span class="linea-ico bolsillo">${icono('bolsillo')}</span>${b.nombre}</h3><b class="num">${plata(b.total)}</b></div>
    ${b.falta > 0 ? barra([[b.total, 'c-bolsillo', 'Guardado']], meta, 'fina') : ''}
    <p class="ayuda-txt">${pagos.length ? 'Para: ' + pagos.map((i) => i.nombre + (pagos.length > 1 ? ' (' + plata(enBolsilloDe(i)) + ')' : '')).join(', ') + '. ' : ''}${b.falta > 0 ? html`Le faltan <b>${plata(b.falta)}</b>.` : pagos.length ? 'Está completo.' : ''}${apartado ? ' Tiene ' + plata(apartado) + ' apartados.' : ''}</p>
    <div class="btns"><button type="button" class="btn sec sm" onclick=${() => hojaMeter(b.nombre)}>Meter</button>${b.total > 0 ? html`<button type="button" class="btn sec sm" onclick=${() => hojaSacar(b.nombre)}>Sacar</button>` : ''}</div></section>`;
}
