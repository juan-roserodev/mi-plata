/* Mi plata — Metas de ahorro. */
import { barra, comoSeUsa, html, paso, vacio, volverA } from '../dom.js';
import { estado } from '../estado.js';
import { icono } from '../iconos.js';
import { infoMeta, metaDe } from '../modelo.js';
import { fechaHablada, plata } from '../util.js';
import { hacer, movimientos } from '../hojas/comunes.js';
import { hojaMeta, hojaSacarMeta, hojaSumarMeta } from '../hojas/metas.js';

export function vistaMetas() {
  return [
    volverA('Metas de ahorro'),
    ...estado.metas.map(tarjeta),
    html`<section class="card">${estado.metas.length ? '' : vacio('Crea una meta (un fondo de emergencia, un viaje) y mira cómo avanza.')}<button type="button" class="link" onclick=${() => hojaMeta()}>${icono('sumar')}Nueva meta</button></section>`,
    comoSeUsa([
      paso`Toca ${'Ahorré'} cuando guardes plata. Te pregunto si salió de tu disponible.`,
      paso`Toca ${'Saqué'} si la usaste o la pasaste a tu disponible.`,
      paso`Si ahorras cada mes, crea un pago fijo que diga ${'Va a la meta'}: al marcarlo, la meta sube sola.`,
    ]),
  ];
}
function tarjeta(m) {
  const i = infoMeta(estado, m);
  const movs = [
    ...m.movs.map((x, n) => ({ fecha: x.fecha, n, titulo: x.nota || (x.valor >= 0 ? 'Ahorro' : 'Retiro'), detalle: fechaHablada(x.fecha), valor: (x.valor >= 0 ? '+' : '−') + plata(Math.abs(x.valor)), tono: x.valor >= 0 ? 'menos' : 'mas', quitar: () => hacer((s) => { const y = metaDe(s, m.id); y.movs = y.movs.filter((z) => z.id !== x.id); }, ['Quitaste el movimiento', '']) })),
    ...i.vinculados.map((x, n) => ({ fecha: x.it.fecha_hecho || x.it.fecha_bolsillo || x.mes.inicio, n: 1000 + n, titulo: x.it.nombre, detalle: 'Desde Pagos, ' + x.mes.nombre, valor: '+' + plata(x.valor), tono: 'menos' })),
  ].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || b.n - a.n);
  movs.push({ titulo: 'Lo que tenías al crearla', valor: plata(m.ahorradoInicial) });
  return html`<section class="card" data-meta=${m.id}>
    <div class="card-head fija"><h3><span class="linea-ico ahorro">${icono('meta')}</span>${m.nombre}</h3><button type="button" class="pill suave" onclick=${() => hojaMeta(m.id)}>Editar</button></div>
    <div><p class="ceja">Llevas</p><p class="medio num">${plata(i.ahorrado)}</p></div>
    ${barra([[i.ahorrado, 'c-ahorro', 'Ahorrado'], [i.porRecibir, 'c-bolsillo', 'Por recibir']], m.meta)}
    <p class="leyenda"><span><i class="punto c-ahorro"></i>Ahorrado <b>${plata(i.ahorrado)}</b></span>${i.porRecibir ? html`<span><i class="punto c-bolsillo"></i>Por recibir <b>${plata(i.porRecibir)}</b></span>` : ''}<span><i class="punto c-falta"></i>Falta <b>${plata(i.falta)}</b></span></p>
    <p class="ayuda-txt">Meta: <b>${plata(m.meta)}</b>.${i.porRecibir && m.porRecibirNota ? ' Por recibir: ' + m.porRecibirNota + '.' : ''}${m.nota ? ' ' + m.nota : ''}</p>
    ${i.ahorrado >= m.meta ? html`<p class="linea-ok">${icono('listo')}Meta cumplida</p>` : ''}
    <div class="btns"><button type="button" class="btn sm" onclick=${() => hojaSumarMeta(m.id)}>Ahorré</button>${i.ahorrado > 0 ? html`<button type="button" class="btn sec sm" onclick=${() => hojaSacarMeta(m.id)}>Saqué</button>` : ''}</div>
    <details class="plegable" data-plegable=${'m:' + m.id}><summary>Movimientos (${movs.length})${icono('siguiente')}</summary>${movimientos(movs)}</details></section>`;
}
