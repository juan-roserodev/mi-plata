/* Mi plata — hojas del próximo mes, los fijos y las fechas. */
import { abrirHoja } from '../avisos.js';
import { alEnter, campo, entradaPlata, entradaTexto, html, poner, valorDe } from '../dom.js';
import { estado } from '../estado.js';
import { armarPlan, mesDe, pistasDe, restoDe, totales } from '../modelo.js';
import { cambiarPlan, empezarMes, ponerDatos } from '../movimientos.js';
import { fechaCorta, finDeCiclo, hoyISO, isoValido, listaNatural, nuevoId, plata, sumarDias, texto } from '../util.js';
import { formularioDatos, hacer, montoGrande, pieHoja, radios } from './comunes.js';

const libreDelPlan = () => 'Tu próximo mes quedaría en ' + plata(armarPlan(estado).libre) + ' libres.';

/* ---------- Próximo mes ---------- */
/** Cambia el valor de un fijo solo para el próximo mes. */
export function hojaPlanFijo(fila) {
  const f = fila.ref;
  const original = estado.fijos.find((x) => x.id === f.id);
  const datos = formularioDatos(f, { soloValor: true });
  const pie = pieHoja('Guardar solo para ese mes', () => {
    const c = datos.leer();
    if (typeof c === 'string') return c;
    hacer((s) => cambiarPlan(s, (p) => {
      p.valores[f.id] = c.descuentos.length ? { valor: c.valor, base: c.valor, descuentos: c.descuentos } : { valor: c.valor };
    }), () => ['Cambiado para el próximo mes: ' + f.nombre, libreDelPlan()]);
    return undefined;
  }, fila.cambiada ? html`<button type="button" class="btn sec" onclick=${() => hacer((s) => cambiarPlan(s, (p) => { delete p.valores[f.id]; }), () => ['Volvió a su valor de siempre: ' + plata(original.valor), libreDelPlan()])}>Volver al valor de siempre (${plata(original.valor)})</button>` : null);
  alEnter(datos.alEnter, pie.aceptar);
  abrirHoja(f.nombre, html`<div class="pila"><p class="ayuda-txt">Este cambio es solo para el próximo mes. Para cambiarlo siempre, ve a Más → Pagos fijos.</p>${datos.nodo}${pie.nodo}</div>`);
}

/** Algo que solo pasa el próximo mes. */
export function hojaPlanExtra(tipo, id) {
  const x = (estado.plan ? estado.plan.extras : []).find((e) => e.id === id) || { tipo };
  const f = formularioDatos(x, { esNuevo: !id, conAuto: false, ejemplo: tipo === 'entra' ? 'Ej. una prima' : 'Ej. matrícula' });
  const pie = pieHoja(id ? 'Guardar cambios' : 'Agregar', () => {
    const c = f.leer();
    if (typeof c === 'string') return c;
    hacer((s) => cambiarPlan(s, (p) => {
      let e = p.extras.find((y) => y.id === id);
      if (!e) { e = { id: nuevoId('x'), tipo }; p.extras.push(e); }
      ponerDatos(s, e, c);
    }), () => [(id ? 'Guardado: ' : 'Agregado al próximo mes: ') + c.nombre, libreDelPlan()]);
    return undefined;
  }, id ? html`<button type="button" class="btn peligro" onclick=${() => hacer((s) => cambiarPlan(s, (p) => { p.extras = p.extras.filter((e) => e.id !== id); }), () => ['Quitaste: ' + x.nombre, libreDelPlan()])}>Quitar</button>` : null);
  alEnter(f.alEnter, pie.aceptar);
  abrirHoja(id ? x.nombre : tipo === 'entra' ? 'Me va a entrar' : 'Voy a pagar', html`<div class="pila">${id ? '' : html`<p class="ayuda-txt">Solo para el próximo mes. Si se repite siempre, agrégalo en Más → Pagos fijos.</p>`}${f.nodo}${pie.nodo}</div>`);
}

