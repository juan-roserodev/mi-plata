/* Mi plata — los cambios.
   Cada función modifica el estado que recibe. No guardan ni avisan: de eso se encarga
   cambiar(), en estado.js, que además permite deshacer. */
import { copiar, entero, hoyISO, lista, nuevoId, suma, sumarDias, texto } from './util.js';
import {
  armarPlan, bolsillosDe, bolsilloSugerido, compararBanco, conDescuentos, deudaDe, enBolsilloDe, gastosDe, infoDeuda, infoMeta,
  itemDe, mesDe, metaDe, nombreBolsillo, pagadoDe, pendiente, planLimpio, porCategoria, porRecibirDe, porSepararDe,
  recibidoDe, restoDe, sacadoDe, totales,
} from './modelo.js';

const nuevoItem = (tipo, datos) => ({ id: nuevoId('i'), tipo, nombre: '', nota: '', valor: 0, hecho: false, fecha_hecho: null, orden: 900, salidas: [], llegadas: [], bolsillo: false, ...datos });
const alFinal = (mes) => 900 + mes.items.length;

/* =========================================================
   Bolsillos
   ========================================================= */
const sacadoDelBolsillo = (it) => suma(lista(it.salidas).filter((x) => x.deBolsillo !== false), (x) => x.valor);

/** Mete plata en el bolsillo de un pago. */
export function meter(s, it, monto, nombre) {
  const hay = enBolsilloDe(it);
  const nombreFinal = texto(nombre, 30) || bolsilloSugerido(s, it);
  it.bolsillo = true;
  it.separado = hay + monto + sacadoDelBolsillo(it);
  it.bolsilloNombre = nombreFinal;
  if (!it.fecha_bolsillo) it.fecha_bolsillo = hoyISO();
}

/** Devuelve al disponible plata que estaba en el bolsillo de un pago. */
export function devolver(mes, it, monto) {
  const hay = enBolsilloDe(it);
  const m = Math.min(monto, hay);
  it.separado = hay - m + sacadoDelBolsillo(it);
  if (it.apartado) {
    it.valor -= m;
    if (restoDe(it) <= 0) {
      if (sacadoDe(it) > 0) { it.hecho = true; it.fecha_hecho = hoyISO(); } else mes.items = mes.items.filter((x) => x !== it);
    }
  } else if (hay - m <= 0) {
    it.bolsillo = false;
    delete it.separado;
    it.fecha_bolsillo = null;
  }
  return m;
}

/** Guarda plata en un bolsillo sin un pago concreto: queda apartada y ya no cuenta en tu libre. */
function apartar(mes, nombre, monto) {
  let it = mes.items.find((i) => i.apartado && pendiente(i) && nombreBolsillo(i) === nombre);
  if (!it) {
    it = nuevoItem('sale', { nombre: 'Apartado', apartado: true, bolsillo: true, separado: 0, bolsilloNombre: nombre, fecha_bolsillo: hoyISO(), orden: 980 });
    mes.items.push(it);
  }
  it.valor += monto;
  it.separado = (it.separado || 0) + monto;
}

/** La plata de un bolsillo solo se mueve cuando tú la mueves. Si un pago se cerró, bajó de valor o se quitó y
    en su bolsillo todavía había plata, sigue ahí, como en tu banco: queda apartada.
    debe: lo que tendría que seguir guardado. */
function apartarSobra(s, it, debe) {
  const queda = enBolsilloDe(it);
  if (debe <= queda) return;
  const nombre = nombreBolsillo(it);
  it.separado = sacadoDelBolsillo(it) + queda;
  if (!(it.separado > 0)) { it.bolsillo = false; delete it.separado; }
  apartar(mesDe(s), nombre, debe - queda);
}
/** Lo apartado en un bolsillo cubre primero lo que les falte a los pagos de ese mismo bolsillo. */
function usarApartados(s) {
  const mes = mesDe(s);
  mes.items.filter((i) => i.apartado && enBolsilloDe(i) > 0).forEach((a) => {
    const nombre = nombreBolsillo(a);
    mes.items.filter((i) => i.tipo === 'sale' && !i.apartado && pendiente(i) && nombreBolsillo(i) === nombre).sort((x, y) => x.orden - y.orden).forEach((i) => {
      const v = Math.min(enBolsilloDe(a), porSepararDe(i));
      if (v > 0) { devolver(mes, a, v); meter(s, i, v, nombre); }
    });
  });
}

