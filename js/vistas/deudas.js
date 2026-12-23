/* Mi plata — Deudas: cuánto debes, cuándo se paga y qué se cobra solo. */
import { barra, comoSeUsa, html, paso, titulo, vacio, volverA } from '../dom.js';
import { estado } from '../estado.js';
import { icono } from '../iconos.js';
import { infoDeuda, pagosDe } from '../modelo.js';
import { fechaConAnio, fechaCorta, fechaHablada, plata, plural, suma } from '../util.js';
import { hojaGasto } from '../hojas/anotar.js';
import { movimientos } from '../hojas/comunes.js';
import { hojaAbono, hojaCobro, hojaDeuda, hojaNuevaDeuda, quitarMovimiento } from '../hojas/deudas.js';

export function vistaDeudas() {
  const todas = estado.deudas.map((d) => ({ d, i: infoDeuda(estado, d) }));
  const activas = todas.filter((x) => x.i.saldo > 0 || x.d.clase === 'tarjeta');
  const pagadas = todas.filter((x) => !activas.includes(x));
  return [
    volverA('Deudas'),
    html`<section class="card"><div><p class="ceja">Debes en total</p><p class="grande num">${plata(suma(todas, (x) => Math.max(0, x.i.saldo)))}</p></div>
      ${todas.length ? '' : vacio('Agrega lo que debes y mira cómo baja con cada pago.')}
      <button type="button" class="link" onclick=${hojaNuevaDeuda}>${icono('sumar')}Agregar una deuda</button></section>`,
    ...activas.map(({ d, i }) => tarjeta(d, i)),
    pagadas.length ? html`<details class="card"><summary>Ya pagadas (${pagadas.length})</summary><div class="lista">${pagadas.map(({ d }) => html`<button type="button" class="linea sin-ico" onclick=${() => hojaDeuda(d.id)}><span class="linea-txt"><b>${d.nombre}</b></span>${icono('siguiente', 'chev')}</button>`)}</div></details>` : '',
    comoSeUsa([
      paso`Cuando compres con la tarjeta, toca ${'Compré algo'}. Suma a lo que debes, no a tus gastos de hoy.`,
      paso`Cuando la pagues, toca ${'Pagué'}. Baja la deuda y sale de tu disponible o del bolsillo.`,
      paso`El ${'extracto'} es lo que debías el día de corte. Pagándolo completo antes de la fecha no hay intereses. Lo que compras después va para el siguiente.`,
      paso`Si el gimnasio o una suscripción se cobran solos en la tarjeta, agrégalos en ${'Se cobran solos'} y te aviso el día que toca.`,
      paso`Si no cuadra con el banco, toca ${'Editar'} y escribe cuánto debes hoy.`,
    ]),
  ];
}

