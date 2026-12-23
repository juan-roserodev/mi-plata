/* Mi plata — hojas de los pagos: pagar, guardar en un bolsillo, agregar y corregir. */
import { abrirHoja, pasoHoja } from '../avisos.js';
import { alEnter, campo, entradaTexto, html, poner, valorDe } from '../dom.js';
import { estado } from '../estado.js';
import { icono } from '../iconos.js';
import { bolsillosDe, bolsilloSugerido, deudaDe, enBolsilloDe, infoDeuda, infoMeta, itemDe, mesDe, metaDe, nombreBolsillo, pagadoDe, porSepararDe, restoDe, totales } from '../modelo.js';
import { agregarItem, desmarcar, editarItem, meter, pagar, quitarItem, quitarSalida } from '../movimientos.js';
import { fechaHablada, nuevoId, plata, texto } from '../util.js';
import { campoBolsillo, campoFecha, formularioDatos, hacer, montoGrande, movimientos, pieHoja, radios } from './comunes.js';

const enElBolsillo = (nombre) => { const b = bolsillosDe(mesDe(estado)).find((x) => x.nombre === nombre); return b && b.total > 0 ? 'En el bolsillo ' + nombre + ' siguen ' + plata(b.total) + '.' : ''; };

/** «Pagué»: pregunta cuánto, de dónde salió y si con eso quedó listo. */
export function hojaPagar(id, { paso = false } = {}) {
  const it = itemDe(estado, id);
  if (!it) return;
  const resto = restoDe(it);
  const enB = enBolsilloDe(it);
  const t = totales(mesDe(estado));
  const monto = montoGrande(resto, { 'aria-label': '¿Cuánto pagaste?' });
  const fecha = campoFecha();
  const nota = entradaTexto({ maxlength: 40, placeholder: 'Ej. gasolina', enterkeyhint: 'done' });
  const nb = nombreBolsillo(it);
  const fuente = enB > 0 && enB < resto ? radios('fuente', [['auto', 'Del bolsillo ' + nb, 'Hay ' + plata(enB) + '. Si no alcanza, lo demás sale de tu disponible'], ['disponible', 'Todo de mi disponible', 'Tienes ' + plata(t.cuenta)]], 'auto') : null;
  const aparte = html`<div class="pila" hidden></div>`;
  let falta = null;
  const revisar = () => {
    const v = valorDe(monto);
    falta = null;
    aparte.hidden = !(v > 0) || v === resto;
    if (v > resto) poner(aparte, html`<p class="ayuda-txt ojo">Son ${plata(v - resto)} más de lo que tenías anotado: salen de tu libre.</p>`);
    else if (v > 0 && v < resto) {
      falta = radios('falta', [['si', 'Me falta pagar ' + plata(resto - v), 'Queda en tu lista'], ['no', 'Eso fue todo', v < enB ? 'Costó menos: lo que sobra sigue en el bolsillo' : 'Costó menos: la diferencia queda libre']], 'si');
      poner(aparte, falta.nodo);
    }
  };
  monto.addEventListener('input', revisar);
  const pie = pieHoja('Listo, lo pagué', () => {
    const v = valorDe(monto);
    if (!(v > 0)) return 'Escribe cuánto pagaste.';
    if (!fecha.valor()) return 'Revisa la fecha.';
    const datos = { monto: v, fuente: fuente ? fuente.valor() : 'auto', nota: texto(nota.value, 40), fecha: fecha.valor(), completo: !!falta && falta.valor() === 'no' };
    hacer((s) => pagar(s, itemDe(s, id), datos), (tt) => {
      const x = itemDe(estado, id);
      const d = deudaDe(estado, x.deudaId);
      const m = metaDe(estado, x.metaId);
      const extra = d ? ' ' + d.nombre + ' quedó en ' + plata(Math.max(0, infoDeuda(estado, d).saldo)) + '.' : m ? ' Tu meta lleva ' + plata(infoMeta(estado, m).ahorrado) + '.' : '';
      return x.hecho ? ['Pagaste ' + x.nombre + ': ' + plata(x.valor), (enB > 0 && enElBolsillo(nb) ? enElBolsillo(nb) + ' Disponible: ' + plata(tt.cuenta) + '.' : 'Tienes ' + plata(tt.cuenta) + ' disponibles y ' + plata(tt.libre) + ' libres.') + extra]
        : ['Pagaste ' + plata(v) + (datos.nota ? ' (' + datos.nota + ')' : '') + ' de ' + x.nombre, 'Te faltan ' + plata(restoDe(x)) + '.' + extra];
    });
    return undefined;
  });
  alEnter(monto, pie.aceptar);
  alEnter(nota, pie.aceptar);
  const deDonde = fuente ? html`<div class="pila"><p class="legend">¿De dónde salió?</p>${fuente.nodo}</div>`
    : html`<p class="ayuda-txt">${enB > 0 ? ['Sale del bolsillo ', html`<b>${nb}</b>`, ' (', plata(enB), ').'] : ['Sale de tu disponible (', plata(t.cuenta), ').']}</p>`;
  (paso ? pasoHoja : abrirHoja)('Pagué: ' + it.nombre, html`<div class="pila">${campo('¿Cuánto pagaste?', monto)}${aparte}${deDonde}<div class="dos">${fecha.nodo}${campo('Nota (opcional)', nota)}</div>${pie.nodo}</div>`);
}