/** Mete plata en un bolsillo por su nombre: primero cubre lo que le falta y lo demás queda apartado. */
export function meterEn(s, nombre, monto) {
  const mes = mesDe(s);
  let queda = monto;
  const b = bolsillosDe(mes).find((x) => x.nombre === nombre);
  (b ? b.items : []).forEach((it) => {
    const v = Math.min(queda, porSepararDe(it));
    if (v > 0) { meter(s, it, v, nombre); queda -= v; }
  });
  if (queda > 0) apartar(mes, nombre, queda);
  return { cubierto: monto - queda, apartado: queda };
}

/** Saca plata de un bolsillo hacia tu disponible: primero lo apartado y luego lo de los pagos. */
export function sacarDe(s, nombre, monto) {
  const mes = mesDe(s);
  const b = bolsillosDe(mes).find((x) => x.nombre === nombre);
  let queda = Math.min(monto, b ? b.total : 0);
  const sacado = queda;
  [...(b ? b.items : [])].sort((x, y) => (y.apartado ? 1 : 0) - (x.apartado ? 1 : 0)).forEach((it) => { if (queda > 0) queda -= devolver(mes, it, queda); });
  return sacado;
}
export function pasarEntre(s, de, a, monto) {
  return meterEn(s, a, sacarDe(s, de, monto));
}

/* =========================================================
   Pagos
   ========================================================= */
/** Paga todo o una parte. fuente: 'auto' usa primero el bolsillo, 'bolsillo' solo eso, 'disponible' no lo toca.
    completo: true si con eso ya no debes nada más (costó más o menos de lo que esperabas). */
export function pagar(s, it, { monto, fuente = 'auto', nota = '', fecha = hoyISO(), completo = false, categoria = '' }) {
  const habia = enBolsilloDe(it);
  const deBolsillo = fuente === 'disponible' ? 0 : Math.min(monto, habia);
  const deCuenta = monto - deBolsillo;
  if (monto > restoDe(it)) it.valor += monto - restoDe(it);
  const extra = categoria ? { categoria, creado: Date.now() } : {};
  it.salidas = lista(it.salidas);
  if (deBolsillo > 0) it.salidas.push({ id: nuevoId('s'), fecha, valor: deBolsillo, nota, deBolsillo: true, ...extra });
  if (deCuenta > 0) it.salidas.push({ id: nuevoId('s'), fecha, valor: deCuenta, nota, deBolsillo: false, ...extra });
  if (completo && !it.hecho) cerrarEn(it, sacadoDe(it));
  if (restoDe(it) <= 0) { it.hecho = true; it.fecha_hecho = fecha; }
  apartarSobra(s, it, habia - deBolsillo);
}
/** Deja el valor en lo que de verdad costó (y suelta los descuentos, que ya no cuadran). */
function cerrarEn(it, valor) {
  it.valor = valor;
  delete it.base; delete it.descuentos; delete it.auto;
}

/** Vuelve a dejar pendiente algo que marcaste. La plata que salió de un bolsillo vuelve a ese bolsillo. */
export function desmarcar(it) {
  it.hecho = false;
  it.fecha_hecho = null;
  if (it.tipo === 'entra') { it.llegadas = []; return; }
  const habia = sacadoDelBolsillo(it);
  it.salidas = [];
  if (habia > 0) { it.bolsillo = true; it.separado = habia; }
}

export function quitarSalida(it, salidaId) {
  it.salidas = lista(it.salidas).filter((x) => x.id !== salidaId);
  if (it.hecho && sacadoDe(it) < it.valor) { it.hecho = false; it.fecha_hecho = null; }
}
export function quitarLlegada(it, llegadaId) {
  it.llegadas = lista(it.llegadas).filter((x) => x.id !== llegadaId);
  if (it.hecho && suma(it.llegadas, (x) => x.valor) < it.valor) { it.hecho = false; it.fecha_hecho = null; }
}

/** «Abona a…» o «Va a la meta…». destino: 'd:id', 'm:id' o ''. */
export const destinoDe = (s, x) => (deudaDe(s, x.deudaId) ? 'd:' + x.deudaId : metaDe(s, x.metaId) ? 'm:' + x.metaId : '');
export function ponerDestino(s, x, destino) {
  delete x.deudaId; delete x.metaId;
  const id = String(destino || '').slice(2);
  if (String(destino).startsWith('d:') && deudaDe(s, id)) x.deudaId = id;
  else if (String(destino).startsWith('m:') && metaDe(s, id)) x.metaId = id;
  if (!x.deudaId) delete x.auto;
}