/** Cuánto le vas a pagar a una deuda el próximo mes. */
export function hojaPlanDeuda(fila) {
  const d = fila.ref;
  const e = fila.info.extracto;
  const otro = entradaPlata(fila.modo === 'otro' ? fila.valor : null);
  const cajaOtro = campo('¿Cuánto?', otro);
  const enB = fila.info.enBolsillo;
  const enLista = fila.info.pendientes.reduce((t, i) => t + restoDe(i), 0);
  const saca = (v) => (enB > 0 ? ' Sacas ' + plata(Math.max(0, v - enB)) + ' y lo demás ya está en bolsillos.' : '');
  const ops = [
    ['todo', 'Todo: ' + plata(fila.info.saldo), 'Quedas en cero. Si compras más, el valor sube solo.' + saca(fila.info.saldo)],
    ...(e && e.conocido && e.porPagar > 0 ? [['extracto', 'Solo el extracto: ' + plata(e.porPagar), 'Lo mínimo para no pagar intereses. Se paga antes del ' + fechaCorta(e.fechaPago) + '.' + saca(e.porPagar)]] : []),
    ['otro', 'Otra cantidad', enLista > 0 ? 'Además de los ' + plata(enLista) + ' que ya están en tus pagos' : ''],
    ['no', enLista > 0 ? 'Nada más' : 'Nada ese mes', enLista > 0 ? 'Solo los ' + plata(enLista) + ' que ya están en tus pagos' : ''],
  ];
  const que = radios('modo', ops, fila.modo, (v) => { cajaOtro.hidden = v !== 'otro'; if (v === 'otro') otro.focus(); });
  cajaOtro.hidden = fila.modo !== 'otro';
  const pie = pieHoja('Guardar', () => {
    const modo = que.valor();
    if (modo === 'otro' && !(valorDe(otro) > 0)) return 'Escribe cuánto vas a pagar.';
    hacer((s) => cambiarPlan(s, (p) => { p.deudas[d.id] = modo === 'otro' ? { modo, valor: valorDe(otro) } : { modo }; }), () => ['Guardado: ' + d.nombre, libreDelPlan()]);
    return undefined;
  });
  alEnter(otro, pie.aceptar);
  abrirHoja('¿Cuánto le pagas a ' + d.nombre + '?', html`<div class="pila">${enB > 0 ? html`<p class="ayuda-txt">Ya tienes <b>${plata(enB)}</b> en bolsillos para esta deuda.</p>` : ''}${que.nodo}${cajaOtro}${pie.nodo}</div>`);
}

