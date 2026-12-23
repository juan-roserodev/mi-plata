/* Mi plata — Inicio: debajo de la billetera, qué puedes gastar hoy, qué hiciste y qué viene. */
import { cobrosPorConfirmar, agenda, armarPlan, bolsillosDe, gastosDe, infoDeuda, infoMeta, mesDe, totales } from '../modelo.js';
import { abanico, barraBilletes, bolsilloJean } from '../billetes.js';
import { html, titulo } from '../dom.js';
import { estado, pref } from '../estado.js';
import { icono } from '../iconos.js';
import { diasEntre, fechaCorta, fechaHablada, hoyISO, plata, plural, suma } from '../util.js';
import { hojaGasto, hojaMeLlego, hojaMoviBolsillo, hojaPague } from '../hojas/anotar.js';
import { hojaConfirmarCobro } from '../hojas/deudas.js';
import { instalable, instalar } from '../instalar.js';
import * as nube from '../nube.js';
import { botonesRespaldo, diasSinRespaldo } from '../respaldo.js';
import { filaGasto } from './gastos.js';

const pintar = () => document.dispatchEvent(new CustomEvent('pintar'));
const verTodo = (vista, texto = 'Ver todo') => html`<button type="button" class="link" data-go=${vista}>${texto}</button>`;

export function vistaInicio() {
  const s = estado;
  const mes = mesDe(s);
  const t = totales(mes);
  return [tuDia(t, mes), botones(), avisos(s, mes), ultimosGastos(s, mes), loQueViene(s), proximoMes(s), tusBolsillos(mes, t), tusDeudas(s), tusMetas(s), tuBanco()];
}

/* ---------- Hoy ---------- */
function tuDia(t, mes) {
  if (!t.entra && !t.sale && !t.gastado) return html`<section class="hoy"><p>Toca «Me llegó» y anota lo que tienes: así se llena tu billetera.</p></section>`;
  if (t.libre <= 0) return html`<section class="hoy"><p>${t.libre < 0 ? 'Este mes sale más de lo que entra. Eso se descuenta de tu próximo mes.' : 'Ya usaste todo tu libre. Lo que gastes ahora se descuenta de tu próximo mes.'}</p></section>`;
  const cien = (v) => Math.floor(v / 100) * 100;
  const hoy = cien(t.hoy);
  const manana = cien(t.libre / Math.max(1, t.dias - 1));
  if (hoy <= 0 && manana <= 0) return html`<section class="hoy"><p>Casi no te queda libre: solo monedas.</p></section>`;
  const [antes, valor, luego] = hoy > 0
    ? ['Hoy puedes gastar', hoy, t.gastadoHoy ? 'Ya llevas ' + plata(t.gastadoHoy) : t.dias > 1 ? 'cada día hasta el ' + fechaCorta(mes.fin) : '']
    : ['Desde mañana puedes gastar', manana, 'al día. Lo de hoy ya lo gastaste.'];
  return html`<section class="hoy"><div><p>${antes}</p><p class="hoy-val num">${plata(valor)}</p>${luego ? html`<p class="hoy-nota">${luego}</p>` : ''}</div>${abanico(valor)}</section>`;
}

const botones = () => html`<nav class="acciones" aria-label="Anotar">
  <button type="button" class="btn" onclick=${() => hojaGasto()}>Gasté</button>
  <button type="button" class="btn sec" onclick=${() => hojaPague()}>Pagué</button>
  <button type="button" class="btn sec" onclick=${() => hojaMeLlego()}>Me llegó</button>
  <button type="button" class="btn sec" onclick=${() => hojaMoviBolsillo()}>Bolsillo</button></nav>`;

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

/* ---------- Lo que hiciste y lo que viene ---------- */
function ultimosGastos(s, mes) {
  const ultimos = gastosDe(s, mes).slice(0, 3);
  return html`<section class="card">${titulo('Lo último que gastaste', ultimos.length ? verTodo('gastos') : '')}
    ${ultimos.length ? html`<div class="lista">${ultimos.map((g) => filaGasto(g, { conDia: true }))}</div>` : html`<p class="ayuda-txt">Todavía no has anotado gastos este mes. Toca «Gasté» y queda aquí.</p>`}</section>`;
}

