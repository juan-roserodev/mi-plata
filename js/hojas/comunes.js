/* Mi plata — piezas que comparten los formularios. */
import { aviso, cerrarHoja } from '../avisos.js';
import { entradaPlata, entradaTexto, campo, html, poner, selector, valorDe } from '../dom.js';
import { fajo } from '../billetes.js';
import { cambiar, estado } from '../estado.js';
import { icono } from '../iconos.js';
import { bolsillosDe, mesDe, nombreBolsillo, pendiente, totales } from '../modelo.js';
import { destinoDe } from '../movimientos.js';
import { fechaCorta, hoyISO, isoValido, miles, nuevoId, plata, sinTildes, suma, sumarDias, texto } from '../util.js';

/** Hace un cambio, cierra la hoja y avisa con la opción de deshacer.
    mensaje: [título, detalle] o una función que recibe los totales ya actualizados. */
export function hacer(mutar, mensaje) {
  const deshacer = cambiar(mutar);
  if (!deshacer) return;
  cerrarHoja();
  const [titulo, detalle] = typeof mensaje === 'function' ? mensaje(totales(mesDe(estado))) : mensaje;
  aviso(titulo, detalle, deshacer);
}

/** El campo grande de «¿Cuánto?». Debajo muestra los billetes que lo arman. Para cambiarlo desde el código: monto.cambiar(valor). */
export function montoGrande(valor, atributos = {}) {
  const i = entradaPlata(valor, { class: 'input monto', 'data-foco': '', enterkeyhint: 'done', ...atributos });
  i.fajo = html`<span class="fajo" aria-hidden="true"></span>`;
  const pintar = () => poner(i.fajo, fajo(valorDe(i)));
  i.addEventListener('input', pintar);
  i.cambiar = (v) => { i.value = v > 0 ? miles(v) : ''; pintar(); };
  pintar();
  return i;
}

/** Botón final de la hoja. alAceptar devuelve un texto si algo falta. */
export function pieHoja(textoBoton, alAceptar, extra) {
  const error = html`<p class="error" role="alert" hidden></p>`;
  const aceptar = () => {
    const falta = alAceptar();
    error.hidden = typeof falta !== 'string';
    error.textContent = typeof falta === 'string' ? falta : '';
  };
  return { aceptar, nodo: html`<div class="hoja-ok">${error}<div class="hoja-ok-fila">${extra}<button type="button" class="btn" onclick=${aceptar}>${textoBoton}</button></div></div>` };
}

/** Hoy, ayer u otro día. */
export function campoFecha(inicial = hoyISO(), etiqueta = '¿Cuándo?') {
  const hoy = hoyISO();
  const ayer = sumarDias(hoy, -1);
  const otra = entradaTexto({ type: 'date', max: hoy, value: inicial, 'aria-label': 'Fecha' });
  otra.hidden = inicial === hoy || inicial === ayer;
  const sel = selector([['hoy', 'Hoy'], ['ayer', 'Ayer, ' + fechaCorta(ayer)], ['otro', 'Otro día…']], inicial === hoy ? 'hoy' : inicial === ayer ? 'ayer' : 'otro', () => { otra.hidden = sel.value !== 'otro'; if (!otra.hidden) otra.focus(); });
  return {
    nodo: html`<div class="pila">${campo(etiqueta, sel)}${otra}</div>`,
    valor: () => (sel.value === 'hoy' ? hoy : sel.value === 'ayer' ? ayer : isoValido(otra.value) && otra.value <= hoy ? otra.value : null),
  };
}

/** Radios: [[valor, título, detalle]] */
export function radios(nombre, opciones, elegido, alCambiar) {
  const id = nombre + nuevoId('');
  const nodo = html`<div class="radios" role="radiogroup" onchange=${() => alCambiar && alCambiar(valor())}>${opciones.map(([v, t, d]) => html`
    <label class="radio"><input type="radio" name=${id} value=${v} checked=${v === elegido}><span>${t}${d ? html`<small>${d}</small>` : ''}</span></label>`)}</div>`;
  const valor = () => (nodo.querySelector('input:checked') || {}).value;
  return { nodo, valor };
}

