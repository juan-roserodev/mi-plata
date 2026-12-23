/* Mi plata — Cuadrar con el banco: escribes lo que ves allá y la app anota la diferencia. */
import { comoSeUsa, entradaPlata, html, paso, poner, titulo, valorDe, volverA } from '../dom.js';
import { estado } from '../estado.js';
import { icono } from '../iconos.js';
import { bolsillosDe, compararBanco, infoDeuda, mesDe, pistasDe, totales } from '../modelo.js';
import { aplicarBanco } from '../movimientos.js';
import { listaNatural, plata } from '../util.js';
import { hacer, radios } from '../hojas/comunes.js';

export function vistaCuadrar() {
  const mes = mesDe(estado);
  const t = totales(mes);
  const cuenta = entradaPlata(null, { placeholder: 'Banco', 'aria-label': 'Disponible en tu banco' });
  const bolsillos = bolsillosDe(mes).map((b) => ({ b, input: entradaPlata(null, { placeholder: 'Banco', 'aria-label': 'Bolsillo ' + b.nombre + ' en tu banco' }) }));
  const deudas = estado.deudas.map((d) => ({ d, saldo: Math.max(0, infoDeuda(estado, d).saldo) })).filter((x) => x.saldo > 0 || x.d.clase === 'tarjeta')
    .map((x) => ({ ...x, input: entradaPlata(null, { placeholder: 'Banco', 'aria-label': 'Deuda de ' + x.d.nombre + ' en tu banco' }) }));
  const resultado = html`<div class="pila"></div>`;
  const vuelven = {};

  const leer = () => ({
    cuenta: cuenta.value.trim() ? valorDe(cuenta) : null,
    bolsillos: Object.fromEntries(bolsillos.filter((x) => x.input.value.trim()).map((x) => [x.b.nombre, valorDe(x.input)])),
    deudas: Object.fromEntries(deudas.filter((x) => x.input.value.trim()).map((x) => [x.d.id, valorDe(x.input)])),
  });
  const comparar = () => {
    const banco = leer();
    if (banco.cuenta == null && !Object.keys(banco.bolsillos).length && !Object.keys(banco.deudas).length) { poner(resultado, html`<p class="error">Escribe al menos un valor de tu banco.</p>`); return; }
    const difs = compararBanco(estado, banco, vuelven);
    if (!difs.length) { poner(resultado, html`<section class="card nota"><p class="linea-ok">${icono('listo')}Cuadra perfecto. No falta nada por anotar.</p></section>`); return; }
    poner(resultado, html`<section class="card nota ojo">${titulo('Esto es lo que no cuadra')}
      <div class="pila">${difs.map((d) => explicar(d))}</div>
      <button type="button" class="btn" onclick=${() => { hacer((s) => { aplicarBanco(s, banco, vuelven); }, (tt) => ['Quedó igual que tu banco', 'Disponible: ' + plata(tt.cuenta) + ' · Libre: ' + plata(tt.libre) + '.']); }}>Anotar la diferencia</button>
      <p class="ayuda-txt">Si te acuerdas de qué fue, mejor anótalo tú con el botón Anotar: así sabes en qué se fue.</p></section>`);
    resultado.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  function explicar(d) {
    const v = plata(Math.abs(d.dif));
    if (d.clase === 'cuenta') {
      const pistas = pistasDe(estado, d.dif);
      return html`<div class="bloque"><b>Disponible: ${d.dif < 0 ? 'faltan ' + v : 'sobran ' + v}</b><p class="ayuda-txt">En la app ${d.esperado === d.app ? 'hay' : 'quedarían'} ${plata(d.esperado)} y en el banco ${plata(d.banco)}. ${pistas.length ? 'Puede que ' + listaNatural(pistas, ' o ') + ': si es eso, márcalo primero. Si no, lo' : 'Lo'} anoto como ${d.dif < 0 ? 'gastos sin detalle' : 'plata que te llegó'}.</p></div>`;
    }
    if (d.clase === 'deuda') return html`<div class="bloque"><b>${d.nombre}: debes ${v} ${d.dif > 0 ? 'más' : 'menos'}</b><p class="ayuda-txt">Lo dejo en ${plata(d.banco)}, como dice el banco.</p></div>`;
    if (d.dif > 0) return html`<div class="bloque"><b>Bolsillo ${d.nombre}: tiene ${v} más</b><p class="ayuda-txt">Lo paso de tu disponible a ese bolsillo.</p></div>`;
    const r = radios('vuelve', [['no', 'Los gasté en eso', 'Para lo que era ese bolsillo'], ['si', 'Pasaron a mi disponible']], vuelven[d.nombre] ? 'si' : 'no', (x) => { vuelven[d.nombre] = x === 'si'; comparar(); });
    return html`<div class="bloque"><b>Bolsillo ${d.nombre}: tiene ${v} menos</b><p class="legend">¿Qué pasó con esos ${v}?</p>${r.nodo}</div>`;
  }

  const fila = (nombre, app, input, ico, color) => html`<div class="linea"><span class=${'linea-ico ' + color}>${icono(ico)}</span><span class="linea-txt"><b>${nombre}</b><span>${color === 'deuda' ? 'Según la app debes ' : 'En la app: '}${plata(app)}</span></span><span class="cuadre">${input}</span></div>`;
  return [
    volverA('Cuadrar con el banco'),
    html`<section class="card">${titulo('Escribe lo que ves en tu banco')}<p class="ayuda-txt">Deja vacío lo que no quieras revisar.</p>
      <div class="lista">${fila('Disponible', t.cuenta, cuenta, 'banco', '')}
        ${bolsillos.map((x) => fila('Bolsillo ' + x.b.nombre, x.b.total, x.input, 'bolsillo', 'bolsillo'))}
        ${deudas.map((x) => fila(x.d.nombre, x.saldo, x.input, 'tarjeta', 'deuda'))}</div>
      <button type="button" class="btn" onclick=${comparar}>Comparar</button></section>`,
    resultado,
    comoSeUsa([
      paso`Abre la app de tu banco y mira tu ${'saldo disponible'} (sin bolsillos), cada bolsillo y lo que debes en la tarjeta.`,
      paso`Escríbelos aquí y toca ${'Comparar'}.`,
      paso`Si algo no cuadra te digo qué puede ser. Con ${'Anotar la diferencia'} queda igual que el banco.`,
    ]),
  ];
}
