/* Mi plata — Inicio: un resumen que cabe en la pantalla. Debajo de la billetera, lo que llevas
   gastado esta semana, lo que necesita tu atención y el mes en cuatro números. El detalle está en cada pantalla. */
import { agenda, armarPlan, cobrosPorConfirmar, infoDeuda, mesDe, semaforoDelMes, semaforosDe, totales, tuSemana } from '../modelo.js';
import { html } from '../dom.js';
import { estado, pref } from '../estado.js';
import { icono } from '../iconos.js';
import { diasEntre, fechaCorta, fechaHablada, hoyISO, mayuscula, plata, plural, redondo, sumarDias } from '../util.js';
import { hojaGasto, hojaMeLlego, hojaMoviBolsillo, hojaPague } from '../hojas/anotar.js';
import { hojaConfirmarCobro } from '../hojas/deudas.js';
import { hojaSemana } from '../hojas/gastos.js';
import { hojaSemaforo } from '../hojas/topes.js';
import { instalable, instalar } from '../instalar.js';
import * as nube from '../nube.js';
import { diasSinRespaldo } from '../respaldo.js';
import { foco, semaforoGrande } from '../semaforos.js';

const ir = (vista) => () => document.dispatchEvent(new CustomEvent('ir', { detail: vista }));

export function vistaInicio() {
  const s = estado;
  const mes = mesDe(s);
  const t = totales(mes);
  return [semana(t, mes), botones(), avisos(s, mes), resumen(s, mes, t)];
}

/* ---------- Tu semana ---------- */
/** Lo que llevas gastado, y al lado el semáforo del mes. Los dos se tocan y explican lo suyo. */
function semana(t, mes) {
  if (!t.entra && !t.sale && !t.gastado) return html`<p class="ayuda-txt">Toca «Me llegó» y anota lo que tienes: así se llena tu billetera.</p>`;
  const w = tuSemana(mes);
  return html`<section class="con-luz"><button type="button" class="sin-borde semana" onclick=${hojaSemana}>
      <span class="semana-lab">${hoyISO() > mes.fin ? 'La última semana gastaste' : 'Esta semana has gastado'}${icono('siguiente')}</span><span class="semana-val num">${plata(w.gastado)}</span><span>${comoVa(t, w, mes)}</span></button>
    <button type="button" class="sin-borde" onclick=${hojaSemaforo}>${semaforoGrande(semaforoDelMes(mes).color, t.libreMes <= 0 ? 'No alcanza' : t.libre === 0 ? 'Se acabó' : undefined)}</button></section>`;
}
/** Para cuánto te alcanza, como referencia. */
function comoVa(t, w, mes) {
  if (t.libreMes <= 0) return 'Este mes sale más de lo que entra';
  if (t.libre < 0) return 'Te pasaste ' + plata(-t.libre) + ' de tu libre';
  if (t.libre === 0) return 'Ya usaste todo tu libre';
  const queda = hoyISO() > mes.fin ? 'Te quedaron ' + plata(t.libre) : 'Te quedan ' + plata(t.libre) + ' este mes';
  if (!w.alcanza) return queda;
  if (w.gastado <= w.alcanza) return 'Te alcanza para unos ' + plata(redondo(w.alcanza));
  return w.despues ? 'Para las otras, unos ' + plata(redondo(w.despues)) : queda;
}

const botones = () => html`<nav class="acciones" aria-label="Anotar">
  <button type="button" class="btn" onclick=${() => hojaGasto()}>Gasté</button>
  <button type="button" class="btn sec" onclick=${() => hojaPague()}>Pagué</button>
  <button type="button" class="btn sec" onclick=${() => hojaMeLlego()}>Me llegó</button>
  <button type="button" class="btn sec" onclick=${() => hojaMoviBolsillo()}>Bolsillo</button></nav>`;

