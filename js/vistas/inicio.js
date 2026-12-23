/* Mi plata — Inicio: cómo vas, qué viene y qué necesita tu atención. */
import { cobrosPorConfirmar, agenda, armarPlan, bolsillosDe, infoDeuda, infoMeta, mesDe, totales } from '../modelo.js';
import { barra, html, titulo } from '../dom.js';
import { estado, pref } from '../estado.js';
import { icono } from '../iconos.js';
import { diasEntre, fechaCorta, fechaHablada, hoyISO, plata, plural, suma } from '../util.js';
import { hojaGasto } from '../hojas/anotar.js';
import { hojaConfirmarCobro } from '../hojas/deudas.js';
import { instalable, instalar } from '../instalar.js';
import * as nube from '../nube.js';
import { botonesRespaldo, diasSinRespaldo } from '../respaldo.js';

const pintar = () => document.dispatchEvent(new CustomEvent('pintar'));

export function vistaInicio() {
  const s = estado;
  const mes = mesDe(s);
  const t = totales(mes);
  return [avisos(s, mes), tarjetaLibre(t, mes), tarjetaPlan(s), tarjetaBolsillos(mes, t), tarjetaDeudas(s), tarjetaMetas(s), tarjetaAgenda(s), tarjetaBanco()];
}

/* ---------- Lo que necesita atención ---------- */
function avisos(s, mes) {
  const hoy = hoyISO();
  const lista = [];
  if (hoy > mes.fin) lista.push(html`<section class="card nota ojo">${titulo('Tu mes ya terminó')}<p class="ayuda-txt">«${mes.nombre}» iba hasta el ${fechaCorta(mes.fin)}. Cuando te llegue el pago, empieza el siguiente: ya lo tengo armado.</p><button type="button" class="btn" data-go="proximo">Ver el mes nuevo</button></section>`);
  cobrosPorConfirmar(s).forEach((c) => lista.push(html`<section class="card nota deuda">${titulo('¿Ya te cobraron ' + c.c.nombre + '?')}<p class="ayuda-txt">${c.fecha < hoy ? 'Tocaba' : 'Toca'} el ${fechaCorta(c.fecha)} en ${c.d.nombre}, más o menos ${plata(c.c.valor)}.</p><button type="button" class="btn sm" onclick=${() => hojaConfirmarCobro(c)}>Responder</button></section>`));
  s.deudas.forEach((d) => {
    const e = infoDeuda(s, d).extracto;
    if (!e || !(e.porPagar > 0)) return;
    const faltan = diasEntre(hoy, e.fechaPago);
    if (e.vencido) lista.push(html`<section class="card nota ojo">${titulo('Se venció el extracto de ' + d.nombre)}<p class="ayuda-txt">Era hasta el ${fechaCorta(e.fechaPago)} y faltan <b>${plata(e.porPagar)}</b>. Si ya lo pagaste, márcalo en Pagos.</p><button type="button" class="btn sm" data-go="deudas">Ver la tarjeta</button></section>`);
    else if (faltan <= 5) lista.push(html`<section class="card nota deuda">${titulo('Paga ' + d.nombre + (faltan === 0 ? ' hoy' : ' en ' + plural(faltan, 'día', 'días')))}<p class="ayuda-txt">Son <b>${plata(e.porPagar)}</b> antes del ${fechaCorta(e.fechaPago)} para no pagar intereses.</p><button type="button" class="btn sm" data-go="deudas">Ver la tarjeta</button></section>`);
  });
  if (s.ejemplo) return lista;
  if (nube.disponible() && !nube.conectada() && !pref.leer('nube-despues')) {
    lista.push(html`<section class="card nota">${titulo('Que tus datos no se pierdan')}
      <p class="ayuda-txt">Entra con tu cuenta de Google y todo se guarda solo. Si borras el historial o cambias de celular, lo recuperas con un toque.</p>
      <div class="btns"><button type="button" class="btn sm" data-go="datos">Activarlo</button><button type="button" class="btn sec sm" onclick=${() => { pref.poner('nube-despues', '1'); pintar(); }}>Ahora no</button></div></section>`);
  } else if (!nube.conectada() && diasSinRespaldo() >= 7) {
    lista.push(html`<section class="card nota ahorro">${titulo('Guarda una copia')}
      <p class="ayuda-txt">${pref.leer('ultimo-respaldo') ? 'Hace ' + plural(diasSinRespaldo(), 'día', 'días') + ' que no guardas una.' : 'Aún no has guardado ninguna.'} Tus datos viven en este dispositivo: si borras el historial del navegador, se van con él.</p>
      ${botonesRespaldo()}</section>`);
  }
  if (instalable() && !pref.leer('instalar-no')) {
    lista.push(html`<section class="card nota">${titulo('Tenla como app')}<p class="ayuda-txt">Se abre en pantalla completa, con su ícono, y funciona sin internet.</p>
      <div class="btns"><button type="button" class="btn sm" onclick=${instalar}>Instalar</button><button type="button" class="btn sec sm" onclick=${() => { pref.poner('instalar-no', '1'); pintar(); }}>Ahora no</button></div></section>`);
  }
  return lista;
}

