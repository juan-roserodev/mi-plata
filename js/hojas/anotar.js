/* Mi plata — el botón «Anotar» y el formulario de gastos. */
import { abrirHoja, opciones, pasoHoja } from '../avisos.js';
import { CATEGORIAS } from '../categorias.js';
import { $$, alEnter, campo, entradaPlata, entradaTexto, html, poner, valorDe } from '../dom.js';
import { estado } from '../estado.js';
import { icono } from '../iconos.js';
import { bolsillosDe, cuandoSePaga, deudaDe, gastosDe, infoDeuda, mesDe, pendiente, porRecibirDe, restoDe, semaforo, semaforosDe, tarjetasDe, totales } from '../modelo.js';
import { borrarGasto, editarGasto, gastar } from '../movimientos.js';
import { fraseTopeEn, semaforito } from '../semaforos.js';
import { fechaCorta, fechaHablada, fraseLibre, hoyISO, nuevoId, plata, plural, texto } from '../util.js';
import { campoFecha, hacer, montoGrande, pieHoja, radios } from './comunes.js';
import { hojaDeuda } from './deudas.js';
import { hojaRecibida, hojaRecibir } from './entradas.js';
import { hojaMeter, hojaNuevoBolsillo, hojaSacar } from './bolsillos.js';
import { hojaPagar } from './pagos.js';

/* ---------- ¿Qué pasó con tu plata? ---------- */
export function hojaAnotar() {
  const mes = mesDe(estado);
  const porPagar = mes.items.filter((i) => i.tipo === 'sale' && pendiente(i));
  const porRecibir = mes.items.filter((i) => i.tipo === 'entra' && pendiente(i));
  const conTarjeta = tarjetasDe(estado)[0];
  abrirHoja('¿Qué pasó con tu plata?', opciones([
    { icono: 'gastos', titulo: 'Gasté', detalle: 'Comida, transporte, un antojo…', color: 'cuenta', al: () => hojaGasto({ paso: true }) },
    { icono: 'tarjeta', titulo: 'Compré con la tarjeta de crédito', detalle: 'Suma a lo que debes y la pagas después', color: 'deuda', al: () => (conTarjeta ? hojaGasto({ con: 'd:' + conTarjeta.id, paso: true }) : hojaDeuda(null, { clase: 'tarjeta', paso: true })) },
    { icono: 'listo', titulo: 'Pagué una cuenta', detalle: porPagar.length ? plural(porPagar.length, 'pago pendiente', 'pagos pendientes') + ' este mes' : 'De tu lista de pagos del mes', color: 'libre', al: hojaPague },
    { icono: 'recibir', titulo: 'Me llegó plata', detalle: porRecibir.length ? 'Esperas ' + plata(porRecibir.reduce((t, i) => t + porRecibirDe(i), 0)) : 'Salario, turnos, algo que te debían', color: 'libre', al: hojaMeLlego },
    { icono: 'bolsillo', titulo: 'Moví plata de un bolsillo', detalle: 'Metí, saqué o la pasé a otro', color: 'bolsillo', al: hojaMoviBolsillo },
  ]));
}

