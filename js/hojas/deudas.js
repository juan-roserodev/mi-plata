/* Mi plata — hojas de las deudas: agregar, corregir, abonar y suscripciones de la tarjeta. */
import { abrirHoja, opciones, pasoHoja } from '../avisos.js';
import { alEnter, campo, entradaPlata, entradaTexto, html, poner, valorDe } from '../dom.js';
import { estado } from '../estado.js';
import { deudaDe, enBolsilloDe, infoDeuda, itemDe, mesDe, restoDe, totales } from '../modelo.js';
import { agregarItem, ajustarSaldo, cobrar, eliminarDeuda, pagar } from '../movimientos.js';
import { aDecimal, entre, fechaCorta, fraseLibre, hoyISO, nuevoId, plata, siguienteDia, suma, texto } from '../util.js';
import { campoFecha, hacer, montoGrande, pieHoja, radios } from './comunes.js';
import { hojaPagar } from './pagos.js';

const CLASES = [
  { clase: 'tarjeta', icono: 'tarjeta', titulo: 'Tarjeta de crédito', detalle: 'Con extracto, día de corte y día de pago', ejemplo: 'Ej. Tarjeta Bancolombia' },
  { clase: 'cuotas', icono: 'calendario', titulo: 'Préstamo o compra a cuotas', detalle: 'Addi, Sistecrédito, la moto, un banco', ejemplo: 'Ej. Addi, cuota de la moto' },
  { clase: 'otra', icono: 'recibir', titulo: 'Le debo a alguien', detalle: 'Un familiar, un amigo', ejemplo: 'Ej. Mi hermano' },
];
const dia = (input) => { const n = parseInt(input.value, 10); return n >= 1 && n <= 31 ? n : null; };
const campoDia = (valor, ejemplo) => entradaTexto({ inputmode: 'numeric', maxlength: 2, value: valor || '', placeholder: ejemplo });

/** Primero pregunta qué clase de deuda es; así cada una pide solo lo que necesita. */
export function hojaNuevaDeuda() {
  abrirHoja('¿Qué debes?', opciones(CLASES.map((c) => ({ icono: c.icono, color: 'deuda', titulo: c.titulo, detalle: c.detalle, al: () => hojaDeuda(null, { clase: c.clase, paso: true }) }))));
}

/** Agregar o corregir una deuda. */
export function hojaDeuda(id, { clase, paso = false } = {}) {
  const d = deudaDe(estado, id) || { clase, nombre: '', cuota: 0, tasa: 0, nota: '' };
  const c = CLASES.find((x) => x.clase === d.clase);
  const saldoHoy = id ? Math.max(0, infoDeuda(estado, d).saldo) : null;
  const nombre = entradaTexto({ maxlength: 40, value: d.nombre, placeholder: c.ejemplo, ...(id ? {} : { 'data-foco': '' }) });
  const saldo = entradaPlata(saldoHoy);
  const corte = campoDia(d.corte, 'Ej. 15');
  const pago = campoDia(d.diaPago, 'Ej. 2');
  const cuota = entradaPlata(d.cuota || null, { placeholder: 'Opcional' });
  const tasa = entradaTexto({ inputmode: 'decimal', value: d.tasa ? String(d.tasa).replace('.', ',') : '', placeholder: 'Opcional' });
  const nota = entradaTexto({ maxlength: 200, value: d.nota, placeholder: 'Opcional' });
  const pie = pieHoja(id ? 'Guardar cambios' : 'Agregar', () => {
    const n = texto(nombre.value, 40);
    if (!n) return 'Escribe el nombre.';
    if (!id && !(valorDe(saldo) > 0) && d.clase !== 'tarjeta') return 'Escribe cuánto debes.';
    if ([corte, pago].some((x) => x.value.trim() && !dia(x))) return 'El día va del 1 al 31.';
    const datos = { nombre: n, corte: d.clase === 'tarjeta' ? dia(corte) : null, diaPago: d.clase === 'otra' ? null : dia(pago), cuota: d.clase === 'cuotas' ? valorDe(cuota) : 0, tasa: entre(aDecimal(tasa.value), 0, 100), nota: texto(nota.value, 200) };
    const debe = valorDe(saldo);
    hacer((s) => {
      if (id) { const x = deudaDe(s, id); Object.assign(x, datos); if (debe !== saldoHoy) ajustarSaldo(s, x, debe); } else s.deudas.push({ id: nuevoId('d'), clase: d.clase, saldoInicial: debe, fechaInicial: hoyISO(), movs: [], cobros: [], ...datos });
    }, [id ? 'Guardado: ' + n : 'Agregaste: ' + n, debe > 0 ? 'Debes ' + plata(debe) + '.' : 'No debes nada ahí.']);
    return undefined;
  }, id ? html`<button type="button" class="btn peligro" onclick=${() => hacer((s) => eliminarDeuda(s, id), ['Eliminaste la deuda: ' + d.nombre, ''])}>Eliminar</button>` : null);
  alEnter(saldo, pie.aceptar);
  const nodo = html`<div class="pila">
    ${campo(d.clase === 'otra' ? '¿A quién?' : 'Nombre', nombre)}
    ${campo(id ? '¿Cuánto debes hoy? (lo que dice el banco)' : '¿Cuánto debes hoy?', saldo)}
    ${d.clase === 'tarjeta' ? html`<div class="dos">${campo('Día de corte', corte)}${campo('Día de pago', pago)}</div>` : ''}
    ${d.clase === 'tarjeta' ? html`<p class="ayuda-txt">Con esos dos días te digo cuánto es el extracto, cuándo se paga y qué compras quedan para el siguiente. Salen en tu extracto.</p>` : ''}
    ${d.clase === 'cuotas' ? html`<div class="dos">${campo('Cuota al mes', cuota)}${campo('Día de pago', pago)}</div>` : ''}
    ${d.clase === 'otra' ? '' : campo('Interés mensual %', tasa)}
    ${campo('Nota', nota)}${pie.nodo}</div>`;
  (paso ? pasoHoja : abrirHoja)(id ? d.nombre : c.titulo, nodo);
}