/* ---------- Cuánto puedes gastar ---------- */
function tarjetaLibre(t, mes) {
  const cabeza = t.libre > 0
    ? html`<div><p class="ceja">Para que te alcance hasta el ${fechaCorta(mes.fin)}</p><p class="grande num">${plata(t.porDia)}<small>al día</small></p></div>`
    : html`<div><p class="ceja">Libre para gastar</p><p class=${'grande num' + (t.libre < 0 ? ' neg' : '')}>${plata(t.libre)}</p></div>`;
  const texto = t.libre > 0
    ? html`<p class="ayuda-txt">Te quedan <b>${plata(t.libre)}</b> libres para ${plural(t.dias, 'día', 'días')}. Has gastado ${plata(t.gastado)} de ${plata(t.libreMes)}.</p>`
    : t.libre < 0 ? html`<p class="ayuda-txt">Este mes sale más de lo que entra. Eso se descuenta de tu próximo mes.</p>`
      : html`<p class="ayuda-txt">Ya usaste todo tu libre de este mes. Has gastado ${plata(t.gastado)}.</p>`;
  return html`<section class="card">${cabeza}
    ${barraLibre(t)}
    ${texto}<button type="button" class="btn" onclick=${() => hojaGasto()}>Anotar un gasto</button></section>`;
}

/** La barra se va vaciando: lo verde es lo que te queda. Si te pasaste, sale roja. */
export const barraLibre = (t) => (t.libre < 0 ? barra([[1, 'c-mal', 'Te pasaste']], 1) : t.libreMes > 0 ? barra([[t.libre, 'c-libre', 'Te queda']], t.libreMes) : '');

function tarjetaPlan(s) {
  if (!s.fijos.length && !s.plan) return html`<section class="card">${titulo('Tu próximo mes')}<p class="ayuda-txt">Anota lo que se repite cada mes (tu salario, el arriendo, las suscripciones) y te digo cuánto te va a quedar libre.</p><button type="button" class="btn sec sm" data-go="fijos">Agregar mis fijos</button></section>`;
  const p = armarPlan(s);
  return html`<section class="card"><div class="card-head"><h2>Así quedaría tu próximo mes</h2><p class="sub">${fechaCorta(p.inicio)} – ${fechaCorta(p.fin)}</p></div>
    <p class=${'medio num' + (p.libre < 0 ? ' neg' : '')}>${plata(p.libre)}</p>
    <p class="ayuda-txt">libres, con lo que ya sabemos hoy. Entran ${plata(p.entra)} y salen ${plata(p.sale + p.ahorro)}.</p>
    <button type="button" class="btn sec sm" data-go="proximo">Ver y ajustar</button></section>`;
}

function tarjetaBolsillos(mes, t) {
  const bs = bolsillosDe(mes);
  if (!bs.length) return '';
  return html`<section class="card">${titulo('Tus bolsillos', plata(t.bolsillos))}
    <div class="lista">${bs.map((b) => html`<button type="button" class="linea" data-go="bolsillos"><span class="linea-ico bolsillo">${icono('bolsillo')}</span><span class="linea-txt"><b>${b.nombre}</b><span>${b.falta > 0 ? 'Le faltan ' + plata(b.falta) : 'Completo'}</span></span><span class="linea-val">${plata(b.total)}</span></button>`)}</div></section>`;
}

function tarjetaDeudas(s) {
  const activas = s.deudas.map((d) => ({ d, i: infoDeuda(s, d) })).filter((x) => x.i.saldo > 0);
  if (!s.deudas.length) return '';
  return html`<section class="card">${titulo('Lo que debes', activas.length > 1 ? plata(suma(activas, (x) => x.i.saldo)) : '')}
    ${activas.length ? html`<div class="lista">${activas.map(({ d, i }) => html`<button type="button" class="linea" data-go="deudas"><span class="linea-ico deuda">${icono(d.clase === 'tarjeta' ? 'tarjeta' : d.clase === 'cuotas' ? 'calendario' : 'recibir')}</span>
      <span class="linea-txt"><b>${d.nombre}</b><span>${i.extracto && i.extracto.porPagar > 0 ? 'Paga ' + plata(i.extracto.porPagar) + ' antes del ' + fechaCorta(i.extracto.fechaPago) : i.proximoPago ? 'Próximo pago: ' + fechaCorta(i.proximoPago) : 'Sin fecha de pago'}</span></span>
      <span class="linea-val">${plata(i.saldo)}</span></button>`)}</div>` : html`<p class="linea-ok">${icono('listo')}No debes nada</p>`}</section>`;
}

function tarjetaMetas(s) {
  if (!s.metas.length) return '';
  return html`<section class="card">${titulo('Tus metas')}<div class="pila">${s.metas.map((m) => {
    const i = infoMeta(s, m);
    return html`<button type="button" class="fila-info" data-go="metas"><span class="card-head"><b>${m.nombre}</b><span class="sub num">${plata(i.ahorrado)} de ${plata(m.meta)}</span></span>${barra([[i.ahorrado, 'c-ahorro', 'Ahorrado'], [i.porRecibir, 'c-bolsillo', 'Por recibir']], m.meta)}</button>`;
  })}</div></section>`;
}

function tarjetaAgenda(s) {
  const hoy = hoyISO();
  const proximas = agenda(s, hoy).slice(0, 5);
  return html`<section class="card">${titulo('Lo que viene')}
    ${proximas.length ? html`<div class="lista">${proximas.map((f) => html`<div class="linea sin-ico"><span class="linea-txt"><b>${f.que}</b><span>${f.cuando || fechaHablada(f.fecha, hoy)}</span></span><span class="linea-val">${f.valor > 0 ? plata(f.valor) : ''}</span></div>`)}</div>` : html`<p class="ayuda-txt">No tienes fechas próximas.</p>`}
    <button type="button" class="link" data-go="fechas">Ver todas o agregar una</button></section>`;
}

function tarjetaBanco() {
  return html`<section class="card">${titulo('¿Cuadra con tu banco?')}<p class="ayuda-txt">Escribe lo que ves en tu app del banco y te digo qué falta por anotar.</p><button type="button" class="btn sec sm" data-go="cuadrar">${icono('cuadrar')}Cuadrar</button></section>`;
}