/** «Pagué», «Me llegó» y «Bolsillo»: primero preguntan cuál. */
export function hojaPague() {
  const items = mesDe(estado).items.filter((i) => i.tipo === 'sale' && pendiente(i)).sort((a, b) => a.orden - b.orden);
  pasoHoja('¿Qué pagaste?', html`<div class="pila">
    ${items.length ? opciones(items.map((i) => ({ icono: i.deudaId ? 'tarjeta' : i.metaId ? 'meta' : 'pagos', color: i.deudaId ? 'deuda' : i.metaId ? 'ahorro' : '', titulo: i.nombre, valor: plata(restoDe(i)), al: () => hojaPagar(i.id, { paso: true }) }))) : html`<p class="ayuda-txt">No tienes pagos pendientes este mes.</p>`}
    <button type="button" class="link" onclick=${() => hojaGasto({ paso: true })}>${icono('gastos')}No está en la lista: anotarlo como gasto</button></div>`);
}
export function hojaMeLlego() {
  const items = mesDe(estado).items.filter((i) => i.tipo === 'entra' && pendiente(i)).sort((a, b) => a.orden - b.orden);
  if (!items.length) { hojaRecibida({ paso: true }); return; }
  pasoHoja('¿Qué te llegó?', html`<div class="pila">
    ${opciones(items.map((i) => ({ icono: 'recibir', color: 'libre', titulo: i.nombre, valor: plata(porRecibirDe(i)), al: () => hojaRecibir(i.id, { paso: true }) })))}
    <button type="button" class="link" onclick=${() => hojaRecibida({ paso: true })}>${icono('sumar')}Otra plata que no estaba esperando</button></div>`);
}
export function hojaMoviBolsillo() {
  const bs = bolsillosDe(mesDe(estado));
  const conPlata = bs.some((b) => b.total > 0);
  pasoHoja('¿Qué hiciste con el bolsillo?', opciones([
    { icono: 'entradas', color: 'bolsillo', titulo: 'Metí plata', detalle: 'De mi disponible o de otro bolsillo', al: () => (bs.length ? hojaMeter(null, { paso: true }) : hojaNuevoBolsillo({ paso: true })) },
    ...(conPlata ? [{ icono: 'pasar', color: 'bolsillo', titulo: 'Saqué plata o la pasé a otro', detalle: 'Para pagar, para gastar o para devolverla', al: () => hojaSacar(null, { paso: true }) }] : []),
    { icono: 'sumar', color: 'bolsillo', titulo: 'Abrí un bolsillo nuevo', detalle: 'Para guardar plata para algo', al: () => hojaNuevoBolsillo({ paso: true }) },
  ]));
}

/* ---------- Gasto ---------- */
/** Cuadrícula de categorías con sus motivos. Devuelve { nodo, categoria(), nota() }. */
function camposCategoria(categoria, notaInicial = '', alCambiar) {
  const nota = entradaTexto({ maxlength: 60, value: notaInicial, placeholder: 'Ej. almuerzo', enterkeyhint: 'done' });
  const motivos = html`<div class="chips"></div>`;
  const elegida = () => (caja.querySelector('input:checked') || {}).value;
  const verMotivos = () => {
    const c = CATEGORIAS.find((x) => x.nombre === elegida());
    poner(motivos, (c ? c.motivos : []).map((m) => html`<button type="button" class="chip" aria-pressed="false" onclick=${(e) => {
      const marcar = e.currentTarget.getAttribute('aria-pressed') !== 'true';
      $$('.chip', motivos).forEach((x) => x.setAttribute('aria-pressed', 'false'));
      e.currentTarget.setAttribute('aria-pressed', String(marcar));
      nota.value = marcar ? m : '';
    }}><span>${m}</span></button>`));
    motivos.hidden = !c || !c.motivos.length;
  };
  const caja = html`<fieldset onchange=${() => { verMotivos(); if (alCambiar) alCambiar(); }}><legend class="legend">¿En qué?</legend><div class="cats">${CATEGORIAS.map((c) => html`
    <label class="cat"><input type="radio" name="categoria" value=${c.nombre} checked=${c.nombre === categoria}><span>${icono(c.icono)}${c.nombre}</span></label>`)}</div></fieldset>`;
  verMotivos();
  return { nodo: html`<div class="pila">${caja}${motivos}</div>`, campoNota: campo('¿Qué fue? (opcional)', nota), categoria: elegida, nota: () => texto(nota.value), input: nota };
}

/** «¿Con qué pagaste?»: la billetera, la tarjeta y los bolsillos con plata, para tocar. */
function conQuePague(con, alCambiar) {
  const mes = mesDe(estado);
  const nombre = nuevoId('con');
  const opcion = (v, material, titulo, detalle) => html`<label class=${'fuente ' + material}><input type="radio" name=${nombre} value=${v} checked=${v === con}><span><b>${titulo}</b><small class="num">${detalle}</small></span></label>`;
  const nodo = html`<fieldset onchange=${alCambiar}><legend class="legend">¿Con qué pagaste?</legend><div class="fuentes">
    ${opcion('libre', 'de-cuero', 'Mi disponible', plata(totales(mes).cuenta))}
    ${tarjetasDe(estado).map((d) => opcion('d:' + d.id, 'de-plastico', d.nombre, 'Crédito: la pagas después'))}
    ${bolsillosDe(mes).filter((b) => b.total > 0).map((b) => opcion('b:' + b.nombre, 'de-jean', b.nombre, plata(b.total)))}</div></fieldset>`;
  return { nodo, valor: () => nodo.querySelector('input:checked').value };
}