/** Todos los pagos pendientes de una deuda en uno solo, como cuando haces una sola transferencia. */
function hojaAbonoJunto(id) {
  const d = deudaDe(estado, id);
  const pagos = infoDeuda(estado, d).pendientes;
  const total = suma(pagos, restoDe);
  const enB = suma(pagos, enBolsilloDe);
  const disponible = totales(mesDe(estado)).cuenta;
  const fecha = campoFecha();
  const pie = pieHoja('Listo, lo pagué', () => {
    if (!fecha.valor()) return 'Revisa la fecha.';
    hacer((s) => { pagos.forEach(({ id: p }) => { const it = itemDe(s, p); pagar(s, it, { monto: restoDe(it), fecha: fecha.valor() }); }); },
      (tt) => ['Pagaste ' + plata(total) + ' de ' + d.nombre, 'Ahora debes ' + plata(Math.max(0, infoDeuda(estado, deudaDe(estado, id)).saldo)) + '. Tienes ' + plata(tt.cuenta) + ' disponibles y ' + plata(tt.libre) + ' libres.']);
    return undefined;
  });
  pasoHoja('Pagué: ' + d.nombre, html`<div class="pila"><p class="medio num">${plata(total)}</p>
    <p class=${'ayuda-txt' + (total - enB > disponible ? ' ojo' : '')}>${enB > 0 ? html`Salen <b>${plata(enB)}</b> de tus bolsillos y <b>${plata(total - enB)}</b> de tu disponible.` : 'Sale de tu disponible.'} Hoy tienes ${plata(disponible)} disponibles.</p>${fecha.nodo}${pie.nodo}</div>`);
}

/** «Pagué» desde la deuda: usa el pago que ya está en el mes, o anota uno nuevo. */
export function hojaAbono(id) {
  const d = deudaDe(estado, id);
  const info = infoDeuda(estado, d);
  const nuevo = (paso) => {
    const t = totales(mesDe(estado));
    const monto = montoGrande(d.cuota > 0 ? Math.min(d.cuota, info.saldo) : null, { 'aria-label': '¿Cuánto pagaste?' });
    const fecha = campoFecha();
    const origen = radios('origen', [['si', 'Salió de mi disponible', 'Tienes ' + plata(t.cuenta)], ['no', 'No salió de mi cuenta', 'La pagó otra persona o ya la tenías descontada']], 'si');
    const pie = pieHoja('Listo, lo pagué', () => {
      const v = valorDe(monto);
      if (!(v > 0)) return 'Escribe cuánto pagaste.';
      if (!fecha.valor()) return 'Revisa la fecha.';
      hacer((s) => {
        if (origen.valor() === 'no') deudaDe(s, id).movs.push({ id: nuevoId('dm'), fecha: fecha.valor(), tipo: 'pago', valor: v, nota: '' });
        else pagar(s, agregarItem(s, 'sale', { nombre: texto('Abono a ' + d.nombre, 40), valor: v, destino: 'd:' + id }), { monto: v, fecha: fecha.valor() });
      }, (tt) => ['Abonaste ' + plata(v) + ' a ' + d.nombre, 'Ahora debes ' + plata(Math.max(0, infoDeuda(estado, deudaDe(estado, id)).saldo)) + '. ' + fraseLibre(tt.libre)]);
      return undefined;
    });
    alEnter(monto, pie.aceptar);
    (paso ? pasoHoja : abrirHoja)('Pagué: ' + d.nombre, html`<div class="pila">${campo('¿Cuánto pagaste?', monto)}${origen.nodo}${fecha.nodo}${pie.nodo}</div>`);
  };
  if (!info.pendientes.length) { nuevo(false); return; }
  if (info.pendientes.length === 1) { hojaPagar(info.pendientes[0].id); return; }
  abrirHoja('¿Cuál pagaste?', html`<div class="pila">${opciones([{ icono: 'listo', color: 'libre', titulo: 'Todo junto', detalle: 'En un solo pago', valor: plata(suma(info.pendientes, restoDe)), al: () => hojaAbonoJunto(id) }, ...info.pendientes.map((i) => ({ icono: 'tarjeta', color: 'deuda', titulo: i.nombre, valor: plata(restoDe(i)), al: () => hojaPagar(i.id, { paso: true }) }))])}
    <button type="button" class="link" onclick=${() => nuevo(true)}>Otro abono que no está en la lista</button></div>`);
}