/** Si ya tienes un bolsillo o un pago con ese nombre (aunque cambien las mayúsculas o las tildes), es el mismo. */
export function mismoBolsillo(n) {
  const mes = mesDe(estado);
  const nombres = [...bolsillosDe(mes).map((b) => b.nombre), ...mes.items.filter((i) => i.tipo === 'sale' && pendiente(i)).map(nombreBolsillo)];
  return nombres.find((x) => sinTildes(x) === sinTildes(n)) || n;
}

/** Nombre del bolsillo, con los que ya tienes a la mano. */
export function campoBolsillo(inicial, etiqueta = '¿En qué bolsillo?') {
  const input = entradaTexto({ maxlength: 30, value: inicial || '', placeholder: 'Ej. Moto', enterkeyhint: 'done' });
  const nombres = [...new Set(estado.meses.flatMap((m) => m.items).map((i) => i.bolsilloNombre).filter(Boolean))].filter((n) => n !== inicial).slice(-6);
  return {
    nodo: html`<div class="pila">${campo(etiqueta, input)}${nombres.length ? html`<div class="chips">${nombres.map((n) => html`<button type="button" class="chip" onclick=${() => { input.value = n; }}><span>${n}</span></button>`)}</div>` : ''}</div>`,
    valor: () => mismoBolsillo(texto(input.value, 30)),
  };
}

/** Descuentos sobre un valor: «le mando 1.000.000 menos el gimnasio y el mercado». */
export function editorDescuentos(descuentos, alCambiar) {
  const filas = [];
  const cont = html`<div class="pila"></div>`;
  const total = () => suma(filas, (f) => valorDe(f.valor));
  const agregar = (d = {}) => {
    const f = { nombre: entradaTexto({ maxlength: 40, placeholder: 'Ej. gimnasio', value: d.nombre || '', 'aria-label': 'Qué descuentas' }), valor: entradaPlata(d.valor, { 'aria-label': 'Cuánto descuentas' }) };
    f.nodo = html`<div class="resta">${f.nombre}${f.valor}<button type="button" class="x" aria-label="Quitar descuento" onclick=${() => { filas.splice(filas.indexOf(f), 1); f.nodo.remove(); alCambiar(); }}>${icono('cerrar')}</button></div>`;
    f.valor.addEventListener('input', alCambiar);
    filas.push(f);
    cont.append(f.nodo);
    return f;
  };
  (descuentos || []).forEach(agregar);
  return {
    nodo: html`<div class="pila">${cont}<button type="button" class="link" onclick=${() => { agregar().nombre.focus(); alCambiar(); }}>${icono('sumar')}Descontarle algo</button></div>`,
    total,
    hay: () => filas.length > 0,
    valor: () => filas.filter((f) => valorDe(f.valor) > 0).map((f) => ({ id: nuevoId('dc'), nombre: texto(f.nombre.value, 40) || 'Descuento', valor: valorDe(f.valor) })),
  };
}

/** Nombre, valor (con descuentos), a dónde va y nota. Sirve para pagos, entradas, fijos y extras del plan.
    soloValor: deja cambiar únicamente el valor y sus descuentos. */
