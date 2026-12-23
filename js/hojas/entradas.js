/* Mi plata — hojas de las entradas: lo que te llega y lo que esperas. */
import { abrirHoja, pasoHoja } from '../avisos.js';
import { alEnter, campo, entradaPlata, entradaTexto, html, poner, selector, valorDe } from '../dom.js';
import { estado } from '../estado.js';
import { icono } from '../iconos.js';
import { bolsillosDe, itemDe, mesDe, pendiente, porRecibirDe, porSepararDe, recibidoDe } from '../modelo.js';
import { agregarItem, desmarcar, editarItem, quitarItem, quitarLlegada, recibir } from '../movimientos.js';
import { fechaHablada, plata, sinTildes, texto } from '../util.js';
import { campoFecha, formularioDatos, hacer, mismoBolsillo, montoGrande, movimientos, pieHoja, radios } from './comunes.js';
import { aFijos } from './pagos.js';

/** «¿La guardaste en un bolsillo?»: bolsillos que ya tienes, pagos sin bolsillo o uno nuevo. */
function campoGuardar(monto, sugerido = '') {
  const mes = mesDe(estado);
  const bs = bolsillosDe(mes);
  const sueltos = mes.items.filter((i) => i.tipo === 'sale' && pendiente(i) && !i.bolsilloNombre && porSepararDe(i) > 0);
  const falta = {};
  bs.forEach((b) => { falta['b:' + b.nombre] = b.falta; });
  sueltos.forEach((i) => { falta['i:' + i.id] = porSepararDe(i); });
  const sel = selector([
    ['', 'No, queda en mi disponible'],
    ...bs.map((b) => ['b:' + b.nombre, 'Bolsillo ' + b.nombre + (b.falta ? ' · le faltan ' + plata(b.falta) : ' · completo')]),
    ...sueltos.map((i) => ['i:' + i.id, 'Para pagar ' + i.nombre + ' · ' + plata(porSepararDe(i))]),
    ['nuevo', 'Otro bolsillo…'],
  ], sugerido in falta ? sugerido : '', () => ver());
  const cuanto = entradaPlata(null);
  const nombre = entradaTexto({ maxlength: 30, placeholder: 'Ej. Ahorro' });
  const caja = html`<div class="bloque" hidden></div>`;
  let tocado = false;
  cuanto.addEventListener('input', () => { tocado = true; });
  const sugerir = () => { if (!tocado) { const f = falta[sel.value]; cuanto.value = entradaPlata(f > 0 ? Math.min(valorDe(monto), f) : valorDe(monto) || null).value; } };
  const ver = () => {
    caja.hidden = !sel.value;
    tocado = false;
    poner(caja, sel.value === 'nuevo' ? campo('Nombre del bolsillo', nombre) : '', campo('¿Cuánto guardaste ahí?', cuanto));
    sugerir();
  };
  monto.addEventListener('input', sugerir);
  ver();
  return {
    nodo: html`<div class="pila">${campo('¿La guardaste en un bolsillo?', sel)}${caja}</div>`,
    leer: () => {
      if (!sel.value) return { destino: '', guardar: 0 };
      const n = mismoBolsillo(texto(nombre.value, 30));
      if (sel.value === 'nuevo' && !n) return 'Escribe el nombre del bolsillo.';
      if (!(valorDe(cuanto) > 0)) return 'Escribe cuánto guardaste en el bolsillo.';
      if (valorDe(cuanto) > valorDe(monto)) return 'No puedes guardar más de lo que te llegó.';
      return { destino: sel.value === 'nuevo' ? 'b:' + n : sel.value, guardar: valorDe(cuanto) };
    },
  };
}
const nombreDestino = (g) => (g.destino.startsWith('b:') ? g.destino.slice(2) : (itemDe(estado, g.destino.slice(2)) || {}).bolsilloNombre);