/** «Bolsillo»: separar todo o una parte de un pago. */
export function hojaGuardar(id) {
  const it = itemDe(estado, id);
  if (!it) return;
  const falta = porSepararDe(it);
  const t = totales(mesDe(estado));
  const monto = montoGrande(falta <= t.cuenta ? falta : null, { 'aria-label': '¿Cuánto guardaste?' });
  const bolsa = campoBolsillo(bolsilloSugerido(estado, it));
  const pista = html`<p class="ayuda-txt"></p>`;
  const revisar = () => {
    const queda = t.cuenta - valorDe(monto);
    pista.classList.toggle('ojo', queda < 0);
    poner(pista, queda < 0 && valorDe(monto) > 0 ? 'Según la app tienes ' + plata(t.cuenta) + ' disponibles: revisa el valor.' : 'Le faltan ' + plata(falta) + '. ' + (valorDe(monto) > 0 ? 'Te quedarían ' + plata(queda) : 'Tienes ' + plata(t.cuenta)) + ' disponibles. Tu libre no cambia.');
  };
  monto.addEventListener('input', revisar);
  revisar();
  const pie = pieHoja('Guardar en el bolsillo', () => {
    const v = valorDe(monto);
    if (!(v > 0)) return 'Escribe cuánto guardaste.';
    if (v > falta) return 'A este pago solo le faltan ' + plata(falta) + '.';
    if (!bolsa.valor()) return 'Escribe en qué bolsillo.';
    hacer((s) => meter(s, itemDe(s, id), v, bolsa.valor()), (tt) => {
      const x = itemDe(estado, id);
      return ['Guardaste ' + plata(v) + ' en el bolsillo ' + nombreBolsillo(x), (porSepararDe(x) > 0 ? 'Le faltan ' + plata(porSepararDe(x)) + '. ' : 'Ya está completo. ') + 'Disponible: ' + plata(tt.cuenta) + '.'];
    });
    return undefined;
  });
  alEnter(monto, pie.aceptar);
  abrirHoja('Guardar para ' + it.nombre, html`<div class="pila">${campo('¿Cuánto guardaste?', monto)}${pista}${bolsa.nodo}${pie.nodo}</div>`);
}

/** Agregar un pago al mes. */
export function hojaNuevoPago() {
  const f = formularioDatos({ tipo: 'sale' }, { esNuevo: true, ejemplo: 'Ej. Regalo de Navidad' });
  const fijo = html`<input type="checkbox">`;
  const pie = pieHoja('Agregar pago', () => {
    const c = f.leer();
    if (typeof c === 'string') return c;
    hacer((s) => {
      const it = agregarItem(s, 'sale', c);
      if (fijo.checked) aFijos(s, it);
    }, (t) => ['Agregaste: ' + c.nombre, 'Tu libre ahora es ' + plata(t.libre) + '.' + (fijo.checked ? ' Queda en tus fijos.' : '')]);
    return undefined;
  });
  alEnter(f.alEnter, pie.aceptar);
  abrirHoja('Agregar un pago', html`<div class="pila">${f.nodo}<label class="interruptor"><span>Se repite cada mes<small>Se carga solo cuando empiezas un mes nuevo</small></span>${fijo}</label>${pie.nodo}</div>`);
}
/** Copia un pago o una entrada a los fijos y los deja unidos. */
export function aFijos(s, it) {
  const f = { id: nuevoId('f'), tipo: it.tipo, nombre: it.nombre, nota: it.nota, valor: it.valor, orden: 900 + s.fijos.length, pausado: false };
  ['deudaId', 'metaId', 'auto', 'base'].forEach((k) => { if (it[k] != null) f[k] = it[k]; });
  if (it.descuentos) f.descuentos = it.descuentos.map((d) => ({ ...d }));
  s.fijos.push(f);
  it.fijoId = f.id;
}