function tarjeta(d, i) {
  const esTC = d.clase === 'tarjeta';
  const e = i.extracto;
  const saldo = Math.max(0, i.saldo);
  const bloque = (nombre, valor, detalle, ojo) => html`<div class="bloque"><div class="card-head"><b>${nombre}</b><b class="num">${plata(valor)}</b></div><p class=${'ayuda-txt' + (ojo ? ' ojo' : '')}>${detalle}</p></div>`;
  return html`<section class="card" data-deuda=${d.id}>
    <div class="card-head fija"><h3><span class="linea-ico deuda">${icono(esTC ? 'tarjeta' : d.clase === 'cuotas' ? 'calendario' : 'recibir')}</span>${d.nombre}</h3><button type="button" class="pill suave" onclick=${() => hojaDeuda(d.id)}>Editar</button></div>
    <div><p class="ceja">${saldo > 0 ? 'Debes hoy' : 'No debes nada'}</p><p class="medio num">${plata(saldo)}</p></div>
    ${esTC && e && e.conocido && saldo > 0 ? [
      e.porPagar > 0 ? bloque('Extracto del ' + fechaCorta(e.corte), e.porPagar, e.vencido ? 'Era hasta el ' + fechaCorta(e.fechaPago) + '. Págalo cuanto antes.' : 'Págalo antes del ' + fechaCorta(e.fechaPago) + ' para no pagar intereses.', e.vencido)
        : html`<p class="linea-ok">${icono('listo')}El extracto del ${fechaCorta(e.corte)} ya está pago</p>`,
      e.nuevas > 0 ? bloque('Compras nuevas', e.nuevas, 'Van al extracto del ' + fechaCorta(e.proximoCorte) + ': se pagan ~' + fechaCorta(e.fechaPagoNuevas) + '.') : '',
    ] : ''}
    ${esTC && !e ? html`<button type="button" class="link" onclick=${() => hojaDeuda(d.id)}>${icono('calendario')}Pon el día de corte y de pago para ver tu extracto</button>` : ''}
    ${!esTC && i.total > 0 ? [barra([[i.pagado, 'c-deuda', 'Pagado']], i.total), html`<p class="ayuda-txt">Has pagado ${plata(i.pagado)}.${i.cuotasFaltan ? ' Te faltan ' + plural(i.cuotasFaltan, 'cuota', 'cuotas') + ' de ' + plata(d.cuota) + '.' : ''}${i.proximoPago ? ' Próximo pago: ' + fechaCorta(i.proximoPago) + '.' : ''}</p>`] : ''}
    ${i.enBolsillo > 0 ? html`<p class="ayuda-txt">Tienes <b>${plata(i.enBolsillo)}</b> en bolsillos para pagarla. Te faltan <b>${plata(Math.max(0, saldo - i.enBolsillo))}</b>.</p>` : ''}
    ${i.interes ? html`<p class="ayuda-txt">Si no la pagas completa son unos ${plata(i.interes)} de intereses al mes.</p>` : ''}
    ${d.nota ? html`<p class="ayuda-txt">${d.nota}</p>` : ''}
    <div class="btns">${esTC ? html`<button type="button" class="btn sec sm" onclick=${() => hojaGasto({ con: 'd:' + d.id })}>Compré algo</button>` : ''}${saldo > 0 ? html`<button type="button" class="btn sm" onclick=${() => hojaAbono(d.id)}>Pagué</button>` : ''}</div>
    ${esTC ? cobros(d) : ''}
    ${historial(d, i)}</section>`;
}

function cobros(d) {
  return html`<div class="pila">${titulo('Se cobran solos cada mes', d.cobros.length ? plata(suma(d.cobros, (c) => c.valor)) : '')}
    ${d.cobros.length ? html`<div class="lista">${d.cobros.slice().sort((a, b) => a.dia - b.dia).map((c) => html`<button type="button" class="linea" onclick=${() => hojaCobro(d.id, c.id)}><span class="linea-ico">${icono('suscripcion')}</span><span class="linea-txt"><b>${c.nombre}</b><span>El ${c.dia} de cada mes</span></span><span class="linea-val">${plata(c.valor)}</span></button>`)}</div>` : ''}
    <button type="button" class="link" onclick=${() => hojaCobro(d.id)}>${icono('sumar')}Agregar una suscripción</button></div>`;
}

const QUE = { pago: 'Pago', cargo: 'Compra', ajuste: 'Ajuste' };
function historial(d, i) {
  const movs = d.movs.map((m, n) => {
    const sube = m.tipo === 'cargo' || (m.tipo === 'ajuste' && m.valor > 0);
    return { fecha: m.fecha, n, titulo: m.nota || QUE[m.tipo], detalle: fechaHablada(m.fecha) + (m.nota ? ' · ' + QUE[m.tipo].toLowerCase() : ''), valor: (sube ? '+' : '−') + plata(Math.abs(m.valor)), tono: sube ? 'mas' : 'menos', quitar: () => quitarMovimiento(d.id, m.id) };
  });
  i.vinculados.forEach(({ it }) => pagosDe(it).forEach((p, n) => movs.push({ fecha: p.fecha, n: 1000 + n, titulo: it.nombre, detalle: fechaHablada(p.fecha) + ' · desde Pagos', valor: '−' + plata(p.valor), tono: 'menos' })));
  movs.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || b.n - a.n);
  movs.push({ titulo: 'Lo que debías al agregarla', detalle: d.fechaInicial ? fechaConAnio(d.fechaInicial) : '', valor: plata(d.saldoInicial) });
  return html`<details class="plegable" data-plegable=${'d:' + d.id}><summary>Movimientos (${movs.length})${icono('siguiente')}</summary>${movimientos(movs)}</details>`;
}
