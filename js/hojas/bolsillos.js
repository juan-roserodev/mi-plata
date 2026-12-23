/* Mi plata — hojas de los bolsillos: meter, sacar, pasar y abrir uno nuevo. */
import { abrirHoja, pasoHoja } from '../avisos.js';
import { CATEGORIAS } from '../categorias.js';
import { alEnter, barra, campo, entradaTexto, html, poner, selector, valorDe } from '../dom.js';
import { estado } from '../estado.js';
import { bolsillosDe, enBolsilloDe, mesDe, porSepararDe, totales } from '../modelo.js';
import { gastar, meterEn, pagar, pasarEntre, sacarDe } from '../movimientos.js';
import { fraseLibre, plata, suma, texto } from '../util.js';
import { hacer, mismoBolsillo, montoGrande, opcionesBolsillos, pieHoja, radios } from './comunes.js';

const bolsillo = (nombre) => bolsillosDe(mesDe(estado)).find((b) => b.nombre === nombre);
const resumen = (nombre, t) => { const b = bolsillo(nombre); return (b ? nombre + ': ' + plata(b.total) : nombre + ' quedó vacío') + ' · Disponible: ' + plata(t.cuenta) + '.'; };

/** Tocar un bolsillo: cuánto tiene, para qué es y qué hacer con él. */
export function hojaBolsillo(nombre) {
  const b = bolsillo(nombre);
  if (!b) return;
  const pagos = b.items.filter((i) => !i.apartado);
  const apartado = suma(b.items.filter((i) => i.apartado), enBolsilloDe);
  abrirHoja(b.nombre, html`<div class="pila">
    <div><p class="medio num">${plata(b.total)}</p><p class="ceja">${b.falta > 0 ? 'Le faltan ' + plata(b.falta) + ' para completar ' + plata(b.total + b.falta) : 'Está completo'}</p></div>
    ${b.falta > 0 ? barra([[b.total, 'c-bolsillo', 'Guardado']], b.total + b.falta) : ''}
    ${pagos.length || apartado ? html`<div class="lista">${pagos.map((i) => html`<div class="linea sin-ico"><span class="linea-txt"><b>${i.nombre}</b><span>${porSepararDe(i) > 0 ? 'Le faltan ' + plata(porSepararDe(i)) : 'Completo'}</span></span><span class="linea-val">${plata(enBolsilloDe(i))}</span></div>`)}
      ${apartado ? html`<div class="linea sin-ico"><span class="linea-txt"><b>Apartado</b><span>No cuenta en tu libre hasta que lo saques</span></span><span class="linea-val">${plata(apartado)}</span></div>` : ''}</div>` : ''}
    <div class="hoja-ok"><div class="btns"><button type="button" class="btn" onclick=${() => hojaMeter(b.nombre, { paso: true })}>Meter</button>${b.total > 0 ? html`<button type="button" class="btn sec" onclick=${() => hojaSacar(b.nombre, { paso: true })}>Sacar</button>` : ''}</div></div></div>`);
}

