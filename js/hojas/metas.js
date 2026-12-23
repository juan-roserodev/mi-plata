/* Mi plata — hojas de las metas de ahorro. */
import { abrirHoja } from '../avisos.js';
import { alEnter, campo, entradaPlata, entradaTexto, html, valorDe } from '../dom.js';
import { estado } from '../estado.js';
import { infoMeta, mesDe, metaDe, totales } from '../modelo.js';
import { agregarItem, ajustarMeta, eliminarMeta, pagar, sacarDeMeta } from '../movimientos.js';
import { hoyISO, nuevoId, plata, texto } from '../util.js';
import { hacer, montoGrande, pieHoja, radios } from './comunes.js';

const lleva = (id) => { const m = metaDe(estado, id); return 'Llevas ' + plata(infoMeta(estado, m).ahorrado) + ' de ' + plata(m.meta) + '.'; };

export function hojaMeta(id) {
  const m = metaDe(estado, id) || { nombre: '', meta: null, porRecibir: 0, porRecibirNota: '', nota: '' };
  const ahorrado = id ? infoMeta(estado, m).ahorrado : 0;
  const nombre = entradaTexto({ maxlength: 40, value: m.nombre, placeholder: 'Ej. Fondo de emergencia', ...(id ? {} : { 'data-foco': '' }) });
  const meta = entradaPlata(m.meta);
  const llevo = entradaPlata(id ? ahorrado : null);
  const porRecibir = entradaPlata(m.porRecibir || null, { placeholder: 'Opcional' });
  const quien = entradaTexto({ maxlength: 80, value: m.porRecibirNota || '', placeholder: 'Ej. me lo debe mi mamá' });
  const nota = entradaTexto({ maxlength: 200, value: m.nota || '', placeholder: 'Opcional' });
  const pie = pieHoja(id ? 'Guardar cambios' : 'Crear meta', () => {
    const n = texto(nombre.value, 40);
    if (!n) return 'Escribe para qué ahorras.';
    if (!(valorDe(meta) > 0)) return 'Escribe cuánto quieres juntar.';
    const datos = { nombre: n, meta: valorDe(meta), porRecibir: valorDe(porRecibir), porRecibirNota: texto(quien.value, 80), nota: texto(nota.value, 200) };
    let nuevoIdMeta = id;
    hacer((s) => {
      if (id) { const x = metaDe(s, id); Object.assign(x, datos); ajustarMeta(s, x, valorDe(llevo)); } else { nuevoIdMeta = nuevoId('mt'); s.metas.push({ id: nuevoIdMeta, ahorradoInicial: valorDe(llevo), movs: [], ...datos }); }
    }, () => [(id ? 'Guardado: ' : 'Creaste la meta: ') + n, lleva(nuevoIdMeta)]);
    return undefined;
  }, id ? html`<button type="button" class="btn peligro" onclick=${() => hacer((s) => eliminarMeta(s, id), ['Eliminaste la meta: ' + m.nombre, ''])}>Eliminar</button>` : null);
  alEnter(llevo, pie.aceptar);
  abrirHoja(id ? m.nombre : 'Nueva meta', html`<div class="pila">
    ${campo('¿Para qué ahorras?', nombre)}
    <div class="dos">${campo('¿Cuánto quieres juntar?', meta)}${campo('¿Cuánto llevas?', llevo)}</div>
    ${campo('Plata que te van a dar para esto', porRecibir)}${campo('¿Quién te la va a dar?', quien)}${campo('Nota', nota)}${pie.nodo}</div>`);
}

export function hojaSumarMeta(id) {
  const m = metaDe(estado, id);
  const t = totales(mesDe(estado));
  const i = infoMeta(estado, m);
  const monto = montoGrande(null, { 'aria-label': '¿Cuánto ahorraste?' });
  const origen = radios('origen', [
    ['si', 'Salió de mi disponible', 'Tienes ' + plata(t.cuenta) + '. Baja tu libre'],
    ...(m.porRecibir > 0 ? [['espera', 'Me llegó lo que estaba esperando', 'Faltan por llegarte ' + plata(m.porRecibir)]] : []),
    ['no', 'De otra parte', 'No toca tu disponible'],
  ], 'si');
  const pie = pieHoja('Sumar a la meta', () => {
    const v = valorDe(monto);
    if (!(v > 0)) return 'Escribe cuánto ahorraste.';
    const de = origen.valor();
    hacer((s) => {
      const x = metaDe(s, id);
      if (de === 'si') { pagar(s, agregarItem(s, 'sale', { nombre: texto('Ahorro para ' + x.nombre, 40), valor: v, destino: 'm:' + id }), { monto: v }); return; }
      if (de === 'espera') x.porRecibir = Math.max(0, x.porRecibir - v);
      x.movs.push({ id: nuevoId('mm'), fecha: hoyISO(), valor: v, nota: de === 'espera' ? x.porRecibirNota || 'Lo que estaba pendiente' : '' });
    }, () => ['Sumaste ' + plata(v) + ' a ' + m.nombre, lleva(id)]);
    return undefined;
  });
  alEnter(monto, pie.aceptar);
  abrirHoja('Ahorré para ' + m.nombre, html`<div class="pila">${campo('¿Cuánto?', monto)}<p class="ayuda-txt">Llevas <b>${plata(i.ahorrado)}</b> de ${plata(m.meta)}.</p><p class="legend">¿De dónde salió?</p>${origen.nodo}${pie.nodo}</div>`);
}

export function hojaSacarMeta(id) {
  const m = metaDe(estado, id);
  const i = infoMeta(estado, m);
  const monto = montoGrande(null, { 'aria-label': '¿Cuánto sacaste?' });
  const nota = entradaTexto({ maxlength: 60, placeholder: 'Ej. la cuota de la moto' });
  const destino = radios('destino', [['si', 'Pasó a mi disponible', 'Para pagar o gastar desde ahí: sube tu libre'], ['no', 'Ya la gasté', 'Salió directo de la meta: no toca tu libre']], 'si');
  const pie = pieHoja('Sacar de la meta', () => {
    const v = valorDe(monto);
    if (!(v > 0)) return 'Escribe cuánto sacaste.';
    if (v > i.ahorrado) return 'En esta meta llevas ' + plata(i.ahorrado) + '.';
    hacer((s) => sacarDeMeta(s, metaDe(s, id), { valor: v, aDisponible: destino.valor() === 'si', nota: texto(nota.value) }), (t) => ['Sacaste ' + plata(v) + ' de ' + m.nombre, lleva(id) + (destino.valor() === 'si' ? ' Disponible: ' + plata(t.cuenta) + '.' : '')]);
    return undefined;
  });
  alEnter(monto, pie.aceptar);
  abrirHoja('Saqué plata de ' + m.nombre, html`<div class="pila">${campo('¿Cuánto?', monto)}<p class="ayuda-txt">Llevas <b>${plata(i.ahorrado)}</b>.</p>${destino.nodo}${campo('¿Para qué? (opcional)', nota)}${pie.nodo}</div>`);
}
