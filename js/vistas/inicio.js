/* Mi plata — Inicio: un resumen que cabe en la pantalla. Debajo de la billetera, qué puedes gastar hoy,
   lo que necesita tu atención y el mes en cuatro números. El detalle está en cada pantalla. */
import { agenda, armarPlan, cobrosPorConfirmar, infoDeuda, mesDe, semaforoDelMes, semaforosDe, totales } from '../modelo.js';
import { html } from '../dom.js';
import { estado, pref } from '../estado.js';
import { icono } from '../iconos.js';
import { diasEntre, fechaCorta, fechaHablada, hoyISO, mayuscula, plata, plural, sumarDias } from '../util.js';
import { hojaGasto, hojaMeLlego, hojaMoviBolsillo, hojaPague } from '../hojas/anotar.js';
import { hojaConfirmarCobro } from '../hojas/deudas.js';
import { luzDelMes } from '../hojas/topes.js';
import { instalable, instalar } from '../instalar.js';
import * as nube from '../nube.js';
import { diasSinRespaldo } from '../respaldo.js';
import { COMO_VAS, foco } from '../semaforos.js';

const ir = (vista) => () => document.dispatchEvent(new CustomEvent('ir', { detail: vista }));

export function vistaInicio() {
  const s = estado;
  const mes = mesDe(s);
  const t = totales(mes);
  return [tuDia(t, mes), botones(), avisos(s, mes), resumen(s, mes, t)];
}

/* ---------- Hoy ---------- */
function tuDia(t, mes) {
  if (!t.entra && !t.sale && !t.gastado) return html`<section class="con-luz hoy"><p>Toca «Me llegó» y anota lo que tienes: así se llena tu billetera.</p></section>`;
  const { color, faltan } = semaforoDelMes(mes);
  const cien = (v) => Math.floor(v / 100) * 100;
  const hoy = cien(t.hoy);
  const manana = cien(t.libre / Math.max(1, t.dias - 1));
  if (t.libre <= 0 || (hoy <= 0 && manana <= 0)) {
    const que = t.libre > 0 ? 'Casi no te queda libre: solo monedas.' : t.libreMes < 0 ? 'Este mes sale más de lo que entra. Eso se descuenta de tu próximo mes.'
      : t.libre < 0 ? 'Te pasaste ' + plata(-t.libre) + ' de tu libre. Eso se descuenta de tu próximo mes.' : 'Ya usaste todo tu libre. Lo que gastes ahora se descuenta de tu próximo mes.';
    return html`<section class="con-luz hoy"><p>${que}</p>${luzDelMes(color)}</section>`;
  }
  const comoVas = COMO_VAS[color] + (color === 'verde' ? '' : ': ' + (faltan > 1 ? 'quedan ' + plural(faltan, 'día', 'días') : 'queda hoy'));
  const [antes, valor, luego] = hoy > 0
    ? ['Hoy puedes gastar', hoy, comoVas + (t.gastadoHoy ? '. Hoy ya llevas ' + plata(t.gastadoHoy) : t.dias > 1 && color === 'verde' ? ': te alcanza hasta el ' + fechaCorta(mes.fin) : '')]
    : ['Desde mañana puedes gastar', manana, 'al día. Lo de hoy ya lo gastaste.'];
  return html`<section class="con-luz hoy"><div><p>${antes}</p><p class="hoy-val num">${plata(valor)}</p><p class="hoy-nota">${luego}</p></div>${luzDelMes(color)}</section>`;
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
    ${casilla('gastos', 'Has gastado', plata(t.gastado), comoVanLosTopes(s, mes, t.gastado > 0))}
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