/** Cerrar el mes y arrancar el siguiente. */
export function hojaEmpezarMes() {
  const mes = mesDe(estado);
  const plan = armarPlan(estado);
  const cuenta = totales(mes).cuenta;
  const hoy = hoyISO();
  // Las entradas fijas del plan: lo normal es empezar el mes porque ya llegó el salario.
  const llegadas = plan.filas.filter((f) => f.origen === 'fijo' && f.seccion === 'entra' && f.incluida && f.valor > 0).map((f, i) => {
    const ya = html`<input type="checkbox" checked=${i === 0} aria-label=${'Ya me llegó ' + f.nombre} onchange=${() => { caja.hidden = !ya.checked; revisar(); }}>`;
    const valor = entradaPlata(f.valor, { 'aria-label': 'Cuánto llegó de ' + f.nombre });
    valor.addEventListener('input', () => revisar());
    const caja = campo('¿Cuánto llegó?', valor);
    caja.hidden = i !== 0;
    return { f, ya, valor, nodo: html`<div class="bloque"><label class="interruptor"><span>Ya me llegó: ${f.nombre}</span>${ya}</label>${caja}</div>` };
  });
  const recibidos = () => llegadas.filter((l) => l.ya.checked).map((l) => ({ id: l.f.ref.id, valor: valorDe(l.valor) }));
  const esperado = () => cuenta + recibidos().reduce((t, r) => t + r.valor, 0);

  const banco = montoGrande(null, { 'aria-label': '¿Cuánto dice tu banco?' });
  banco.removeAttribute('data-foco');
  let tocado = false;
  banco.addEventListener('input', () => { tocado = true; revisar(); });
  const pista = html`<p class="ayuda-txt"></p>`;
  function revisar() {
    const debe = esperado();
    if (!tocado) banco.value = entradaPlata(Math.max(0, debe)).value;
    const dif = valorDe(banco) - debe;
    const pistas = dif ? pistasDe(estado, dif) : [];
    pista.classList.toggle('ojo', dif !== 0);
    poner(pista, dif === 0 ? 'Es lo que debería haber según la app. Si tu banco dice otra cosa, corrígelo.'
      : 'Son ' + plata(Math.abs(dif)) + (dif < 0 ? ' menos' : ' más') + ' de lo que dice la app. '
        + (pistas.length ? 'Puede que ' + listaNatural(pistas, ' o ') + ': si es eso, márcalo primero. Si no, ' : '')
        + (dif < 0 ? 'los anoto como gastos sin detalle.' : 'los anoto como plata sin detalle.'));
  }
  revisar();
  const inicio = entradaTexto({ type: 'date', value: hoy < plan.inicio && hoy > mes.inicio ? hoy : plan.inicio });
  const fin = entradaTexto({ type: 'date', value: plan.fin });
  inicio.addEventListener('change', () => { if (isoValido(inicio.value)) fin.value = finDeCiclo(inicio.value, estado.diaCiclo); });
  const pie = pieHoja('Empezar el mes', () => {
    if (recibidos().some((r) => !(r.valor > 0))) return 'Escribe cuánto te llegó.';
    if (!isoValido(inicio.value) || !isoValido(fin.value) || fin.value <= inicio.value) return 'Revisa las fechas.';
    if (inicio.value <= mes.inicio) return 'El mes nuevo debe empezar después del ' + fechaCorta(mes.inicio) + '.';
    const datos = { banco: valorDe(banco), recibidos: recibidos(), inicio: inicio.value, fin: fin.value };
    hacer((s) => { empezarMes(s, datos); }, (tt) => ['Empezaste ' + mesDe(estado).nombre, 'Tienes ' + plata(tt.cuenta) + ' disponibles y ' + plata(tt.libre) + ' libres. ' + mes.nombre + ' quedó en el Historial.']);
    document.dispatchEvent(new CustomEvent('ir', { detail: 'inicio' }));
    return undefined;
  });
  const faltan = plan.filas.filter((f) => f.origen === 'pendiente' && f.incluida && f.ref.tipo === 'sale' && f.valor > 0);
  abrirHoja('Empezar el mes nuevo', html`<div class="pila">
    <p class="ayuda-txt">«${mes.nombre}» se guarda en el Historial y arranca el nuevo con lo que dejaste en el plan.</p>
    ${faltan.length ? html`<div class="bloque"><b>Pasa sin pagar al mes nuevo</b><p class="ayuda-txt">${listaNatural(faltan.map((f) => f.nombre + ' (' + plata(f.valor) + ')'))}. Si ya pagaste algo de esto, márcalo primero en Pagos.</p></div>` : ''}
    ${llegadas.map((l) => l.nodo)}
    ${campo('¿Cuánto dice tu banco que tienes disponible ahora?', banco)}${pista}
    <div class="dos">${campo('Empieza', inicio)}${campo('Va hasta', fin)}</div>${pie.nodo}</div>`);
}

/** Corregir las fechas o el nombre del mes que llevas. */
export function hojaFechasMes() {
  const mes = mesDe(estado);
  const nombre = entradaTexto({ maxlength: 40, value: mes.nombre });
  const inicio = entradaTexto({ type: 'date', value: mes.inicio });
  const fin = entradaTexto({ type: 'date', value: mes.fin });
  const pie = pieHoja('Guardar', () => {
    if (!isoValido(inicio.value) || !isoValido(fin.value) || fin.value <= inicio.value) return 'Revisa las fechas: «Hasta» va después de «Desde».';
    hacer((s) => { const m = mesDe(s); Object.assign(m, { nombre: texto(nombre.value, 40) || m.nombre, inicio: inicio.value, fin: fin.value }); s.diaCiclo = Number(sumarDias(fin.value, 1).slice(8)); }, ['Guardado', fechaCorta(inicio.value) + ' – ' + fechaCorta(fin.value)]);
    return undefined;
  });
  abrirHoja('Fechas de este mes', html`<div class="pila">${campo('Nombre', nombre)}<div class="dos">${campo('Desde', inicio)}${campo('Hasta', fin)}</div>${pie.nodo}</div>`);
}