/** Cómo queda el tope de esa categoría con este gasto, antes de anotarlo. */
function verTope(caja, categoria, valor) {
  const x = semaforosDe(estado).find((y) => y.categoria === categoria);
  caja.hidden = !x;
  if (!x) return;
  const y = { ...x, ...semaforo(x.gastado + valor, x.tope, mesDe(estado)) };
  const frase = x.queda >= 0 && y.queda < 0 ? 'Con este gasto te pasas ' + plata(-y.queda) + ' en ' + categoria + '.' : valor > 0 ? fraseTopeEn(y).replace('te quedan', 'te quedarían') : fraseTopeEn(y);
  poner(caja, semaforito(y.color), html`<p>${frase}</p>`);
}

/** Anotar un gasto. con: 'libre', 'b:bolsillo' o 'd:tarjeta'. */
export function hojaGasto({ con = 'libre', paso = false } = {}) {
  const s = estado;
  const esTarjeta = con.startsWith('d:');
  const monto = montoGrande(null, { 'aria-label': '¿Cuánto fue?' });
  const tope = html`<div class="con-tope" role="status" hidden></div>`;
  const cat = camposCategoria('', '', () => verTope(tope, cat.categoria(), valorDe(monto)));
  monto.addEventListener('input', () => verTope(tope, cat.categoria(), valorDe(monto)));
  const fecha = campoFecha();
  const detalle = html`<div class="pila" hidden></div>`;
  let prestado = null;

  const fuente = conQuePague(con, () => verDetalle());
  const bolsillo = () => (fuente.valor().startsWith('b:') ? bolsillosDe(mesDe(s)).find((b) => b.nombre === fuente.valor().slice(2)) : null);
  const tarjeta = () => (fuente.valor().startsWith('d:') ? deudaDe(s, fuente.valor().slice(2)) : null);
  function verDetalle() {
    prestado = null;
    const b = bolsillo();
    const d = tarjeta();
    detalle.hidden = !b && !d;
    if (b) {
      prestado = radios('prestado', [
        ['no', 'Era para eso', 'Lo que guardaste ahí. No toca tu libre.'],
        ['si', 'La tomé prestada', 'Era para otra cosa: sale de tu libre y te recuerdo reponerla.'],
      ], 'no');
      poner(detalle, html`<p class="legend">¿Para qué era la plata de ese bolsillo?</p>`, prestado.nodo);
    } else if (d) {
      const cuando = cuandoSePaga(d, hoyISO());
      poner(detalle, html`<p class="ayuda-txt">Suma a lo que debes en ${d.nombre} y no toca tu disponible.${cuando ? html` Una compra de hoy se paga ~<b>${fechaCorta(cuando)}</b>.` : ''}</p>`);
    }
  }
  verDetalle();

  const quien = entradaTexto({ maxlength: 25, placeholder: 'Ej. mi mamá' });
  const cuanto = entradaPlata(null, { placeholder: 'Todo' });
  const cajaDevuelve = html`<div class="bloque" hidden>${html`<div class="dos ancha">${campo('¿Quién?', quien)}${campo('¿Cuánto?', cuanto)}</div>`}<p class="ayuda-txt">Queda en Entradas como plata que te falta recibir.</p></div>`;
  const devuelve = html`<input type="checkbox" onchange=${() => { cajaDevuelve.hidden = !devuelve.checked; if (devuelve.checked) quien.focus(); }}>`;

  const pie = pieHoja(esTarjeta ? 'Anotar compra' : 'Anotar gasto', () => {
    const valor = valorDe(monto);
    const f = fecha.valor();
    const b = bolsillo();
    const d = tarjeta();
    const esPrestado = !!prestado && prestado.valor() === 'si';
    if (!(valor > 0)) return 'Escribe cuánto fue.';
    if (!cat.categoria()) return 'Toca en qué fue.';
    if (!f) return 'Revisa la fecha.';
    if (b && esPrestado && valor > b.total) return 'En ese bolsillo solo hay ' + plata(b.total) + '.';
    if (devuelve.checked && !texto(quien.value)) return 'Escribe quién te lo devuelve.';
    if (devuelve.checked && valorDe(cuanto) > valor) return 'No te pueden devolver más de lo que fue.';
    const datos = { valor, categoria: cat.categoria(), nota: cat.nota(), fecha: f, con: fuente.valor(), prestado: esPrestado, devuelve: devuelve.checked ? { quien: texto(quien.value, 25), valor: valorDe(cuanto) || valor } : null };
    hacer((e) => gastar(e, datos), (tt) => {
      const luz = semaforosDe(estado).find((x) => x.categoria === datos.categoria);
      const extra = (luz ? ' ' + fraseTopeEn(luz) : '') + (datos.devuelve ? ' ' + datos.devuelve.quien + ' te debe ' + plata(datos.devuelve.valor) + '.' : '');
      const tit = (d ? 'Compra anotada: ' : 'Anotado: ') + datos.categoria + ' ' + plata(valor);
      if (d) return [tit, 'Ahora debes ' + plata(infoDeuda(estado, deudaDe(estado, d.id)).saldo) + ' en ' + d.nombre + '.' + extra];
      if (b && esPrestado) return [tit, 'Repón ' + plata(valor) + ' en el bolsillo ' + b.nombre + '. ' + fraseLibre(tt.libre) + extra];
      if (b) return [tit, 'Salió del bolsillo ' + b.nombre + '. Tu libre sigue en ' + plata(tt.libre) + '.' + extra];
      return [tit, fraseLibre(tt.libre) + extra];
    });
    return undefined;
  });
  pie.nodo.prepend(tope); // junto al botón, para que se vea siempre
  alEnter(cat.input, pie.aceptar);

  const contenido = html`<div class="pila">
    ${campo('¿Cuánto?', monto)}
    ${fuente.nodo}${detalle}
    ${cat.nodo}
    <div class="dos ancha">${cat.campoNota}${fecha.nodo}</div>
    <label class="interruptor"><span>Alguien me lo devuelve<small>Todo o una parte</small></span>${devuelve}</label>
    ${cajaDevuelve}
    ${pie.nodo}</div>`;
  (paso ? pasoHoja : abrirHoja)(esTarjeta ? 'Compré con la tarjeta' : 'Gasté', contenido);
}