/** Aplica nombre, valor, descuentos, destino y nota a un pago, una entrada, un fijo o un extra del plan. */
export function ponerDatos(s, x, c) {
  if (c.nombre) x.nombre = c.nombre;
  if (c.nota != null) x.nota = c.nota;
  if (c.destino != null && x.tipo === 'sale') ponerDestino(s, x, c.destino);
  if (c.auto && x.deudaId) x.auto = c.auto; else delete x.auto;
  const ds = lista(c.descuentos).filter((d) => entero(d.valor) > 0);
  if (ds.length) { x.base = c.valor; x.descuentos = copiar(ds); x.valor = conDescuentos(x.base, ds); } else { x.valor = c.valor; delete x.base; delete x.descuentos; }
  if (c.bolsilloNombre) x.bolsilloNombre = c.bolsilloNombre;
  // El valor no puede quedar por debajo de lo que ya pagaste o ya te llegó.
  if (lista(x.salidas).length && !x.hecho) x.valor = Math.max(x.valor, sacadoDe(x));
  if (lista(x.llegadas).length && !x.hecho) x.valor = Math.max(x.valor, suma(x.llegadas, (l) => l.valor));
}

/** Corrige un pago o una entrada de este mes. */
export function editarItem(s, it, c) {
  const habia = enBolsilloDe(it);
  ponerDatos(s, it, c);
  // Si lo que ya pagaste o te llegó alcanza para el valor nuevo, queda listo.
  const partes = lista(it.tipo === 'entra' ? it.llegadas : it.salidas);
  if (!it.hecho && partes.length && suma(partes, (x) => x.valor) >= it.valor) { it.hecho = true; it.fecha_hecho = partes[partes.length - 1].fecha; }
  apartarSobra(s, it, habia);
}
export function quitarItem(s, id) {
  const mes = mesDe(s);
  const it = itemDe(s, id);
  mes.items = mes.items.filter((x) => x !== it);
  if (enBolsilloDe(it) > 0) apartar(mes, nombreBolsillo(it), enBolsilloDe(it));
}

export function agregarItem(s, tipo, datos) {
  const mes = mesDe(s);
  const it = nuevoItem(tipo, { orden: alFinal(mes) });
  ponerDatos(s, it, datos);
  mes.items.push(it);
  return it;
}

/* =========================================================
   Entradas
   ========================================================= */
/** Te llegó todo o una parte. Si metiste algo de una vez a un bolsillo: guardar dice cuánto y
    destino dice dónde ('i:id de un pago' o 'b:nombre del bolsillo').
    completo: ya no te va a llegar nada más de eso. */
export function recibir(s, it, { monto, fecha = hoyISO(), destino = '', guardar = 0, completo = false }) {
  if (monto > porRecibirDe(it)) it.valor += monto - porRecibirDe(it);
  it.llegadas = lista(it.llegadas);
  it.llegadas.push({ id: nuevoId('l'), fecha, valor: monto });
  const llego = suma(it.llegadas, (x) => x.valor);
  if (completo) { it.valor = llego; delete it.base; delete it.descuentos; }
  if (llego >= it.valor) { it.hecho = true; it.fecha_hecho = fecha; }
  const v = Math.min(guardar, monto);
  if (!(v > 0)) return;
  if (destino.startsWith('b:')) meterEn(s, destino.slice(2), v);
  else if (destino.startsWith('i:')) {
    const pago = itemDe(s, destino.slice(2));
    if (pago) meter(s, pago, Math.min(v, porSepararDe(pago)));
  }
}

/* =========================================================
   Gastos
   ========================================================= */
/** Anota un gasto. con: 'libre', 'b:Nombre del bolsillo' o 'd:id de la tarjeta'.
    prestado: tomaste plata del bolsillo para otra cosa y la vas a reponer. */
