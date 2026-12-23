/* Mi plata — Próximo mes: cuánto te va a quedar libre, antes de que llegue. */
import { comoSeUsa, html, paso, titulo, volverA } from '../dom.js';
import { cambiar, estado } from '../estado.js';
import { icono } from '../iconos.js';
import { armarPlan, NOMBRE_SALDO, nombreBolsillo } from '../modelo.js';
import { cambiarPlan } from '../movimientos.js';
import { fechaCorta, hoyISO, plata, plural } from '../util.js';
import { hojaEmpezarMes, hojaPlanDeuda, hojaPlanExtra, hojaPlanFijo } from '../hojas/mes.js';

export function vistaProximo() {
  const p = armarPlan(estado);
  const de = (sec) => p.filas.filter((f) => f.seccion === sec);
  const paga = de('paga');
  const deudas = de('deuda');
  const ahorro = de('ahorro');
  const listoParaEmpezar = hoyISO() >= p.inicio;
  return [
    volverA('Próximo mes'),
    html`<section class="card"><div><p class="ceja">${p.libre < 0 ? 'Te faltarían' : 'Te quedarían libres'}</p><p class=${'grande num' + (p.libre < 0 ? ' neg' : '')}>${plata(Math.abs(p.libre))}</p><p class="ceja">del ${fechaCorta(p.inicio)} al ${fechaCorta(p.fin)}</p></div>
      <dl class="recibo">
        <div><dt><span class="op">+</span>Entra</dt><dd>${plata(p.entra)}</dd></div>
        <div><dt><span class="op">−</span>Sale</dt><dd>${plata(p.sale)}</dd></div>
        ${p.ahorro ? html`<div><dt><span class="op">−</span>Ahorras</dt><dd>${plata(p.ahorro)}</dd></div>` : ''}
        <div class="total"><dt><span class="op">=</span>Te queda libre</dt><dd>${plata(p.libre)}</dd></div></dl>
      ${p.libre > 0 ? html`<p class="ayuda-txt">Son unos <b>${plata(Math.floor(p.libre / p.dias))}</b> al día durante ${plural(p.dias, 'día', 'días')}.</p>` : html`<p class="ayuda-txt ojo">Sale más de lo que entra: baja algún pago, ahorra menos o paga la tarjeta por partes.</p>`}</section>`,
    html`<section class="card">${titulo('Lo que te entra')}<div>
      ${p.saldo ? html`<div class="plan-fila"><span></span><span class="linea-txt"><b>${NOMBRE_SALDO}</b><span>${p.saldo < 0 ? 'Lo que te pasaste este mes' : 'Según tu disponible de hoy'}</span></span><span class="linea-val">${plata(p.saldo)}</span></div>` : ''}
      ${de('entra').map(fila)}</div>
      <button type="button" class="link" onclick=${() => hojaPlanExtra('entra')}>${icono('sumar')}Agregar algo que me va a entrar</button></section>`,
    html`<section class="card">${titulo('Lo que pagas')}<div>${paga.map(fila)}</div>
      <button type="button" class="link" onclick=${() => hojaPlanExtra('sale')}>${icono('sumar')}Agregar un pago solo para ese mes</button></section>`,
    deudas.length ? html`<section class="card">${titulo('Tus deudas')}<div class="lista">${deudas.map(filaDeuda)}</div></section>` : '',
    ahorro.length ? html`<section class="card">${titulo('Tu ahorro')}<div>${ahorro.map(fila)}</div></section>` : '',
    html`<section class="card nota">${titulo(listoParaEmpezar ? 'Ya puedes empezarlo' : 'Cuando te llegue el pago')}
      <p class="ayuda-txt">${listoParaEmpezar ? 'El mes que llevas ya terminó.' : 'No tienes que esperar a la fecha: empieza el mes nuevo el día que recibas la plata.'} El mes que llevas queda guardado en el Historial.</p>
      <button type="button" class="btn" onclick=${hojaEmpezarMes}>Empezar el mes nuevo</button></section>`,
    comoSeUsa([
      paso`Aquí ves tu próximo mes antes de que llegue. Cambia lo que quieras: ${'no toca el mes que llevas'}.`,
      paso`Quita el chulo de lo que no vas a pagar o no te va a entrar.`,
      paso`Toca un nombre para cambiar el valor ${'solo para ese mes'}. Para cambiarlo siempre, ve a Pagos fijos.`,
      paso`En ${'Tus deudas'} escoge si pagas todo, solo el extracto u otra cantidad. Lo que ya tienes en bolsillos se descuenta.`,
      paso`Cuando te llegue el pago, toca ${'Empezar el mes nuevo'} y todo esto se carga solo.`,
    ]),
    html`<div class="flotante"><div><span>${p.libre < 0 ? 'Te faltarían' : 'Te quedarían libres'}</span><b class="num">${plata(Math.abs(p.libre))}</b></div><button type="button" class="btn sm" onclick=${hojaEmpezarMes}>Empezar</button></div>`,
  ];
}