/** Meter plata en un bolsillo que ya existe. Sin nombre, primero pregunta cuál. */
export function hojaMeter(nombre, { paso = false } = {}) {
  const bs = bolsillosDe(mesDe(estado));
  const t = totales(mesDe(estado));
  const cual = nombre ? null : selector(bs.map((b) => [b.nombre, 'Bolsillo ' + b.nombre + ' (' + plata(b.total) + ')']), bs[0].nombre, () => cambiarBolsillo());
  const destino = () => bolsillo(nombre || cual.value);
  const monto = montoGrande(destino().falta || null, { 'aria-label': '¿Cuánto metiste?' });
  const desde = html`<div></div>`;
  let sel = null;
  const pista = html`<p class="ayuda-txt"></p>`;
  const revisar = () => {
    const b = destino();
    const v = valorDe(monto);
    const de = sel.value === 'libre' ? null : bolsillo(sel.value.slice(2));
    const alcanza = de ? de.total : t.cuenta;
    pista.classList.toggle('ojo', v > alcanza);
    poner(pista, v > alcanza ? 'Ahí solo hay ' + plata(alcanza) + '.'
      : v > b.falta ? [b.falta > 0 ? 'Ese bolsillo solo necesita ' + plata(b.falta) + ' más. ' : 'Ese bolsillo ya está completo. ', html`<b>${plata(v - b.falta)}</b>`, ' quedan apartados: ya no cuentan en tu libre.']
        : b.falta > 0 ? 'Al bolsillo le faltan ' + plata(b.falta) + '. Tu libre no cambia.' : 'Ese bolsillo ya está completo. Lo que metas de más queda apartado y baja tu libre.');
  };
  function cambiarBolsillo() {
    const b = destino();
    sel = selector([['libre', 'Mi disponible (' + plata(t.cuenta) + ')'], ...opcionesBolsillos((x) => x.total > 0 && x.nombre !== b.nombre)], 'libre', revisar);
    poner(desde, campo('¿De dónde salió?', sel));
    monto.cambiar(b.falta);
    revisar();
  }
  cambiarBolsillo();
  monto.addEventListener('input', revisar);
  const pie = pieHoja('Meter al bolsillo', () => {
    const v = valorDe(monto);
    const b = destino();
    if (!(v > 0)) return 'Escribe cuánto metiste.';
    const de = sel.value === 'libre' ? null : bolsillo(sel.value.slice(2));
    if (de && v > de.total) return 'En el bolsillo ' + de.nombre + ' solo hay ' + plata(de.total) + '.';
    hacer((s) => (de ? pasarEntre(s, de.nombre, b.nombre, v) : meterEn(s, b.nombre, v)), (tt) => [(de ? 'Pasaste ' : 'Metiste ') + plata(v) + ' al bolsillo ' + b.nombre, resumen(b.nombre, tt)]);
    return undefined;
  });
  alEnter(monto, pie.aceptar);
  (paso ? pasoHoja : abrirHoja)(nombre ? 'Meter plata en ' + nombre : 'Meter plata en un bolsillo', html`<div class="pila">${cual ? campo('¿A cuál?', cual) : ''}${campo('¿Cuánto metiste?', monto)}${pista}${desde}${pie.nodo}</div>`);
}