export function gastar(s, { valor, categoria, nota = '', fecha = hoyISO(), con = 'libre', prestado = false, devuelve = null }) {
  const mes = mesDe(s);
  const creado = Date.now();
  const vuelve = devuelve && devuelve.valor > 0 ? { devuelve: leDeben(s, { ...devuelve, motivo: nota || categoria, deudaId: con.startsWith('d:') ? con.slice(2) : '' }) } : {};
  if (con.startsWith('d:')) {
    const d = deudaDe(s, con.slice(2));
    d.movs.push({ id: nuevoId('dm'), fecha, tipo: 'cargo', valor, nota, categoria, creado, ...vuelve });
    sincronizar(s);
  } else if (con.startsWith('b:') && !prestado) {
    let queda = valor;
    const b = bolsillosDe(mes).find((x) => x.nombre === con.slice(2));
    (b ? b.items : []).forEach((it) => {
      const v = Math.min(queda, enBolsilloDe(it));
      if (v > 0) { pagar(s, it, { monto: v, fuente: 'bolsillo', nota, fecha, categoria }); queda -= v; Object.assign(it.salidas[it.salidas.length - 1], vuelve); }
    });
    // Si en el bolsillo no alcanzaba, lo que faltó salió de tu disponible.
    if (queda > 0) mes.gastos.push({ id: nuevoId('g'), fecha, categoria, nota, valor: queda, creado, ...vuelve });
  } else {
    const g = { id: nuevoId('g'), fecha, categoria, nota, valor, creado, ...vuelve };
    if (con.startsWith('b:')) { sacarDe(s, con.slice(2), valor); g.prestadoDe = con.slice(2); }
    mes.gastos.push(g);
  }
}

/** Alguien te va a devolver plata: queda como entrada por recibir.
    Si la compra fue con la tarjeta, eso mismo queda como abono a la tarjeta, para que no te infle el libre.
    Devuelve el id de la entrada. */
export function leDeben(s, { quien, valor, motivo = '', deudaId = '' }) {
  const mes = mesDe(s);
  const entra = nuevoItem('entra', { nombre: texto([quien || 'Te lo devuelven', motivo].filter(Boolean).join(': '), 40), valor, orden: alFinal(mes), ...(deudaId ? { paraDeuda: deudaId } : {}) });
  mes.items.push(entra);
  const d = deudaDe(s, deudaId);
  if (!d || mes.items.some((i) => i.auto && i.deudaId === d.id && pendiente(i))) return entra.id;
  let abono = mes.items.find((i) => i.acumula && i.deudaId === d.id && pendiente(i));
  if (!abono) {
    abono = nuevoItem('sale', { nombre: texto('Abono a ' + d.nombre, 40), nota: 'Con lo que te devuelven', deudaId: d.id, acumula: true, orden: alFinal(mes) });
    mes.items.push(abono);
  }
  abono.valor += valor;
  return entra.id;
}
/** Si borras el gasto y todavía no te habían devuelto nada, ya no te lo deben. */
function yaNoDeben(s, id) {
  const mes = mesDe(s);
  const it = id && itemDe(s, id);
  if (!it || recibidoDe(it) > 0) return;
  quitarItem(s, id);
  const abono = it.paraDeuda && mes.items.find((i) => i.acumula && i.deudaId === it.paraDeuda && pendiente(i));
  if (!abono) return;
  if (abono.valor <= it.valor && !sacadoDe(abono)) quitarItem(s, abono.id);
  else editarItem(s, abono, { valor: Math.max(sacadoDe(abono), abono.valor - it.valor) });
}

/** Lo máximo que quieres gastar en una categoría cada mes. Con cero, se quita. */
export function ponerTope(s, categoria, valor) {
  if (valor > 0) s.topes[categoria] = valor;
  else delete s.topes[categoria];
}

/** El registro original de un gasto, esté donde esté. */
const registroDe = (s, g) => (g.clase === 'libre' ? mesDe(s).gastos : g.clase === 'bolsillo' ? itemDe(s, g.itemId).salidas : deudaDe(s, g.deudaId).movs).find((y) => y.id === g.id);
export function borrarGasto(s, g) {
  const mes = mesDe(s);
  yaNoDeben(s, (registroDe(s, g) || {}).devuelve);
  if (g.clase === 'libre') mes.gastos = mes.gastos.filter((x) => x.id !== g.id);
  else if (g.clase === 'bolsillo') quitarSalida(itemDe(s, g.itemId), g.id);
  else { const d = deudaDe(s, g.deudaId); d.movs = d.movs.filter((m) => m.id !== g.id); sincronizar(s); }
}
export function editarGasto(s, g, c) {
  const x = registroDe(s, g);
  if (!x) return;
  x.categoria = c.categoria; x.nota = c.nota; x.fecha = c.fecha;
  if (g.clase !== 'bolsillo') x.valor = c.valor;
  if (g.clase === 'tarjeta') sincronizar(s);
}