/** Tocar el nombre de un pago: corregirlo, ver lo que ya salió, desmarcarlo o quitarlo. */
export function hojaPago(id) {
  const it = itemDe(estado, id);
  if (!it) return;
  const salidas = html`<div class="pila"></div>`;
  if (it.salidas.length) {
    poner(salidas, html`<h3>Lo que ya salió</h3>`, movimientos(it.salidas.map((x) => ({
      titulo: x.nota || (x.deBolsillo ? 'Del bolsillo ' + nombreBolsillo(it) : 'De tu disponible'),
      detalle: fechaHablada(x.fecha) + (x.nota ? (x.deBolsillo ? ' · del bolsillo' : ' · de tu disponible') : ''),
      valor: plata(x.valor),
      quitar: () => hacer((s) => quitarSalida(itemDe(s, id), x.id), (t) => ['Quitaste ' + plata(x.valor) + ' de ' + it.nombre, 'Disponible: ' + plata(t.cuenta) + '.']),
    }))));
  }
  const quitar = html`<button type="button" class="btn peligro" onclick=${() => hacer((s) => quitarItem(s, id), (t) => ['Quitaste: ' + it.nombre, (enBolsilloDe(it) > 0 ? enElBolsillo(nombreBolsillo(it)) + ' ' : '') + 'Tu libre ahora es ' + plata(t.libre) + '.'])}>Quitar</button>`;

  if (it.hecho) {
    abrirHoja(it.nombre, html`<div class="pila">
      <p class="medio num">${plata(it.valor)}</p>
      <p class="linea-ok">${icono('listo')}Pagado ${fechaHablada(it.fecha_hecho).toLowerCase()}</p>
      ${it.nota ? html`<p class="ayuda-txt">${it.nota}</p>` : ''}${salidas}
      <div class="hoja-ok"><button type="button" class="btn" onclick=${() => hacer((s) => desmarcar(itemDe(s, id)), (t) => ['Desmarcaste: ' + it.nombre, 'Volvió a tus pagos pendientes. Disponible: ' + plata(t.cuenta) + '.'])}>No lo he pagado: desmarcar</button>${quitar}</div></div>`);
    return;
  }
  const f = formularioDatos(it);
  const bolsa = enBolsilloDe(it) > 0 ? campoBolsillo(nombreBolsillo(it), 'Bolsillo donde está la plata') : null;
  const pie = pieHoja('Guardar cambios', () => {
    const c = f.leer();
    if (typeof c === 'string') return c;
    if (bolsa) c.bolsilloNombre = bolsa.valor();
    hacer((s) => editarItem(s, itemDe(s, id), c), (t) => ['Guardado: ' + c.nombre, 'Tu libre ahora es ' + plata(t.libre) + '.']);
    return undefined;
  }, quitar);
  alEnter(f.alEnter, pie.aceptar);
  const enB = enBolsilloDe(it);
  abrirHoja(it.nombre, html`<div class="pila">
    ${pagadoDe(it) > 0 || enB > 0 ? html`<p class="ayuda-txt">Faltan <b>${plata(porSepararDe(it))}</b>.${pagadoDe(it) > 0 ? ' Ya pagaste ' + plata(pagadoDe(it)) + '.' : ''}${enB > 0 ? ' Tienes ' + plata(enB) + ' en el bolsillo ' + nombreBolsillo(it) + '.' : ''}</p>` : ''}
    ${f.nodo}${bolsa ? bolsa.nodo : ''}${salidas}${pie.nodo}</div>`);
}