/** «Me llegó»: cuánto, cuándo y si lo guardaste en un bolsillo. */
export function hojaRecibir(id, { paso = false } = {}) {
  const it = itemDe(estado, id);
  if (!it) return;
  const falta = porRecibirDe(it);
  const monto = montoGrande(falta, { 'aria-label': '¿Cuánto te llegó?' });
  const mes = mesDe(estado);
  // Si es para pagar una deuda, o la nota nombra un bolsillo, se sugiere ese.
  const paraDeuda = it.paraDeuda && mes.items.filter((i) => i.tipo === 'sale' && i.deudaId === it.paraDeuda && pendiente(i)).sort((a, b) => porSepararDe(b) - porSepararDe(a))[0];
  const nota = sinTildes(it.nota);
  const conNota = bolsillosDe(mes).find((b) => nota.includes(sinTildes(b.nombre)));
  const guardar = campoGuardar(monto, paraDeuda ? (paraDeuda.bolsilloNombre ? 'b:' + paraDeuda.bolsilloNombre : 'i:' + paraDeuda.id) : conNota ? 'b:' + conNota.nombre : '');
  const fecha = campoFecha();
  const aparte = html`<div class="pila" hidden></div>`;
  let resto = null;
  monto.addEventListener('input', () => {
    const v = valorDe(monto);
    resto = null;
    aparte.hidden = !(v > 0) || v === falta;
    if (v > falta) poner(aparte, html`<p class="ayuda-txt">Son ${plata(v - falta)} más de lo que esperabas: suman a tu libre.</p>`);
    else if (v > 0 && v < falta) { resto = radios('resto', [['si', 'Me falta recibir ' + plata(falta - v), 'Queda en tu lista'], ['no', 'Eso fue todo', 'Ya no me va a llegar más']], 'si'); poner(aparte, resto.nodo); }
  });
  const pie = pieHoja('Listo, me llegó', () => {
    const v = valorDe(monto);
    const g = guardar.leer();
    if (!(v > 0)) return 'Escribe cuánto te llegó.';
    if (!fecha.valor()) return 'Revisa la fecha.';
    if (typeof g === 'string') return g;
    const datos = { monto: v, fecha: fecha.valor(), completo: !!resto && resto.valor() === 'no', ...g };
    hacer((s) => recibir(s, itemDe(s, id), datos), (t) => {
      const x = itemDe(estado, id);
      return ['Te llegaron ' + plata(v) + ': ' + x.nombre, (x.hecho ? '' : 'Faltan ' + plata(porRecibirDe(x)) + '. ') + (g.guardar ? 'Guardaste ' + plata(g.guardar) + ' en ' + nombreDestino(g) + '. ' : '') + 'Disponible: ' + plata(t.cuenta) + '.'];
    });
    return undefined;
  });
  alEnter(monto, pie.aceptar);
  (paso ? pasoHoja : abrirHoja)('Me llegó: ' + it.nombre, html`<div class="pila">${campo('¿Cuánto te llegó?', monto)}${aparte}${guardar.nodo}${fecha.nodo}${pie.nodo}</div>`);
}

/** Plata que no estaba en la lista y ya la tienes. */
export function hojaRecibida({ paso = false } = {}) {
  const nombre = entradaTexto({ maxlength: 40, placeholder: 'Ej. un turno, una venta', enterkeyhint: 'next', 'data-foco': '' });
  const monto = montoGrande(null, { 'aria-label': '¿Cuánto te llegó?' });
  monto.removeAttribute('data-foco');
  const guardar = campoGuardar(monto);
  const fecha = campoFecha();
  const pie = pieHoja('Listo, me llegó', () => {
    const v = valorDe(monto);
    const n = texto(nombre.value, 40);
    const g = guardar.leer();
    if (!n) return 'Escribe qué fue.';
    if (!(v > 0)) return 'Escribe cuánto te llegó.';
    if (!fecha.valor()) return 'Revisa la fecha.';
    if (typeof g === 'string') return g;
    hacer((s) => { const it = agregarItem(s, 'entra', { nombre: n, valor: v }); recibir(s, it, { monto: v, fecha: fecha.valor(), ...g }); },
      (t) => ['Te llegaron ' + plata(v) + ': ' + n, (g.guardar ? 'Guardaste ' + plata(g.guardar) + ' en ' + nombreDestino(g) + '. ' : '') + 'Disponible: ' + plata(t.cuenta) + ' · Libre: ' + plata(t.libre) + '.']);
    return undefined;
  });
  alEnter(monto, pie.aceptar);
  (paso ? pasoHoja : abrirHoja)('Me llegó plata', html`<div class="pila">${campo('¿Qué fue?', nombre)}${campo('¿Cuánto te llegó?', monto)}${guardar.nodo}${fecha.nodo}${pie.nodo}</div>`);
}