/* =========================================================
   Deudas
   ========================================================= */
/** Lo que se acomoda solo después de cada cambio: los pagos que siguen el saldo de una deuda («pagar todo» o
    «pagar el extracto») y la plata apartada en los bolsillos. */
export function sincronizar(s) {
  const mes = mesDe(s);
  mes.items.filter((i) => i.auto && i.tipo === 'sale' && !i.hecho && !i.pasado).forEach((i) => {
    const d = deudaDe(s, i.deudaId);
    if (!d) { delete i.auto; return; }
    const habia = enBolsilloDe(i);
    const info = infoDeuda(s, d);
    const debe = i.auto === 'extracto' && info.extracto && info.extracto.conocido ? info.extracto.porPagar : Math.max(0, info.saldo);
    const otros = suma(mes.items.filter((o) => o !== i && o.tipo === 'sale' && o.deudaId === d.id && pendiente(o)), restoDe);
    const falta = Math.max(0, debe - otros);
    i.valor = sacadoDe(i) + falta;
    if (falta === 0 && sacadoDe(i) > 0) { i.hecho = true; i.fecha_hecho = hoyISO(); }
    apartarSobra(s, i, habia);
  });
  usarApartados(s);
}
export function cobrar(s, d, c, { fecha, valor }) {
  d.movs.push({ id: nuevoId('dm'), fecha, tipo: 'cargo', valor, nota: c.nombre, categoria: c.categoria || 'Suscripciones', cobroId: c.id, paraFecha: fecha, creado: Date.now() });
  c.valor = valor;
  sincronizar(s);
}
export function ajustarSaldo(s, d, saldo, nota = 'Corregiste el saldo', fecha = hoyISO()) {
  const actual = infoDeuda(s, d).saldo;
  if (saldo !== actual) d.movs.push({ id: nuevoId('dm'), fecha, tipo: 'ajuste', valor: saldo - actual, nota });
  sincronizar(s);
}
export function eliminarDeuda(s, id) {
  s.deudas = s.deudas.filter((x) => x.id !== id);
  const soltar = (i) => { if (i.deudaId === id) { delete i.deudaId; delete i.auto; } };
  s.meses.forEach((m) => m.items.forEach(soltar));
  s.fijos.forEach(soltar);
  if (s.plan) { s.plan.extras.forEach(soltar); delete s.plan.deudas[id]; }
}

/* =========================================================
   Metas
   ========================================================= */
/** Saca plata de una meta. Si vuelve a tu disponible, entra como plata recibida. */
export function sacarDeMeta(s, m, { valor, aDisponible, nota = '' }) {
  m.movs.push({ id: nuevoId('mm'), fecha: hoyISO(), valor: -valor, nota: nota || (aDisponible ? 'Pasó a tu disponible' : 'La usaste') });
  if (aDisponible) {
    const mes = mesDe(s);
    mes.items.push(nuevoItem('entra', { nombre: texto('De tu meta ' + m.nombre, 40), valor, hecho: true, fecha_hecho: hoyISO(), orden: alFinal(mes) }));
  }
}
export function ajustarMeta(s, m, ahorrado) {
  const actual = infoMeta(s, m).ahorrado;
  if (ahorrado !== actual) m.movs.push({ id: nuevoId('mm'), fecha: hoyISO(), valor: ahorrado - actual, nota: 'Corregiste lo ahorrado' });
}
export function eliminarMeta(s, id) {
  s.metas = s.metas.filter((x) => x.id !== id);
  const soltar = (i) => { if (i.metaId === id) delete i.metaId; };
  s.meses.forEach((m) => m.items.forEach(soltar));
  s.fijos.forEach(soltar);
  if (s.plan) s.plan.extras.forEach(soltar);
}

/* =========================================================
   Cuadrar con el banco
   ========================================================= */