/** Sacar plata: para pagar lo que era, para otra cosa, para devolverla o para otro bolsillo. */
export function hojaSacar(nombre, { paso = false } = {}) {
  const bs = bolsillosDe(mesDe(estado)).filter((b) => b.total > 0);
  if (!bs.length) return;
  const cual = nombre ? null : selector(bs.map((b) => [b.nombre, 'Bolsillo ' + b.nombre + ' (' + plata(b.total) + ')']), bs[0].nombre, () => armar());
  const origen = () => bolsillo(nombre || cual.value);
  const monto = montoGrande(origen().total, { 'aria-label': '¿Cuánto sacaste?' });
  const cuerpo = html`<div class="pila"></div>`;
  let para = null;
  let extra = {};
  function armar() {
    const b = origen();
    const otros = bolsillosDe(mesDe(estado)).filter((x) => x.nombre !== b.nombre);
    const pagos = b.items.filter((i) => enBolsilloDe(i) > 0 && !i.apartado);
    monto.cambiar(b.total);
    para = radios('para', [
      ...pagos.map((i) => ['pago:' + i.id, 'Pagué ' + i.nombre, pagos.length > 1 ? 'Ahí tenías ' + plata(enBolsilloDe(i)) : 'Era para eso. No toca tu libre.']),
      ['disponible', 'Volvió a mi disponible', 'La saqué pero no la gasté'],
      ...(otros.length ? [['otro', 'La pasé a otro bolsillo']] : []),
      ['gasto', 'La gasté en otra cosa', pagos.length ? 'Sale de tu libre y te recuerdo reponerla' : 'Queda anotada como gasto'],
    ], pagos.length ? 'pago:' + pagos[0].id : 'disponible', () => verExtra());
    const caja = html`<div class="pila"></div>`;
    const verExtra = () => {
      extra = {};
      if (para.valor() === 'otro') { extra.sel = selector(otros.map((x) => [x.nombre, 'Bolsillo ' + x.nombre + (x.falta ? ' (le faltan ' + plata(x.falta) + ')' : '')]), otros[0].nombre); poner(caja, campo('¿A cuál?', extra.sel)); return; }
      if (para.valor() === 'gasto') {
        extra.cat = selector(CATEGORIAS.map((c) => [c.nombre, c.nombre]), 'Comida');
        extra.nota = entradaTexto({ maxlength: 60, placeholder: 'Ej. almuerzo' });
        poner(caja, html`<div class="dos">${campo('¿En qué?', extra.cat)}${campo('¿Qué fue?', extra.nota)}</div>`);
        return;
      }
      if (para.valor().startsWith('pago:')) { extra.nota = entradaTexto({ maxlength: 40, placeholder: 'Ej. gasolina' }); poner(caja, campo('¿Para qué fue? (opcional)', extra.nota)); return; }
      poner(caja);
    };
    poner(cuerpo, html`<div class="pila"><p class="legend">¿Para dónde fue?</p>${para.nodo}</div>`, caja);
    verExtra();
  }
  armar();
  const pie = pieHoja('Listo', () => {
    const v = valorDe(monto);
    const b = origen();
    const que = para.valor();
    if (!(v > 0)) return 'Escribe cuánto sacaste.';
    if (v > b.total) return 'En ese bolsillo hay ' + plata(b.total) + '.';
    const nota = extra.nota ? texto(extra.nota.value) : '';
    if (que.startsWith('pago:')) {
      const id = que.slice(5);
      const it = b.items.find((i) => i.id === id);
      if (v > enBolsilloDe(it)) return 'Para ' + it.nombre + ' solo hay ' + plata(enBolsilloDe(it)) + ' guardados.';
      hacer((s) => pagar(s, mesDe(s).items.find((i) => i.id === id), { monto: v, fuente: 'bolsillo', nota }), (tt) => ['Sacaste ' + plata(v) + (nota ? ' para ' + nota : '') + ' de ' + b.nombre, resumen(b.nombre, tt)]);
    } else if (que === 'disponible') hacer((s) => { sacarDe(s, b.nombre, v); }, (tt) => [plata(v) + ' volvieron a tu disponible', resumen(b.nombre, tt)]);
    else if (que === 'otro') { const a = extra.sel.value; hacer((s) => { pasarEntre(s, b.nombre, a, v); }, () => ['Pasaste ' + plata(v) + ' de ' + b.nombre + ' a ' + a, b.nombre + ': ' + plata((bolsillo(b.nombre) || { total: 0 }).total) + ' · ' + a + ': ' + plata(bolsillo(a).total) + '.']); } else {
      const datos = { valor: v, categoria: extra.cat.value, nota, con: 'b:' + b.nombre, prestado: true };
      hacer((s) => gastar(s, datos), (tt) => ['Anotado: ' + datos.categoria + ' ' + plata(v), 'Salió del bolsillo ' + b.nombre + ': repónlo cuando puedas. ' + fraseLibre(tt.libre)]);
    }
    return undefined;
  });
  alEnter(monto, pie.aceptar);
  (paso ? pasoHoja : abrirHoja)(nombre ? 'Sacar plata de ' + nombre : 'Sacar plata de un bolsillo', html`<div class="pila">${cual ? campo('¿De cuál?', cual) : ''}${campo('¿Cuánto sacaste?', monto)}${cuerpo}${pie.nodo}</div>`);
}

/** Un bolsillo para algo que no está en tus pagos. */
export function hojaNuevoBolsillo({ paso = false } = {}) {
  const t = totales(mesDe(estado));
  const nombre = entradaTexto({ maxlength: 30, placeholder: 'Ej. Viaje', 'data-foco': '', enterkeyhint: 'next' });
  const monto = montoGrande(null, { 'aria-label': '¿Cuánto metiste?' });
  monto.removeAttribute('data-foco');
  const pie = pieHoja('Abrir bolsillo', () => {
    const n = mismoBolsillo(texto(nombre.value, 30));
    const v = valorDe(monto);
    if (!n) return 'Ponle un nombre.';
    if (!(v > 0)) return 'Escribe cuánto metiste.';
    hacer((s) => { meterEn(s, n, v); }, (tt) => ['Bolsillo ' + n + ': ' + plata(bolsillo(n).total), 'Disponible: ' + plata(tt.cuenta) + ' · Libre: ' + plata(tt.libre) + '.']);
    return undefined;
  });
  alEnter(monto, pie.aceptar);
  (paso ? pasoHoja : abrirHoja)('Bolsillo nuevo', html`<div class="pila">
    ${campo('¿Cómo se llama?', nombre)}${campo('¿Cuánto metiste?', monto)}
    <p class="ayuda-txt">Sale de tu disponible (${plata(t.cuenta)}) y ya no cuenta en tu libre. Si se llama igual que un pago de tu lista, queda guardado para ese pago.</p>${pie.nodo}</div>`);
}