/** Algo que se cobra solo cada mes en la tarjeta (una suscripción, el gimnasio). */
export function hojaCobro(deudaId, cobroId) {
  const d = deudaDe(estado, deudaId);
  const c = d.cobros.find((x) => x.id === cobroId) || { nombre: '', valor: null, dia: null };
  const nombre = entradaTexto({ maxlength: 40, value: c.nombre, placeholder: 'Ej. gimnasio, una suscripción', ...(cobroId ? {} : { 'data-foco': '' }) });
  const valor = entradaPlata(c.valor);
  const cuando = campoDia(c.dia, 'Ej. 22');
  const pie = pieHoja(cobroId ? 'Guardar cambios' : 'Agregar', () => {
    const datos = { nombre: texto(nombre.value, 40), valor: valorDe(valor), dia: dia(cuando) };
    if (!datos.nombre) return 'Escribe qué se cobra.';
    if (!(datos.valor > 0)) return 'Escribe más o menos cuánto es.';
    if (!datos.dia) return 'Escribe el día del mes, del 1 al 31.';
    hacer((s) => {
      const x = deudaDe(s, deudaId);
      const ya = x.cobros.find((y) => y.id === cobroId);
      if (ya) Object.assign(ya, datos); else x.cobros.push({ id: nuevoId('co'), desde: siguienteDia(datos.dia, hoyISO()), omitidos: [], ...datos });
    }, ['Guardado: ' + datos.nombre, 'Cada ' + datos.dia + ' te pregunto si ya lo cobraron.']);
    return undefined;
  }, cobroId ? html`<button type="button" class="btn peligro" onclick=${() => hacer((s) => { const x = deudaDe(s, deudaId); x.cobros = x.cobros.filter((y) => y.id !== cobroId); }, ['Quitaste: ' + c.nombre, 'Ya no te lo voy a preguntar.'])}>Quitar</button>` : null);
  alEnter(cuando, pie.aceptar);
  abrirHoja(cobroId ? c.nombre : 'Se cobra solo cada mes', html`<div class="pila">${campo('¿Qué se cobra?', nombre)}<div class="dos">${campo('¿Cuánto, más o menos?', valor)}${campo('¿Qué día?', cuando)}</div><p class="ayuda-txt">Ese día te pregunto cuánto fue y lo sumo a ${d.nombre}.</p>${pie.nodo}</div>`);
}

/** «¿Ya te cobraron?»: confirma el valor real, que a veces cambia (por ejemplo, con el dólar). */
export function hojaConfirmarCobro({ d, c, fecha }) {
  const monto = montoGrande(c.valor, { 'aria-label': '¿Cuánto fue?' });
  const pie = pieHoja('Sí, ya lo cobraron', () => {
    const v = valorDe(monto);
    if (!(v > 0)) return 'Escribe cuánto fue.';
    hacer((s) => { const x = deudaDe(s, d.id); cobrar(s, x, x.cobros.find((y) => y.id === c.id), { fecha, valor: v }); },
      () => ['Sumé ' + c.nombre + ' a ' + d.nombre, 'Ahora debes ' + plata(infoDeuda(estado, deudaDe(estado, d.id)).saldo) + '.']);
    return undefined;
  }, html`<button type="button" class="btn sec" onclick=${() => hacer((s) => { deudaDe(s, d.id).cobros.find((y) => y.id === c.id).omitidos.push(fecha); }, ['Listo', 'Este mes no lo sumo.'])}>Este mes no lo cobraron</button>`);
  alEnter(monto, pie.aceptar);
  const cont = html`<div class="pila"></div>`;
  poner(cont, html`<p class="ayuda-txt">Se cobra el ${fechaCorta(fecha)} en ${d.nombre}. Corrige el valor si fue distinto.</p>`, campo('¿Cuánto fue?', monto), pie.nodo);
  abrirHoja(c.nombre, cont);
}

export function quitarMovimiento(deudaId, movId) {
  hacer((s) => { const d = deudaDe(s, deudaId); d.movs = d.movs.filter((m) => m.id !== movId); }, () => ['Quitaste el movimiento', 'Ahora debes ' + plata(Math.max(0, infoDeuda(estado, deudaDe(estado, deudaId)).saldo)) + '.']);
}