export function aplicarBanco(s, banco, vuelven = {}) {
  const mes = mesDe(s);
  const hoy = hoyISO();
  const difs = compararBanco(s, banco, vuelven);
  difs.filter((d) => d.clase === 'bolsillo').forEach((d) => {
    if (d.dif > 0) meterEn(s, d.nombre, d.dif);
    else if (d.vuelve) sacarDe(s, d.nombre, -d.dif);
    else gastar(s, { valor: -d.dif, categoria: 'Otro', nota: 'Salió del bolsillo ' + d.nombre, con: 'b:' + d.nombre, fecha: hoy });
  });
  const cuenta = difs.find((d) => d.clase === 'cuenta');
  if (cuenta) anotarDiferencia(mes, cuenta.dif, 'para cuadrar con el banco');
  // Las deudas van al final: lo que salió de un bolsillo pudo haber abonado a una.
  Object.entries(banco.deudas || {}).forEach(([id, debe]) => {
    const d = deudaDe(s, id);
    if (d && Math.max(0, infoDeuda(s, d).saldo) !== debe) ajustarSaldo(s, d, debe, 'Ajuste para cuadrar con el banco');
  });
  return difs;
}
function anotarDiferencia(mes, dif, porque) {
  if (dif < 0) mes.gastos.push({ id: nuevoId('g'), fecha: hoyISO(), categoria: 'Otro', nota: 'Gastos sin anotar (' + porque + ')', valor: -dif, creado: Date.now() });
  if (dif > 0) mes.items.push(nuevoItem('entra', { nombre: 'Plata sin anotar', nota: porque[0].toUpperCase() + porque.slice(1), valor: dif, hecho: true, fecha_hecho: hoyISO(), orden: alFinal(mes) }));
}

/* =========================================================
   Próximo mes
   ========================================================= */
/** Cambia algo del plan sin tocar el mes actual ni tus fijos. */
export function cambiarPlan(s, fn) {
  s.plan = planLimpio(s.plan || {});
  fn(s.plan);
}

/** Cierra el mes y arranca el siguiente con lo que dice el plan.
    banco: lo que dice tu banco que tienes disponible ahora.
    recibidos: lo del plan que ya te llegó, [{ clave, valor }]; viene incluido en `banco`. */