/* ---------- Fijos ---------- */
export function hojaFijo(tipo, id) {
  const f = estado.fijos.find((x) => x.id === id) || { tipo };
  const datos = formularioDatos(f, { esNuevo: !id, ejemplo: tipo === 'entra' ? 'Ej. Salario' : 'Ej. Internet' });
  const pausa = html`<input type="checkbox" checked=${!!f.pausado}>`;
  const pie = pieHoja(id ? 'Guardar cambios' : 'Agregar', () => {
    const c = datos.leer();
    if (typeof c === 'string') return c;
    hacer((s) => {
      let x = s.fijos.find((y) => y.id === id);
      if (!x) { x = { id: nuevoId('f'), tipo, orden: 900 + s.fijos.length }; s.fijos.push(x); }
      ponerDatos(s, x, c);
      x.pausado = pausa.checked;
      if (s.plan) delete s.plan.valores[x.id];
    }, ['Guardado en tus fijos: ' + c.nombre, pausa.checked ? 'En pausa: no se carga en los meses nuevos.' : 'Cuenta desde el próximo mes.']);
    return undefined;
  }, id ? html`<button type="button" class="btn peligro" onclick=${() => hacer((s) => { s.fijos = s.fijos.filter((y) => y.id !== id); }, ['Quitaste de tus fijos: ' + f.nombre, 'Ya no se carga en los meses nuevos.'])}>Quitar</button>` : null);
  alEnter(datos.alEnter, pie.aceptar);
  abrirHoja(id ? f.nombre : tipo === 'entra' ? 'Entrada fija' : 'Pago fijo', html`<div class="pila">${datos.nodo}${id ? html`<label class="interruptor"><span>En pausa<small>No se carga hasta que la quites de pausa</small></span>${pausa}</label>` : ''}${pie.nodo}</div>`);
}

/* ---------- Fechas ---------- */
export function hojaFecha(id) {
  const f = estado.fechas.find((x) => x.id === id) || { fecha: '', que: '', valor: 0 };
  const fecha = entradaTexto({ type: 'date', value: f.fecha });
  const que = entradaTexto({ maxlength: 80, value: f.que, placeholder: 'Ej. matrícula', ...(id ? {} : { 'data-foco': '' }) });
  const valor = entradaPlata(f.valor || null, { placeholder: 'Opcional' });
  const pie = pieHoja(id ? 'Guardar cambios' : 'Agregar', () => {
    const datos = { fecha: fecha.value, que: texto(que.value, 80), valor: valorDe(valor) };
    if (!datos.que) return 'Escribe qué pasa ese día.';
    if (!isoValido(datos.fecha)) return 'Escoge la fecha.';
    hacer((s) => { const x = s.fechas.find((y) => y.id === id); if (x) { Object.assign(x, datos); delete x.cuando; } else s.fechas.push({ id: nuevoId('fe'), ...datos }); }, ['Guardado: ' + datos.que, fechaCorta(datos.fecha)]);
    return undefined;
  }, id ? html`<button type="button" class="btn peligro" onclick=${() => hacer((s) => { s.fechas = s.fechas.filter((y) => y.id !== id); }, ['Quitaste: ' + f.que, ''])}>Quitar</button>` : null);
  alEnter(que, pie.aceptar);
  abrirHoja(id ? 'Fecha' : 'Agregar una fecha', html`<div class="pila">${campo('¿Qué pasa ese día?', que)}<div class="dos">${campo('Fecha', fecha)}${campo('Valor', valor)}</div>${pie.nodo}</div>`);
}