/** Ver, corregir o borrar algo que ya anotaste. */
export function hojaEditarGasto(id) {
  const g = gastosDe(estado).find((x) => x.id === id);
  if (!g) return;
  const monto = montoGrande(g.valor, { 'aria-label': '¿Cuánto fue?' });
  monto.removeAttribute('data-foco');
  const enLista = CATEGORIAS.some((c) => c.nombre === g.categoria);
  const cat = camposCategoria(enLista ? g.categoria : '', g.nota);
  const fecha = campoFecha(g.fecha);
  const deBolsillo = g.clase === 'bolsillo';
  const origen = g.clase === 'libre' ? 'Salió de tu disponible.' : deBolsillo ? 'Salió del bolsillo ' + g.bolsillo + '.' : 'Compra con ' + g.tarjeta + '.';
  const pie = pieHoja('Guardar cambios', () => {
    const valor = valorDe(monto);
    if (!(valor > 0)) return 'Escribe cuánto fue.';
    if (!fecha.valor()) return 'Revisa la fecha.';
    const c = { valor, categoria: cat.categoria() || g.categoria, nota: cat.nota(), fecha: fecha.valor() };
    hacer((s) => editarGasto(s, g, c), (t) => ['Guardado: ' + c.categoria + ' ' + plata(deBolsillo ? g.valor : valor), fraseLibre(t.libre)]);
    return undefined;
  }, html`<button type="button" class="btn peligro" onclick=${() => hacer((s) => borrarGasto(s, g), (t) => ['Borraste ' + g.categoria + ' ' + plata(g.valor), deBolsillo ? 'La plata volvió al bolsillo ' + g.bolsillo + '.' : fraseLibre(t.libre)])}>Borrar</button>`);
  pasoHoja(g.clase === 'tarjeta' ? 'Editar compra' : 'Editar gasto', html`<div class="pila">
    <p class="ayuda-txt">${fechaHablada(g.fecha)}. ${origen}</p>
    ${deBolsillo ? html`<p class="medio num">${plata(g.valor)}</p>` : campo('¿Cuánto?', monto)}
    ${cat.nodo}<div class="dos ancha">${cat.campoNota}${fecha.nodo}</div>${pie.nodo}</div>`);
}