/* ---------- Lo que necesita tu atención ---------- */
/** Una línea por cada cosa, primero lo de tu plata. */
function avisos(s, mes) {
  const hoy = hoyISO();
  const lista = [];
  const agregar = (ico, que, detalle, al, { valor = '', ojo = false, quitar } = {}) => lista.push(html`<div class=${'pendiente' + (ojo ? ' ojo' : '')}>
    <button type="button" class="pendiente-que" onclick=${al}>${icono(ico)}<b>${que}</b><span>${detalle}</span><b class="num">${valor}</b></button>
    ${quitar ? html`<button type="button" class="x" aria-label=${'Quitar: ' + que} onclick=${() => { pref.poner(quitar, '1'); document.dispatchEvent(new CustomEvent('pintar')); }}>${icono('cerrar')}</button>` : ''}</div>`);

  if (hoy > mes.fin) agregar('proximo', 'Tu mes terminó el ' + fechaCorta(mes.fin), 'Cuando te paguen, empieza el siguiente: ya está armado', ir('proximo'));
  s.deudas.forEach((d) => {
    const e = infoDeuda(s, d).extracto;
    if (!e || !(e.porPagar > 0)) return;
    const faltan = diasEntre(hoy, e.fechaPago);
    if (e.vencido) agregar('alerta', 'Se venció ' + d.nombre, 'Era hasta el ' + fechaCorta(e.fechaPago) + '. Si ya la pagaste, márcala en Pagos.', ir('deudas'), { valor: plata(e.porPagar), ojo: true });
    else if (faltan <= 5) agregar('tarjeta', 'Paga ' + d.nombre, faltan === 0 ? 'Vence hoy' : 'Vence ' + (faltan === 1 ? 'mañana' : 'en ' + faltan + ' días') + ', el ' + fechaCorta(e.fechaPago), ir('deudas'), { valor: plata(e.porPagar) });
  });
  cobrosPorConfirmar(s).forEach((c) => agregar('suscripcion', '¿Te cobraron ' + c.c.nombre + '?', (c.fecha < hoy ? 'Tocaba el ' + fechaCorta(c.fecha) : 'Toca hoy') + ' en ' + c.d.nombre, () => hojaConfirmarCobro(c), { valor: plata(c.c.valor) }));
  agenda(s, hoy).filter((f) => f.id && f.fecha <= sumarDias(hoy, 3)).forEach((f) => agregar('calendario', f.que, mayuscula(fechaHablada(f.fecha, hoy)), ir('fechas'), { valor: f.valor > 0 ? plata(f.valor) : '' }));

  if (!s.ejemplo) {
    if (nube.disponible() && !nube.conectada() && !pref.leer('nube-despues')) agregar('nube', 'Que tus datos no se pierdan', 'Guárdalos con tu cuenta de Google', ir('datos'), { quitar: 'nube-despues' });
    else if (!nube.conectada() && diasSinRespaldo() >= 7) agregar('bajar', 'Guarda una copia de tus datos', pref.leer('ultimo-respaldo') ? 'La última fue hace ' + plural(diasSinRespaldo(), 'día', 'días') : 'Todavía no tienes ninguna', ir('datos'));
    if (instalable() && !pref.leer('instalar-no')) agregar('celular', 'Tenla como app', 'Se abre con su ícono y sin internet', instalar, { quitar: 'instalar-no' });
  }
  return lista.length ? html`<section class="nota pendientes" aria-label="Necesita tu atención">${lista}</section>` : '';
}

/* ---------- El mes en cuatro números ---------- */
/** Cada uno lleva a su pantalla. */
function resumen(s, mes, t) {
  const casilla = (vista, nombre, valor, nota) => html`<button type="button" class="casilla" data-go=${vista}><span class="casilla-lab">${nombre}${icono('siguiente')}</span><b class=${'num' + (valor.startsWith('−') ? ' neg' : '')} style=${'--letras:' + valor.length}>${valor}</b><span class="casilla-nota">${nota}</span></button>`;
  const p = s.fijos.length || s.plan ? armarPlan(s) : null;
  return html`<nav class="casillas" aria-label="Tu mes">
    ${casilla('pagos', 'Te falta pagar', plata(t.porPagar), t.nPorSeparar ? plural(t.nPorSeparar, 'pago', 'pagos') : t.nSale ? 'Todo listo' : 'Agrega tus pagos')}
    ${casilla('entradas', 'Te falta recibir', plata(t.porRecibir), t.nPorRecibir ? plural(t.nPorRecibir, 'entrada', 'entradas') : t.nEntra ? 'Ya te llegó todo' : 'Agrega lo que esperas')}
    ${casilla('gastos', 'Gastos del mes', plata(t.gastado), comoVanLosTopes(s, mes, t.gastado > 0))}
    ${casilla('proximo', 'Tu próximo mes', p ? plata(p.libre) : '—', !p ? 'Agrega tus pagos fijos' : p.libre < 0 ? 'No te alcanzaría' : 'Te quedarían libres')}</nav>`;
}

/** La luz que más atención necesita y cuántas categorías la tienen. */
function comoVanLosTopes(s, mes, hayGastos) {
  const luces = semaforosDe(s, mes);
  if (!luces.length) return hayGastos ? 'Ponles un tope' : 'Anota el primero';
  const peores = luces.filter((x) => x.color === luces[0].color);
  const frases = { rojo: ['se pasó', 'se pasaron'], amarillo: ['va rápido', 'van rápido'], verde: ['va bien', 'van bien'] }[luces[0].color];
  return [foco(luces[0].color), peores.length === 1 ? peores[0].categoria + ' ' + frases[0] : peores.length + ' ' + frases[1]];
}