export function empezarMes(s, { banco, recibidos = [], inicio, fin, nombre }) {
  const hoy = hoyISO();
  const viejo = mesDe(s);
  const quedaba = banco - suma(recibidos, (r) => r.valor); // lo que había antes de que llegara lo nuevo
  const saldo = Math.max(0, quedaba);
  anotarDiferencia(viejo, saldo - totales(viejo).cuenta, 'al cerrar el mes');
  const plan = armarPlan(s);
  const t = totales(viejo);
  viejo.cierre = {
    fecha: hoy, cuenta: t.cuenta, cuentaReal: saldo, recibido: t.recibido, pagado: t.pagado, gastado: t.gastado,
    entraTotal: t.entra, saleTotal: t.sale, libre: t.libreMes, porPagar: t.porPagar, porRecibir: t.porRecibir, bolsillos: t.bolsillos,
    porCategoria: porCategoria(gastosDe(s, viejo)), topes: copiar(s.topes),
  };
  viejo.cerrado = true;
  if (inicio <= viejo.fin) viejo.fin = inicio > viejo.inicio ? sumarDias(inicio, -1) : viejo.inicio;

  const nuevo = { id: nuevoId('m'), nombre: nombre || plan.nombre, inicio, fin, items: [], gastos: [], cerrado: false };
  const poner = (tipo, datos) => nuevo.items.push(nuevoItem(tipo, { ...datos, orden: nuevo.items.length }));
  const comunes = (x) => {
    const y = {};
    ['nombre', 'nota', 'deudaId', 'metaId', 'fijoId', 'bolsilloNombre', 'auto', 'paraDeuda', 'acumula', 'apartado'].forEach((k) => { if (x[k] != null && x[k] !== '') y[k] = x[k]; });
    return y;
  };
  const incluidas = plan.filas.filter((f) => f.incluida);
  const pendientes = plan.filas.filter((f) => f.origen === 'pendiente');
  const absorbidos = plan.filas.filter((f) => f.origen === 'deuda' && f.incluida).flatMap((f) => f.info.pendientes);

  // Lo que ya tienes: tu saldo y lo que hay en cada bolsillo.
  if (saldo > 0) poner('entra', { nombre: 'Saldo del mes pasado', nota: 'Lo que te quedó de ' + viejo.nombre, valor: saldo, hecho: true, fecha_hecho: hoy });
  if (t.bolsillos > 0) poner('entra', { nombre: 'Bolsillos del mes pasado', nota: 'Lo que ya tenías guardado', valor: t.bolsillos, hecho: true, fecha_hecho: hoy });

  const deFijo = (f) => { const x = f.ref; return { ...comunes(x), fijoId: x.id, valor: x.valor, ...(x.descuentos ? { base: x.base, descuentos: copiar(x.descuentos) } : {}) }; };
  const deExtra = (f) => { const x = f.ref; return { ...comunes(x), valor: x.valor, ...(x.descuentos ? { base: x.base, descuentos: copiar(x.descuentos) } : {}) }; };
  const dePendiente = (f) => {
    const i = f.ref;
    const y = { ...comunes(i), valor: i.tipo === 'entra' ? porRecibirDe(i) : restoDe(i), vieneDe: viejo.nombre };
    if (f.guardado > 0) Object.assign(y, { bolsillo: true, separado: f.guardado, bolsilloNombre: nombreBolsillo(i), fecha_bolsillo: i.fecha_bolsillo || hoy });
    return y;
  };
  const deDeuda = (f) => ({ nombre: f.ref.nombre, deudaId: f.ref.id, valor: f.valor, ...(f.modo === 'todo' ? { auto: 'saldo' } : f.modo === 'extracto' ? { auto: 'extracto' } : {}) });
  const porClave = {};
  const convertir = { fijo: deFijo, extra: deExtra, pendiente: dePendiente, deuda: deDeuda };
  ['entra', 'paga', 'deuda', 'ahorro'].forEach((sec) => incluidas.filter((f) => f.seccion === sec && f.valor + (f.guardado || 0) > 0).forEach((f) => {
    if (f.valor > 0 || f.origen !== 'deuda') poner(sec === 'entra' ? 'entra' : 'sale', convertir[f.origen](f));
    if (sec === 'entra') porClave[f.clave] = nuevo.items[nuevo.items.length - 1];
    if (f.guardado > 0 && f.origen === 'deuda') conBolsillos(f, nuevo.items[nuevo.items.length - 1]);
  }));
  /** Los bolsillos de una deuda siguen siendo los mismos del banco: uno va en su pago y cada otro en un abono aparte. */
  function conBolsillos(f, principal) {
    f.bolsas.forEach(({ nombre, usa, sobra }, n) => {
      const guardado = { bolsillo: true, separado: usa, bolsilloNombre: nombre, fecha_bolsillo: hoy };
      if (usa > 0 && n === 0) Object.assign(principal, guardado);
      else if (usa > 0) { poner('sale', { nombre: texto(f.ref.nombre + ' (bolsillo ' + nombre + ')', 60), deudaId: f.ref.id, valor: usa, ...guardado }); principal.valor -= usa; }
      if (sobra > 0) apartar(nuevo, nombre, sobra);
    });
  }
  // Un pago que quitaste del plan: su plata sigue apartada en el bolsillo.
  pendientes.filter((f) => !f.incluida && f.guardado > 0).forEach((f) => apartar(nuevo, nombreBolsillo(f.ref), f.guardado));

  // En el mes que se cierra queda solo lo que de verdad pasó.
  [...pendientes.filter((f) => f.incluida).map((f) => f.ref), ...absorbidos].forEach(dejarLoHecho);
  pendientes.filter((f) => !f.incluida).forEach((f) => { f.ref.bolsillo = false; delete f.ref.separado; });

  s.meses.push(nuevo);
  s.mesActual = nuevo.id;
  s.plan = null;
  recibidos.forEach((r) => { if (porClave[r.clave]) recibir(s, porClave[r.clave], { monto: r.valor, completo: true }); });
  // Si ya hay menos de lo que te llegó, es que gastaste algo antes de empezar el mes.
  if (quedaba < 0) nuevo.gastos.push({ id: nuevoId('g'), fecha: hoy, categoria: 'Otro', nota: 'Gastos sin anotar (al empezar el mes)', valor: -quedaba, creado: Date.now() });
  sincronizar(s);
  return nuevo;
}
/** Si alcanzaste a pagar o recibir una parte, esa parte se queda aquí; si no, el pago entero pasó al otro mes. */
function dejarLoHecho(i) {
  const listo = i.tipo === 'entra' ? recibidoDe(i) : pagadoDe(i);
  i.bolsillo = false;
  delete i.separado;
  if (!(listo > 0)) { i.pasado = true; return; }
  const partes = i.tipo === 'entra' ? i.llegadas : i.salidas;
  i.valor = listo;
  delete i.base; delete i.descuentos; delete i.auto;
  i.hecho = true;
  i.fecha_hecho = partes[partes.length - 1].fecha;
  i.parcial = true;
}