/** Algo que vas a recibir más adelante. */
export function hojaNuevaEntrada() {
  const f = formularioDatos({ tipo: 'entra' }, { esNuevo: true, ejemplo: 'Ej. Turno extra' });
  const fijo = html`<input type="checkbox">`;
  const pie = pieHoja('Agregar entrada', () => {
    const c = f.leer();
    if (typeof c === 'string') return c;
    hacer((s) => { const it = agregarItem(s, 'entra', c); if (fijo.checked) aFijos(s, it); }, (t) => ['Vas a recibir ' + plata(c.valor) + ': ' + c.nombre, 'Tu libre ahora es ' + plata(t.libre) + '. Cuando llegue, toca «Me llegó».']);
    return undefined;
  });
  alEnter(f.alEnter, pie.aceptar);
  abrirHoja('Voy a recibir', html`<div class="pila">${f.nodo}<label class="interruptor"><span>Se repite cada mes<small>Se carga solo cuando empiezas un mes nuevo</small></span>${fijo}</label>${pie.nodo}</div>`);
}

/** Tocar el nombre de una entrada. */
export function hojaEntrada(id) {
  const it = itemDe(estado, id);
  if (!it) return;
  const llegadas = it.llegadas.length ? html`<div class="pila"><h3>Lo que ya te llegó</h3>${movimientos(it.llegadas.map((x) => ({
    titulo: fechaHablada(x.fecha), valor: plata(x.valor),
    quitar: () => hacer((s) => quitarLlegada(itemDe(s, id), x.id), (t) => ['Quitaste ' + plata(x.valor) + ' de ' + it.nombre, 'Disponible: ' + plata(t.cuenta) + '.']),
  })))}</div>` : '';
  const quitar = html`<button type="button" class="btn peligro" onclick=${() => hacer((s) => quitarItem(s, id), (t) => ['Quitaste: ' + it.nombre, 'Tu libre ahora es ' + plata(t.libre) + '.'])}>Quitar</button>`;
  if (it.hecho) {
    abrirHoja(it.nombre, html`<div class="pila">
      <p class="medio num">${plata(it.valor)}</p>
      <p class="linea-ok">${icono('listo')}Te llegó ${fechaHablada(it.fecha_hecho).toLowerCase()}</p>
      ${it.nota ? html`<p class="ayuda-txt">${it.nota}</p>` : ''}${llegadas}
      <div class="hoja-ok"><button type="button" class="btn" onclick=${() => hacer((s) => desmarcar(itemDe(s, id)), (t) => ['Desmarcaste: ' + it.nombre, 'Volvió a lo que te falta recibir. Disponible: ' + plata(t.cuenta) + '.'])}>No me ha llegado: desmarcar</button>${quitar}</div></div>`);
    return;
  }
  const f = formularioDatos(it);
  const pie = pieHoja('Guardar cambios', () => {
    const c = f.leer();
    if (typeof c === 'string') return c;
    hacer((s) => editarItem(s, itemDe(s, id), c), (t) => ['Guardado: ' + c.nombre, 'Tu libre ahora es ' + plata(t.libre) + '.']);
    return undefined;
  }, quitar);
  alEnter(f.alEnter, pie.aceptar);
  abrirHoja(it.nombre, html`<div class="pila">${recibidoDe(it) > 0 ? html`<p class="ayuda-txt">Te han llegado <b>${plata(recibidoDe(it))}</b> y faltan <b>${plata(porRecibirDe(it))}</b>.</p>` : ''}${f.nodo}${llegadas}${pie.nodo}</div>`);
}
