/* Mi plata — Entradas: lo que ya te llegó y lo que falta. */
import { barra, comoSeUsa, html, paso, titulo, vacio } from '../dom.js';
import { estado } from '../estado.js';
import { icono } from '../iconos.js';
import { mesDe, porRecibirDe, recibidoDe, totales } from '../modelo.js';
import { fechaHablada, plata, plural, suma } from '../util.js';
import { hojaEntrada, hojaNuevaEntrada, hojaRecibida, hojaRecibir } from '../hojas/entradas.js';

export function vistaEntradas() {
  const mes = mesDe(estado);
  const t = totales(mes);
  const entra = mes.items.filter((i) => i.tipo === 'entra' && !i.pasado && i.valor > 0);
  const pend = entra.filter((i) => !i.hecho).sort((a, b) => a.orden - b.orden);
  const hechas = entra.filter((i) => i.hecho).sort((a, b) => String(b.fecha_hecho || '').localeCompare(String(a.fecha_hecho || '')) || a.orden - b.orden);
  return [
    html`<section class="card"><div><p class="ceja">Te falta recibir</p><p class="grande num">${plata(t.porRecibir)}</p></div>
      ${barra([[t.recibido, 'c-libre', 'Recibido']], t.entra)}
      <p class="ayuda-txt">Ya te llegaron <b>${plata(t.recibido)}</b> de ${plata(t.entra)}.</p></section>`,
    html`<section class="card">${titulo('Por recibir', pend.length ? plural(pend.length, 'pendiente', 'pendientes') : '')}
      ${pend.length ? html`<ul class="lista">${pend.map(fila)}</ul>` : vacio(entra.length ? 'Ya te llegó todo lo que esperabas.' : 'Anota tu salario, lo que te deben o cualquier plata que vayas a recibir.')}
      <button type="button" class="link" onclick=${hojaNuevaEntrada}>${icono('sumar')}Agregar algo que voy a recibir</button>
      <button type="button" class="link" onclick=${() => hojaRecibida()}>${icono('recibir')}Me llegó plata que no estaba en la lista</button></section>`,
    hechas.length ? html`<details class="card"><summary>Ya te llegó (${hechas.length}) · ${plata(suma(hechas, (i) => i.valor))}</summary><ul class="lista">${hechas.map((i) => html`<li class="fila hecha"><button type="button" class="fila-info" onclick=${() => hojaEntrada(i.id)}><span class="fila-nombre">${i.nombre}</span><span class="fila-nota">${i.fecha_hecho ? fechaHablada(i.fecha_hecho) : ''}</span></button><span class="linea-val">${plata(i.valor)}</span></li>`)}</ul></details>` : '',
    comoSeUsa([
      paso`Cuando te llegue algo, toca ${'Me llegó'} y escribe cuánto. Si fue solo una parte, el resto sigue pendiente.`,
      paso`Si metiste esa plata a un bolsillo, escógelo ahí mismo: así no se suma a tu disponible.`,
      paso`Si te prestaron, te pagaron algo o vendiste algo que no esperabas, toca ${'Me llegó plata que no estaba en la lista'}.`,
      paso`Lo que falta por llegar ya cuenta en tu ${'libre'}, pero no en tu ${'disponible'}.`,
    ]),
  ];
}

function fila(it) {
  const llego = recibidoDe(it);
  const nota = [
    llego > 0 ? 'Te llegaron ' + plata(llego) + ' de ' + plata(it.valor) : '',
    it.vieneDe ? 'Viene de ' + it.vieneDe : '', it.nota,
  ].filter(Boolean).join('. ');
  return html`<li class="fila" data-id=${it.id}>
    <button type="button" class="fila-info" onclick=${() => hojaEntrada(it.id)} aria-label=${'Cambiar ' + it.nombre}>
      <span class="fila-nombre">${it.nombre}</span><span class="fila-valor">${llego > 0 ? 'Faltan ' : ''}${plata(porRecibirDe(it))}</span>
      ${llego > 0 ? barra([[llego, 'c-libre', 'Recibido']], it.valor, 'fina') : ''}
      ${nota ? html`<span class="fila-nota">${nota}</span>` : ''}</button>
    <span class="fila-acc"><button type="button" class="pill" onclick=${() => hojaRecibir(it.id)} aria-label=${'Me llegó ' + it.nombre}>${icono('listo')}Me llegó</button></span></li>`;
}