function loQueViene(s) {
  const hoy = hoyISO();
  const proximas = agenda(s, hoy).slice(0, 4);
  return html`<section class="card">${titulo('Lo que viene', proximas.length ? verTodo('fechas') : '')}
    ${proximas.length ? html`<div class="lista">${proximas.map((f) => html`<div class="linea sin-ico"><span class="linea-txt"><b>${f.que}</b><span>${f.cuando || fechaHablada(f.fecha, hoy)}</span></span><span class="linea-val">${f.valor > 0 ? plata(f.valor) : ''}</span></div>`)}</div>` : html`<p class="ayuda-txt">No tienes fechas próximas.</p><button type="button" class="link" data-go="fechas">${icono('sumar')}Agregar una fecha</button>`}</section>`;
}

function proximoMes(s) {
  if (!s.fijos.length && !s.plan) return html`<section class="card">${titulo('Tu próximo mes')}<p class="ayuda-txt">Anota lo que se repite cada mes (tu salario, el arriendo, las suscripciones) y te digo cuánto te va a quedar libre.</p><button type="button" class="btn sec sm" data-go="fijos">Agregar mis fijos</button></section>`;
  const p = armarPlan(s);
  return html`<section class="card">${titulo('Tu próximo mes', verTodo('proximo', 'Ver y ajustar'))}
    <div class="hoy"><div><p>${p.libre < 0 ? 'Te faltarían' : 'Te quedarían libres'}</p><p class=${'hoy-val num' + (p.libre < 0 ? ' neg' : '')}>${plata(Math.abs(p.libre))}</p><p class="hoy-nota">del ${fechaCorta(p.inicio)} al ${fechaCorta(p.fin)}</p></div>${p.libre > 0 ? abanico(p.libre) : ''}</div></section>`;
}

function tusBolsillos(mes, t) {
  const bs = bolsillosDe(mes);
  if (!bs.length) return '';
  return html`<section class="card">${titulo('Tus bolsillos', plata(t.bolsillos))}
    <div class="jeans corridos">${bs.map((b) => bolsilloJean(b, { chico: true, atributos: { 'data-go': 'bolsillos' } }))}</div></section>`;
}

function tusDeudas(s) {
  if (!s.deudas.length) return '';
  const activas = s.deudas.map((d) => ({ d, i: infoDeuda(s, d) })).filter((x) => x.i.saldo > 0);
  return html`<section class="card">${titulo('Lo que debes', activas.length > 1 ? plata(suma(activas, (x) => x.i.saldo)) : '')}
    ${activas.length ? html`<div class="lista">${activas.map(({ d, i }) => html`<button type="button" class="linea" data-go="deudas"><span class="linea-ico">${icono(d.clase === 'tarjeta' ? 'tarjeta' : d.clase === 'cuotas' ? 'calendario' : 'recibir')}</span>
      <span class="linea-txt"><b>${d.nombre}</b><span>${i.extracto && i.extracto.porPagar > 0 ? 'Paga ' + plata(i.extracto.porPagar) + ' antes del ' + fechaCorta(i.extracto.fechaPago) : i.proximoPago ? 'Próximo pago: ' + fechaCorta(i.proximoPago) : 'Sin fecha de pago'}</span></span>
      <span class="linea-val">${plata(i.saldo)}</span></button>`)}</div>` : html`<p class="linea-ok">${icono('listo')}No debes nada</p>`}</section>`;
}

function tusMetas(s) {
  if (!s.metas.length) return '';
  return html`<section class="card">${titulo('Tus metas')}<div class="lista">${s.metas.map((m) => {
    const i = infoMeta(s, m);
    return html`<button type="button" class="linea sin-ico meta" data-go="metas"><span class="linea-txt"><b>${m.nombre}</b><span class="num">${plata(i.ahorrado)} de ${plata(m.meta)}</span></span><span class="linea-val num">${Math.floor(i.ahorrado / Math.max(1, m.meta) * 100)}%</span>${barraBilletes(i.ahorrado, m.meta, 'Ahorrado')}</button>`;
  })}</div></section>`;
}

const tuBanco = () => html`<section class="card">${titulo('¿Cuadra con tu banco?')}<p class="ayuda-txt">Escribe lo que ves en tu app del banco y te digo qué falta por anotar.</p><button type="button" class="btn sec sm" data-go="cuadrar">Cuadrar</button></section>`;