function marcar(f, si) {
  cambiar((s) => cambiarPlan(s, (p) => {
    if (f.origen === 'fijo') { const v = p.valores[f.ref.id] || {}; if (si) delete v.fuera; else v.fuera = true; p.valores[f.ref.id] = v; if (!Object.keys(v).length) delete p.valores[f.ref.id]; }
    if (f.origen === 'pendiente') p.pendientes[f.ref.id] = si;
  }));
}
function fila(f) {
  const notas = [];
  if (f.origen === 'pendiente') {
    if (f.guardado > 0 && !f.incluida) notas.push('Su plata sigue apartada en el bolsillo');
    else if (f.guardado > 0) notas.push(f.valor > 0 ? 'Ya tienes ' + plata(f.guardado) + ' en el bolsillo y te falta esto' : 'Ya está en el bolsillo: pasa con su plata');
    else if (f.ref.tipo === 'entra') notas.push(f.repetida ? 'Lo de este mes, que aún no te llega' : 'Lo esperas desde este mes');
    else notas.push(f.repetida ? 'Lo de este mes, que aún no pagas' : 'Te falta de este mes');
  }
  if (f.cubierto > 0) notas.push('Ya tienes ' + plata(f.cubierto) + ' apartados en el bolsillo ' + nombreBolsillo(f.ref));
  if (f.ref.descuentos) notas.push(plata(f.ref.base) + ' menos ' + f.ref.descuentos.map((d) => d.nombre + ' ' + plata(d.valor)).join(', '));
  if (f.cambiada) notas.push('Cambiado solo para ese mes');
  if (f.origen === 'extra') notas.push('Solo ese mes');
  if (f.ref.nota && f.origen !== 'pendiente') notas.push(f.ref.nota);
  const abrir = f.origen === 'fijo' ? () => hojaPlanFijo(f) : f.origen === 'extra' ? () => hojaPlanExtra(f.ref.tipo, f.ref.id) : null;
  const texto = [html`<b>${f.nombre}</b>`, notas.length ? html`<span>${notas.join('. ')}</span>` : ''];
  return html`<div class=${'plan-fila' + (f.incluida ? '' : ' fuera')} data-clave=${f.clave}>
    ${f.origen === 'extra' ? icono('editar') : html`<input type="checkbox" checked=${f.incluida} aria-label=${'Contar ' + f.nombre} onchange=${(e) => marcar(f, e.currentTarget.checked)}>`}
    ${abrir ? html`<button type="button" class="linea-txt" onclick=${abrir}>${texto}</button>` : html`<span class="linea-txt">${texto}</span>`}
    <span class=${'linea-val' + (f.valor > 0 ? '' : ' apagado')}>${plata(f.valor || f.guardado)}</span></div>`;
}
const MODOS = { todo: 'Pagas todo lo que debes', extracto: 'Pagas solo el extracto', otro: 'Pagas una parte', no: 'No le pagas' };
function filaDeuda(f) {
  const saca = Math.max(0, f.valor - f.guardado);
  return html`<button type="button" class="linea" onclick=${() => hojaPlanDeuda(f)}><span class="linea-ico deuda">${icono(f.ref.clase === 'tarjeta' ? 'tarjeta' : 'calendario')}</span>
    <span class="linea-txt"><b>${f.nombre}</b><span>${MODOS[f.modo]}${f.modo === 'todo' ? '' : ' (debes ' + plata(f.info.saldo) + ')'}.${f.guardado > 0 && f.valor > 0 ? ' Ya tienes ' + plata(f.guardado) + ' en bolsillos: sacas ' + plata(saca) + ' de lo que entra.' : f.enLista > 0 ? ' Aparte van ' + plata(f.enLista) + ' que ya están en tus pagos.' : ''}</span></span>
    <span class="linea-val">${plata(f.valor)}</span></button>`;
}