export function formularioDatos(x, { esNuevo = false, conAuto = true, soloValor = false, ejemplo = 'Ej. Internet' } = {}) {
  const s = estado;
  const sale = x.tipo === 'sale';
  const nombre = entradaTexto({ maxlength: 40, value: x.nombre || '', placeholder: ejemplo, enterkeyhint: 'next', ...(esNuevo ? { 'data-foco': '' } : {}) });
  const valor = entradaPlata(x.valor > 0 || x.base > 0 ? (x.base != null ? x.base : x.valor) : null, { enterkeyhint: 'done' });
  const nota = entradaTexto({ maxlength: 120, value: x.nota || '', placeholder: 'Opcional' });
  const resultado = html`<p class="ayuda-txt" hidden></p>`;
  const verResultado = () => {
    resultado.hidden = !desc.hay();
    poner(resultado, plata(valorDe(valor)) + ' − ' + plata(desc.total()) + ' = ', html`<b>${plata(Math.max(0, valorDe(valor) - desc.total()))}</b>`);
  };
  const desc = editorDescuentos(x.descuentos, () => verResultado());
  valor.addEventListener('input', verResultado);

  const destinos = [['', 'Es un pago normal'], ...s.deudas.map((d) => ['d:' + d.id, 'Abona a la deuda: ' + d.nombre]), ...s.metas.map((m) => ['m:' + m.id, 'Va a la meta: ' + m.nombre])];
  const destino = selector(destinos, destinoDe(s, x), () => verAuto());
  const auto = selector([['', 'Un valor fijo'], ['saldo', 'Todo lo que debo (cambia solo)'], ['extracto', 'Solo el extracto (cambia solo)']], x.auto || '', () => verAuto());
  const campoValor = campo(desc.hay() ? 'Valor antes de descuentos' : 'Valor', valor);
  const campoAuto = campo('¿Cuánto vas a pagar?', auto);
  const cajaDesc = desc.nodo;
  const verAuto = () => {
    const esDeuda = destino.value.startsWith('d:');
    campoAuto.hidden = !(sale && conAuto && esDeuda) || soloValor;
    const seguir = !campoAuto.hidden && auto.value;
    campoValor.hidden = !!seguir;
    cajaDesc.hidden = !!seguir || !sale;
    if (seguir) resultado.hidden = true; else verResultado();
  };
  verAuto();
  return {
    nodo: html`<div class="pila">
      ${soloValor ? '' : campo(sale ? '¿Qué pagas?' : '¿Qué te entra?', nombre)}
      ${sale && !soloValor && destinos.length > 1 ? campo('¿A dónde va?', destino) : ''}
      ${campoAuto}${campoValor}${cajaDesc}${resultado}
      ${soloValor ? '' : campo('Nota', nota)}</div>`,
    leer: () => {
      const a = !campoAuto.hidden ? auto.value : '';
      const c = { nombre: texto(nombre.value, 40), nota: texto(nota.value, 120), destino: sale ? destino.value : '', auto: a, valor: valorDe(valor), descuentos: cajaDesc.hidden ? [] : desc.valor() };
      if (!c.nombre) return 'Escribe el nombre.';
      if (!a && !(c.valor > 0)) return 'Escribe un valor mayor que cero.';
      if (!a && suma(c.descuentos, (d) => d.valor) > c.valor) return 'Los descuentos son más que el valor.';
      return c;
    },
    alEnter: valor,
  };
}

/** Opciones de «¿con qué pagaste?» y de «¿de dónde sale?» con lo que hay en cada bolsillo. */
export const opcionesBolsillos = (filtro = () => true) => bolsillosDe(mesDe(estado)).filter(filtro).map((b) => ['b:' + b.nombre, 'Bolsillo ' + b.nombre + ' (' + plata(b.total) + ')']);

/** Lista de movimientos con su ×: [{ titulo, detalle, valor, tono, quitar }] */
export const movimientos = (movs) => html`<div class="lista">${movs.map((m) => html`
  <div class="linea con-x"><span class="linea-txt"><b>${m.titulo}</b>${m.detalle ? html`<span>${m.detalle}</span>` : ''}</span>
  <span class=${'linea-val ' + (m.tono || '')}>${m.valor}</span>
  ${m.quitar ? html`<button type="button" class="x" aria-label=${'Quitar ' + m.titulo} onclick=${m.quitar}>${icono('cerrar')}</button>` : html`<span></span>`}</div>`)}</div>`;
