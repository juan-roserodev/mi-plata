/* Mi plata — las cuentas.
   Aquí solo se lee el estado y se calcula: nada cambia los datos ni toca la pantalla.
   Los cambios están en movimientos.js. */
import {
  anteriorDia, copiar, diaDe, diasEntre, entero, entre, finDeCiclo, hoyISO, isoValido, lista,
  nombreDeMes, siguienteDia, suma, sumarDias, texto, aFecha, nuevoId,
} from './util.js';

/* =========================================================
   Estado: crear, limpiar y leer respaldos
   ========================================================= */
export function estadoVacio(hoy = hoyISO()) {
  return normalizar({
    v: 3,
    mesActual: 'm1',
    diaCiclo: diaDe(hoy),
    meses: [{ id: 'm1', nombre: nombreDeMes(hoy), inicio: hoy, fin: finDeCiclo(hoy), items: [], gastos: [], cerrado: false }],
    fijos: [], deudas: [], metas: [], fechas: [], plan: null,
  });
}

/** Valor final de algo con descuentos: 1.000.000 − gimnasio − mercado… */
export const conDescuentos = (base, descuentos) => Math.max(0, entero(base) - suma(lista(descuentos), (d) => d.valor));

function arreglarValor(x) {
  x.valor = Math.max(0, entero(x.valor));
  x.descuentos = lista(x.descuentos).filter((d) => d && entero(d.valor) > 0)
    .map((d) => ({ id: d.id || nuevoId('dc'), nombre: texto(d.nombre, 40) || 'Descuento', valor: entero(d.valor) }));
  if (x.descuentos.length) {
    x.base = Math.max(0, entero(x.base != null ? x.base : x.valor));
    x.valor = conDescuentos(x.base, x.descuentos);
  } else {
    delete x.descuentos;
    delete x.base;
  }
}

const esTarjeta = (nombre) => /tarjeta|visa|master|amex|cr[eé]dito/i.test(String(nombre || ''));
const diaValido = (n) => { const d = parseInt(n, 10); return d >= 1 && d <= 31 ? d : null; };

/** Deja el estado completo y sano, venga de donde venga. Devuelve null si no sirve. */
export function normalizar(s) {
  if (!s || typeof s !== 'object') return null;
  s.v = 3;
  s.meses = lista(s.meses).filter((m) => m && m.id && isoValido(m.inicio) && isoValido(m.fin));
  if (!s.meses.length) return null;
  s.meses.forEach((m) => {
    m.nombre = String(m.nombre || nombreDeMes(m.inicio));
    m.cerrado = !!m.cerrado;
    m.items = lista(m.items).filter((i) => i && i.id && (i.tipo === 'entra' || i.tipo === 'sale'));
    m.items.forEach((i) => {
      i.nombre = String(i.nombre || 'Sin nombre');
      i.nota = String(i.nota || '');
      i.hecho = !!i.hecho;
      arreglarValor(i);
      i.salidas = lista(i.salidas).filter((x) => x && x.id);
      i.salidas.forEach((x) => { x.valor = entero(x.valor); x.deBolsillo = x.deBolsillo !== false; });
      i.llegadas = lista(i.llegadas).filter((x) => x && x.id);
      i.llegadas.forEach((x) => { x.valor = entero(x.valor); });
      i.bolsillo = !!i.bolsillo;
      if (i.bolsillo && i.separado == null) i.separado = i.valor;
      if (!i.bolsillo) delete i.separado;
      if (i.auto !== 'saldo' && i.auto !== 'extracto') delete i.auto;
    });
    m.gastos = lista(m.gastos).filter((g) => g && g.id);
    m.gastos.forEach((g) => { g.valor = entero(g.valor); g.categoria = String(g.categoria || 'Otro'); g.nota = String(g.nota || ''); });
  });
  if (!s.meses.some((m) => m.id === s.mesActual)) s.mesActual = s.meses[s.meses.length - 1].id;
  s.diaCiclo = diaValido(s.diaCiclo) || diaDe(s.meses.find((m) => m.id === s.mesActual).inicio);

  s.fijos = lista(s.fijos).filter((f) => f && f.id && (f.tipo === 'entra' || f.tipo === 'sale'));
  s.fijos.forEach((f) => { f.nombre = String(f.nombre || 'Sin nombre'); f.nota = String(f.nota || ''); f.pausado = !!f.pausado; arreglarValor(f); });

  s.deudas = lista(s.deudas).filter((d) => d && d.id);
  s.deudas.forEach((d) => {
    d.nombre = String(d.nombre || 'Deuda');
    d.saldoInicial = entero(d.saldoInicial);
    d.cuota = Math.max(0, entero(d.cuota));
    d.tasa = Number(d.tasa) || 0;
    d.diaPago = diaValido(d.diaPago);
    d.corte = diaValido(d.corte);
    d.clase = ['tarjeta', 'cuotas', 'otra'].includes(d.clase) ? d.clase : esTarjeta(d.nombre) ? 'tarjeta' : d.cuota > 0 ? 'cuotas' : 'otra';
    d.nota = String(d.nota || '');
    d.movs = lista(d.movs).filter((m) => m && m.id);
    d.movs.forEach((m) => { m.valor = entero(m.valor); });
    d.cobros = lista(d.cobros).filter((c) => c && c.id && diaValido(c.dia) && entero(c.valor) > 0);
    d.cobros.forEach((c) => { c.valor = entero(c.valor); c.dia = diaValido(c.dia); c.omitidos = lista(c.omitidos); });
  });

  s.metas = lista(s.metas).filter((m) => m && m.id);
  s.metas.forEach((m) => {
    m.nombre = String(m.nombre || 'Meta');
    m.meta = entero(m.meta);
    m.ahorradoInicial = entero(m.ahorradoInicial);
    m.porRecibir = Math.max(0, entero(m.porRecibir));
    m.movs = lista(m.movs).filter((x) => x && x.id);
    m.movs.forEach((x) => { x.valor = entero(x.valor); });
  });
  s.fechas = lista(s.fechas).filter((f) => f && f.id && isoValido(f.fecha));
  s.plan = s.plan && typeof s.plan === 'object' ? planLimpio(s.plan) : null;
  s.topes = topesLimpios(s.topes);
  return s;
}

/** Los topes por categoría: { Comida: 200000 }. */
const topesLimpios = (t) => Object.fromEntries(Object.entries(t && typeof t === 'object' && !Array.isArray(t) ? t : {}).map(([c, v]) => [c, entero(v)]).filter(([, v]) => v > 0));

/** Forma del plan del próximo mes: solo guarda lo que tú cambias. */
export function planLimpio(p = {}) {
  const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const extras = lista(p.extras).filter((x) => x && x.id && (x.tipo === 'entra' || x.tipo === 'sale'));
  extras.forEach((x) => { x.nombre = String(x.nombre || 'Sin nombre'); x.nota = String(x.nota || ''); arreglarValor(x); });
  return { valores: obj(p.valores), pendientes: obj(p.pendientes), deudas: obj(p.deudas), extras, fin: isoValido(p.fin) ? p.fin : null };
}

/** Respaldos de la primera versión (un solo mes, tarjeta y fondo fijos). */
function migrarV2(v2) {
  const mes = v2.mes || {};
  const tarjeta = v2.tarjeta || {};
  const fondo = v2.fondo || {};
  const esFijo = (i) => (i.tipo === 'sale' && i.grupo === 'cuentas' && !i.propio) || (i.tipo === 'entra' && i.id === 'e1');
  const items = lista(v2.items).map((i) => {
    const it = copiar(i);
    if (i.grupo === 'tarjeta') it.deudaId = 'tarjeta';
    if (i.grupo === 'ahorro') it.metaId = 'fondo';
    if (esFijo(i)) it.fijoId = 'f-' + i.id;
    delete it.grupo;
    return it;
  });
  const id = 'm-' + (mes.id || 'actual');
  const s = {
    v: 3, mesActual: id,
    meses: [{ id, nombre: mes.nombre || 'Mi mes', inicio: mes.inicio, fin: mes.fin, items, gastos: v2.gastos || [], cerrado: false }],
    fijos: lista(v2.items).filter(esFijo).map((i) => ({ id: 'f-' + i.id, tipo: i.tipo, nombre: i.nombre, nota: i.nota || '', valor: i.valor, orden: i.orden || 0 })),
    deudas: [], metas: [],
    fechas: lista(v2.fechas).map((f) => ({ id: f.id || nuevoId('fe'), fecha: f.fecha, cuando: f.cuando || '', que: f.que || '', valor: f.valor || 0 })),
  };
  if (tarjeta.deuda) {
    s.deudas.push({
      id: 'tarjeta', nombre: 'Tarjeta de crédito', saldoInicial: tarjeta.deuda, fechaInicial: mes.inicio,
      cuota: 0, diaPago: tarjeta.limite ? aFecha(tarjeta.limite).getDate() : null, tasa: 0, nota: tarjeta.despues || '', movs: [],
    });
  }
  if (fondo.meta) {
    s.metas.push({
      id: 'fondo', nombre: 'Fondo de emergencia', meta: fondo.meta, ahorradoInicial: fondo.en_bolsillo || 0,
      porRecibir: fondo.te_debe_mama || 0, porRecibirNota: fondo.te_debe_mama ? 'Te lo debe tu mamá' : '', nota: fondo.nota || '', movs: [],
    });
  }
  return s;
}

/** Lee un respaldo de cualquier versión. Devuelve el estado listo, o null si no es de Mi plata. */
export function desdeRespaldo(j) {
  if (!j || j.app !== 'mi-plata' || !j.state) return null;
  if (j.v === 3) return normalizar(copiar(j.state));
  if (j.v === 2 && Array.isArray(j.state.items) && j.state.mes) return normalizar(migrarV2(j.state));
  return null;
}
export const aRespaldo = (s, cuando = Date.now()) => ({ app: 'mi-plata', v: 3, at: cuando, state: s });

/* =========================================================
   Buscar
   ========================================================= */
export const mesDe = (s) => s.meses.find((m) => m.id === s.mesActual);
export const itemDe = (s, id) => mesDe(s).items.find((i) => i.id === id);
export const deudaDe = (s, id) => (id ? s.deudas.find((d) => d.id === id) || null : null);
export const metaDe = (s, id) => (id ? s.metas.find((m) => m.id === id) || null : null);
export const tarjetasDe = (s) => s.deudas.filter((d) => d.clase === 'tarjeta');
const todosLosItems = (s) => s.meses.flatMap((mes) => mes.items.map((it) => ({ it, mes })));

/* =========================================================
   Un pago o una entrada
   ========================================================= */
export const sacadoDe = (it) => suma(lista(it.salidas), (x) => x.valor);
/** Lo que ya salió de un pago: todo si está pagado, o la suma de sus partes. */
export const pagadoDe = (it) => (it.hecho ? it.valor : Math.min(it.valor, sacadoDe(it)));
export const restoDe = (it) => it.valor - pagadoDe(it);
/** Entradas que llegan por partes (por ejemplo, turnos). */
export const recibidoDe = (it) => (it.hecho ? it.valor : Math.min(it.valor, suma(lista(it.llegadas), (x) => x.valor)));
export const porRecibirDe = (it) => it.valor - recibidoDe(it);
/** Lo que hay hoy en el bolsillo de un pago: lo que metiste menos lo que ya sacaste de ahí. */
export function enBolsilloDe(it) {
  if (it.tipo !== 'sale' || !it.bolsillo || it.hecho) return 0;
  const metido = it.separado != null ? entero(it.separado) : it.valor;
  const sacado = suma(lista(it.salidas).filter((x) => x.deBolsillo !== false), (x) => x.valor);
  return entre(metido - sacado, 0, restoDe(it));
}
/** Lo que falta por pagar y todavía no tiene plata guardada. */
export const porSepararDe = (it) => (it.hecho ? 0 : restoDe(it) - enBolsilloDe(it));
export const pendiente = (it) => !it.hecho && !it.pasado && it.valor > 0;

/** Cada pago con su fecha, para saber cuánto se debía en un día. */
export function pagosDe(it) {
  let queda = it.valor;
  const ps = [];
  lista(it.salidas).forEach((x) => { const v = Math.min(queda, x.valor); if (v > 0) { ps.push({ fecha: x.fecha, valor: v }); queda -= v; } });
  if (it.hecho && queda > 0) ps.push({ fecha: it.fecha_hecho || '', valor: queda });
  return ps;
}

/** Nombre del bolsillo: el que le pusiste o lo que va antes de «:» o de «(» (Moto: gasolina → Moto). */
export const nombreBolsillo = (it) => (it.bolsilloNombre || String(it.nombre).split(':')[0].replace(/\s*\(.*\)\s*$/, '')).trim() || 'General';

/** El bolsillo que conviene sugerir: el que ya usaste para esa deuda, meta o pago fijo. */
export function bolsilloSugerido(s, it) {
  if (it.bolsilloNombre) return it.bolsilloNombre;
  const igual = (o) => o !== it && o.bolsilloNombre && ((it.fijoId && o.fijoId === it.fijoId) || (it.deudaId && o.deudaId === it.deudaId) || (it.metaId && o.metaId === it.metaId));
  const antes = todosLosItems(s).map((x) => x.it).filter(igual);
  return antes.length ? antes[antes.length - 1].bolsilloNombre : nombreBolsillo(it);
}

/* =========================================================
   Bolsillos y totales del mes
   ========================================================= */
/** Los bolsillos con lo que tienen y lo que les falta, como los ves en tu banco. */
export function bolsillosDe(mes) {
  const mapa = new Map();
  mes.items.filter((i) => i.tipo === 'sale' && pendiente(i) && (enBolsilloDe(i) > 0 || i.bolsilloNombre)).forEach((i) => {
    const nombre = nombreBolsillo(i);
    const b = mapa.get(nombre) || { nombre, total: 0, falta: 0, items: [], orden: Number(i.orden) || 0 };
    b.total += enBolsilloDe(i);
    b.falta += porSepararDe(i);
    b.items.push(i);
    mapa.set(nombre, b);
  });
  return [...mapa.values()].sort((a, b) => a.orden - b.orden);
}

export function totales(mes) {
  const t = {
    recibido: 0, porRecibir: 0, entra: 0, nEntra: 0, nPorRecibir: 0,
    pagado: 0, porPagar: 0, bolsillos: 0, sale: 0, nSale: 0, nPagados: 0, nPorSeparar: 0,
  };
  mes.items.forEach((it) => {
    if (it.pasado || !(it.valor > 0)) return;
    if (it.tipo === 'entra') {
      t.entra += it.valor; t.nEntra++;
      t.recibido += recibidoDe(it); t.porRecibir += porRecibirDe(it);
      if (!it.hecho) t.nPorRecibir++;
    } else {
      t.sale += it.valor; t.nSale++;
      t.pagado += pagadoDe(it); t.bolsillos += enBolsilloDe(it); t.porPagar += porSepararDe(it);
      if (it.hecho) t.nPagados++;
      if (porSepararDe(it) > 0) t.nPorSeparar++;
    }
  });
  t.gastado = suma(mes.gastos, (g) => g.valor);
  // Disponible: lo que muestra el banco sin contar los bolsillos.
  t.cuenta = t.recibido - t.pagado - t.bolsillos - t.gastado;
  t.enTotal = t.cuenta + t.bolsillos;
  // Libre: lo que te queda cuando entre todo lo que falta y salga todo lo que falta.
  t.libreMes = t.entra - t.sale;
  t.libre = t.libreMes - t.gastado;
  return t;
}

/* =========================================================
   Deudas
   ========================================================= */
export function infoDeuda(s, d, hoy = hoyISO()) {
  let compras = 0; let pagosSueltos = 0; let ajustes = 0;
  d.movs.forEach((m) => {
    if (m.tipo === 'cargo') compras += m.valor;
    else if (m.tipo === 'pago') pagosSueltos += m.valor;
    else if (m.tipo === 'ajuste') ajustes += m.valor;
  });
  const vinculados = todosLosItems(s).filter(({ it }) => it.tipo === 'sale' && it.deudaId === d.id && !it.pasado && pagadoDe(it) > 0);
  const pagado = pagosSueltos + suma(vinculados, (x) => pagadoDe(x.it));
  const saldo = d.saldoInicial + compras + ajustes - pagado;
  const pendientes = mesDe(s).items.filter((i) => i.tipo === 'sale' && i.deudaId === d.id && pendiente(i));
  const info = {
    saldo, pagado, vinculados, pendientes,
    total: pagado + Math.max(0, saldo),
    enBolsillo: suma(pendientes, enBolsilloDe),
    cuotasFaltan: d.cuota > 0 && saldo > 0 ? Math.ceil(saldo / d.cuota) : null,
    interes: d.tasa > 0 && saldo > 0 ? Math.round(saldo * d.tasa / 100) : null,
  };
  info.extracto = extractoDe(d, info, hoy);
  info.proximoPago = saldo > 0 && d.diaPago ? (info.extracto && info.extracto.porPagar > 0 ? info.extracto.fechaPago : siguienteDia(d.diaPago, hoy)) : null;
  return info;
}

/** El extracto de una tarjeta: lo que debías el día de corte menos lo que ya pagaste.
    Lo que compras después del corte va para el siguiente. */
function extractoDe(d, info, hoy) {
  if (d.clase !== 'tarjeta' || !d.corte || !d.diaPago) return null;
  const corte = anteriorDia(d.corte, sumarDias(hoy, -1));
  const proximoCorte = siguienteDia(d.corte, sumarDias(corte, 1));
  const base = { corte, proximoCorte, fechaPago: siguienteDia(d.diaPago, sumarDias(corte, 1)), fechaPagoNuevas: siguienteDia(d.diaPago, sumarDias(proximoCorte, 1)) };
  // Si agregaste la tarjeta después del corte no se sabe cuánto era: se cuenta todo como compras nuevas.
  if (isoValido(d.fechaInicial) && corte < d.fechaInicial) return { ...base, conocido: false, porPagar: 0, nuevas: Math.max(0, info.saldo) };
  let alCorte = d.saldoInicial;
  let pagadoDespues = 0;
  d.movs.forEach((m) => {
    const antes = !m.fecha || m.fecha <= corte;
    if (m.tipo === 'pago') { if (antes) alCorte -= m.valor; else pagadoDespues += m.valor; } else if (antes) alCorte += m.valor;
  });
  info.vinculados.forEach(({ it }) => pagosDe(it).forEach((p) => { if (!p.fecha || p.fecha <= corte) alCorte -= p.valor; else pagadoDespues += p.valor; }));
  const saldo = Math.max(0, info.saldo);
  const porPagar = entre(alCorte - pagadoDespues, 0, saldo);
  return { ...base, conocido: true, total: Math.max(0, alCorte), porPagar, nuevas: saldo - porPagar, vencido: porPagar > 0 && hoy > base.fechaPago };
}

/** Cuándo se paga una compra hecha en esa fecha. */
export function cuandoSePaga(d, fecha) {
  if (!d.corte || !d.diaPago) return null;
  return siguienteDia(d.diaPago, sumarDias(siguienteDia(d.corte, fecha), 1));
}

/** Suscripciones que ya se debieron cobrar en la tarjeta y falta confirmar. */
export function cobrosPorConfirmar(s, hoy = hoyISO()) {
  return s.deudas.flatMap((d) => d.cobros.map((c) => {
    const fecha = anteriorDia(c.dia, hoy);
    if (isoValido(c.desde) && fecha < c.desde) return null;
    if (c.omitidos.includes(fecha) || d.movs.some((m) => m.cobroId === c.id && m.paraFecha === fecha)) return null;
    return { d, c, fecha };
  }).filter(Boolean));
}

/* =========================================================
   Metas
   ========================================================= */
export function infoMeta(s, m) {
  const guardado = (it) => pagadoDe(it) + enBolsilloDe(it);
  const vinculados = todosLosItems(s).filter(({ it }) => it.tipo === 'sale' && it.metaId === m.id && !it.pasado && guardado(it) > 0)
    .map((x) => ({ ...x, valor: guardado(x.it) }));
  const ahorrado = m.ahorradoInicial + suma(m.movs, (x) => x.valor) + suma(vinculados, (x) => x.valor);
  return { ahorrado, porRecibir: m.porRecibir, vinculados, falta: Math.max(0, m.meta - ahorrado - m.porRecibir) };
}

/* =========================================================
   Gastos
   ========================================================= */
/** Todo en lo que gastaste este mes, venga de tu disponible, de un bolsillo o de la tarjeta. */
export function gastosDe(s, mes = mesDe(s)) {
  const deLibre = mes.gastos.map((g) => ({ clase: 'libre', id: g.id, fecha: g.fecha, categoria: g.categoria, nota: g.nota, valor: g.valor, creado: Number(g.creado) || 0 }));
  const deBolsillo = mes.items.flatMap((it) => lista(it.salidas).filter((x) => x.categoria)
    .map((x) => ({ clase: 'bolsillo', id: x.id, itemId: it.id, bolsillo: nombreBolsillo(it), fecha: x.fecha, categoria: x.categoria, nota: x.nota || '', valor: x.valor, creado: Number(x.creado) || 0 })));
  const deTarjeta = s.deudas.flatMap((d) => d.movs.filter((m) => m.tipo === 'cargo' && m.fecha >= mes.inicio && m.fecha <= mes.fin)
    .map((m) => ({ clase: 'tarjeta', id: m.id, deudaId: d.id, tarjeta: d.nombre, fecha: m.fecha, categoria: m.categoria || 'Tarjeta', nota: m.nota || '', valor: m.valor, creado: Number(m.creado) || 0 })));
  return [...deLibre, ...deBolsillo, ...deTarjeta]
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || b.creado - a.creado);
}
export function porCategoria(gastos) {
  const tot = {};
  gastos.forEach((g) => { tot[g.categoria] = (tot[g.categoria] || 0) + g.valor; });
  return tot;
}

/* =========================================================
   Tu semana
   ========================================================= */
/** La semana de ese día, de lunes a domingo y sin salirse del mes. */
export function semanaDe(mes, dia = hoyISO()) {
  const d = dia < mes.inicio ? mes.inicio : dia > mes.fin ? mes.fin : dia;
  const lunes = sumarDias(d, -((aFecha(d).getDay() + 6) % 7));
  const domingo = sumarDias(lunes, 6);
  return { lunes, desde: lunes > mes.inicio ? lunes : mes.inicio, hasta: domingo < mes.fin ? domingo : mes.fin };
}
/** Lo que anotaste con fecha de antes o de después del mes cuenta en su primera o en su última semana. */
export const enSemana = (mes, w, fecha) => (fecha >= w.desde || w.desde === mes.inicio) && (fecha <= w.hasta || w.hasta === mes.fin);
/** Lo que gastaste de tu libre en la semana de ese día y para cuánto te alcanza por semana: el libre que tenías al
    empezarla, repartido en lo que faltaba del mes. Así no se mueve con cada gasto, y sube si te llega plata.
    despues: para cuánto te alcanza en las que siguen. Son null si queda menos de una semana. */
export function tuSemana(mes, dia = hoyISO()) {
  const w = semanaDe(mes, dia);
  const { libre } = totales(mes);
  const gastado = suma(mes.gastos.filter((g) => enSemana(mes, w, g.fecha)), (g) => g.valor);
  const porSemana = (v, dias) => (v > 0 && dias > 7 ? Math.floor(v / dias * 7) : null);
  return { ...w, gastado, tenias: libre + gastado, alcanza: porSemana(libre + gastado, diasEntre(w.desde, mes.fin) + 1), despues: porSemana(libre, diasEntre(w.hasta, mes.fin)) };
}

/* =========================================================
   Semáforos
   ========================================================= */
/** Cómo vas con un tope. Rojo: te pasaste. Amarillo: a este paso no te alcanza para todo el mes, porque
    te queda menos de tres cuartos de lo que deberías tener a estas alturas. Verde: vas bien. */
export function semaforo(gastado, tope, mes, hoy = hoyISO()) {
  const dias = diasEntre(mes.inicio, mes.fin) + 1;
  const faltan = entre(diasEntre(hoy, mes.fin) + 1, 0, dias);
  const queda = tope - gastado;
  const color = queda < 0 || !(tope > 0) ? 'rojo' : queda / tope < 0.75 * faltan / dias ? 'amarillo' : 'verde';
  return { color, tope, gastado, queda, dias, faltan };
}
/** El semáforo de todo tu libre: lo que has gastado de lo que tenías para el mes. */
export function semaforoDelMes(mes, hoy = hoyISO()) {
  const t = totales(mes);
  return semaforo(t.gastado, t.libreMes, mes, hoy);
}
/** Uno por cada categoría con tope, primero los que necesitan atención. Cuenta todo lo gastado en ella: de tu
    disponible, de bolsillos y con la tarjeta. */
export function semaforosDe(s, mes = mesDe(s), hoy = hoyISO(), topes = s.topes) {
  const gastado = porCategoria(gastosDe(s, mes));
  const gravedad = { rojo: 0, amarillo: 1, verde: 2 };
  return Object.entries(topes).map(([categoria, tope]) => ({ categoria, ...semaforo(gastado[categoria] || 0, tope, mes, hoy) }))
    .sort((a, b) => gravedad[a.color] - gravedad[b.color] || b.gastado / b.tope - a.gastado / a.tope);
}
/** Lo que gastaste en esa categoría el último mes que cerraste, o null si no hay. */
export function gastadoAntes(s, categoria) {
  const cerrados = s.meses.filter((m) => m.cerrado && m.cierre && m.cierre.porCategoria).sort((a, b) => b.inicio.localeCompare(a.inicio));
  return cerrados.length ? entero(cerrados[0].cierre.porCategoria[categoria]) : null;
}

/* =========================================================
   Lo que viene
   ========================================================= */
export function agenda(s, hoy = hoyISO()) {
  const eventos = s.fechas.filter((f) => f.fecha >= hoy).map((f) => ({ fecha: f.fecha, cuando: f.cuando || '', que: f.que || '', valor: entero(f.valor), id: f.id }));
  s.deudas.forEach((d) => {
    const i = infoDeuda(s, d, hoy);
    if (i.extracto && i.extracto.porPagar > 0) {
      eventos.push({ fecha: i.extracto.vencido ? hoy : i.extracto.fechaPago, que: 'Pagar el extracto de ' + d.nombre, valor: i.extracto.porPagar, vista: 'deudas', urgente: i.extracto.vencido });
    } else if (d.diaPago && i.saldo > 0 && d.clase !== 'tarjeta') {
      eventos.push({ fecha: siguienteDia(d.diaPago, hoy), que: 'Pagar ' + d.nombre, valor: d.cuota ? Math.min(d.cuota, i.saldo) : i.saldo, vista: 'deudas' });
    }
    if (d.clase === 'tarjeta' && d.corte) eventos.push({ fecha: siguienteDia(d.corte, hoy), que: 'Corte de ' + d.nombre, valor: 0, vista: 'deudas' });
    d.cobros.forEach((c) => {
      const pend = cobrosPorConfirmar(s, hoy).some((x) => x.c === c);
      const fecha = siguienteDia(c.dia, pend ? sumarDias(hoy, 1) : hoy);
      const yaEsta = d.movs.some((m) => m.cobroId === c.id && m.paraFecha === fecha);
      eventos.push({ fecha: yaEsta ? siguienteDia(c.dia, sumarDias(fecha, 1)) : fecha, que: 'Se cobra ' + c.nombre + ' en ' + d.nombre, valor: c.valor, vista: 'deudas' });
    });
  });
  return eventos.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/* =========================================================
   Próximo mes
   ========================================================= */
export const NOMBRE_SALDO = 'Lo que te queda disponible';

/** Cómo piensas pagar una deuda el próximo mes: 'todo', 'extracto', 'otro' o 'no'. */
export function modoDeuda(s, d, info) {
  const puesto = s.plan && s.plan.deudas[d.id];
  if (puesto && puesto.modo) return puesto.modo === 'extracto' && !(info.extracto && info.extracto.conocido) ? 'todo' : puesto.modo;
  if (d.clase === 'tarjeta') return 'todo';
  return d.clase === 'cuotas' && d.cuota > 0 ? 'otro' : 'no';
}

/** Los bolsillos con plata para una deuda y cuánto de cada uno se usa para pagar `valor`.
    Primero el que todavía estabas llenando; entre los demás, el más grande. */
function bolsasDeDeuda(pendientes, valor) {
  const bolsas = {};
  pendientes.filter((i) => enBolsilloDe(i) > 0).forEach((i) => {
    const nombre = nombreBolsillo(i);
    const b = bolsas[nombre] || (bolsas[nombre] = { nombre, hay: 0, falta: 0 });
    b.hay += enBolsilloDe(i);
    b.falta += porSepararDe(i);
  });
  let queda = valor;
  return Object.values(bolsas).sort((a, b) => (b.falta > 0) - (a.falta > 0) || b.hay - a.hay).map(({ nombre, hay }) => {
    const usa = Math.min(hay, queda);
    queda -= usa;
    return { nombre, usa, sobra: hay - usa };
  });
}

/** Arma el próximo mes con lo que ya se sabe hoy: tus fijos, lo pendiente, lo que debes y lo que hayas ajustado.
    Cada fila trae `neto`: cuánto le suma o le resta a tu libre. */
export function armarPlan(s, hoy = hoyISO()) {
  const mes = mesDe(s);
  const t = totales(mes);
  const p = s.plan || planLimpio();
  const inicio = sumarDias(mes.fin, 1);
  const fin = p.fin && p.fin > inicio ? p.fin : finDeCiclo(inicio, s.diaCiclo);
  const filas = [];
  const seccionDe = (x) => (x.tipo === 'entra' ? 'entra' : metaDe(s, x.metaId) ? 'ahorro' : 'paga');
  const orden = (a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0);

  // 1. Lo que se repite cada mes (con los cambios que hayas hecho solo para este).
  const fijos = s.fijos.filter((f) => !f.pausado).sort(orden).map((f) => {
    const o = p.valores[f.id] || {};
    const x = { ...f, ...(o.valor != null ? { valor: o.valor, base: o.base, descuentos: o.descuentos } : {}) };
    arreglarValor(x);
    return { f: x, incluida: !o.fuera, cambiada: o.valor != null };
  });
  fijos.forEach(({ f, incluida, cambiada }) => filas.push({
    clave: 'f:' + f.id, origen: 'fijo', seccion: seccionDe(f), ref: f, nombre: f.nombre, valor: f.valor, incluida, cambiada,
    neto: f.tipo === 'entra' ? f.valor : -f.valor,
  }));

  // 2. Deudas. Si pagas todo o el extracto, ahí van incluidos los pagos a esa deuda que te faltan de este mes
  //    y lo que ya tienes guardado para ella. Una cuota u otra cantidad va aparte de eso.
  const conFijo = new Set(fijos.filter((x) => x.incluida && x.f.deudaId).map((x) => x.f.deudaId));
  const absorbidos = new Set();
  s.deudas.forEach((d) => {
    const info = infoDeuda(s, d, hoy);
    if (!(info.saldo > 0) || conFijo.has(d.id)) return;
    const modo = modoDeuda(s, d, info);
    const puesto = p.deudas[d.id] || {};
    const juntos = modo === 'todo' || modo === 'extracto';
    const enLista = suma(info.pendientes, restoDe);
    const valor = modo === 'todo' ? info.saldo : modo === 'extracto' ? info.extracto.porPagar : modo === 'otro' ? entre(puesto.valor != null ? puesto.valor : d.cuota, 0, Math.max(0, info.saldo - enLista)) : 0;
    if (juntos) info.pendientes.forEach((i) => absorbidos.add(i.id));
    const guardado = juntos ? info.enBolsillo : 0;
    const bolsas = juntos ? bolsasDeDeuda(info.pendientes, valor) : [];
    filas.push({ clave: 'd:' + d.id, origen: 'deuda', seccion: 'deuda', ref: d, info, modo, bolsas, enLista: juntos ? 0 : enLista, nombre: d.nombre, valor, guardado, incluida: modo !== 'no', neto: -Math.max(0, valor - guardado) });
  });

  // 3. Lo que agregaste solo para ese mes.
  p.extras.forEach((x) => filas.push({ clave: 'x:' + x.id, origen: 'extra', seccion: seccionDe(x), ref: x, nombre: x.nombre, valor: x.valor, incluida: true, neto: x.tipo === 'entra' ? x.valor : -x.valor }));

  // 4. Lo que falta de este mes. Cuenta siempre, lo pagues hoy o cuando empiece el otro: así, hacer
  //    lo que ya tenías pensado no cambia el plan. La plata de los bolsillos pasa con su pago; si quitas
  //    el pago, sigue apartada en su bolsillo.
  const enFijos = (i) => !!i.fijoId && fijos.some((x) => x.f.id === i.fijoId && x.incluida);
  mes.items.filter((i) => pendiente(i) && !absorbidos.has(i.id)).sort(orden).forEach((i) => {
    const entra = i.tipo === 'entra';
    const guardado = enBolsilloDe(i);
    const falta = entra ? porRecibirDe(i) : porSepararDe(i);
    const elegido = p.pendientes[i.id];
    filas.push({
      clave: 'p:' + i.id, origen: 'pendiente', seccion: seccionDe(i), ref: i, nombre: i.apartado ? 'Bolsillo ' + nombreBolsillo(i) : i.nombre, valor: falta, guardado,
      repetida: enFijos(i), incluida: elegido != null ? !!elegido : true,
      neto: entra ? falta : -falta,
    });
  });

  // 5. Lo apartado en un bolsillo cubre los pagos que llevan ese nombre, igual que durante el mes.
  const apartado = {};
  const apartar = (nombre, v) => { if (v > 0) apartado[nombre] = (apartado[nombre] || 0) + v; };
  filas.forEach((f) => {
    if (f.origen === 'pendiente' && (f.ref.apartado || !f.incluida)) apartar(nombreBolsillo(f.ref), f.guardado);
    if (f.origen === 'deuda') f.bolsas.forEach((b) => apartar(b.nombre, b.sobra));
  });
  filas.filter((f) => f.seccion !== 'entra' && f.incluida && f.neto < 0).forEach((f) => {
    const nombre = f.origen === 'deuda' && f.bolsas.length ? f.bolsas[0].nombre : nombreBolsillo(f.ref);
    f.cubierto = Math.min(apartado[nombre] || 0, -f.neto);
    if (f.cubierto > 0) { f.neto += f.cubierto; apartado[nombre] -= f.cubierto; }
  });

  const de = (sec) => suma(filas.filter((f) => f.seccion === sec && f.incluida), (f) => f.neto);
  const entra = t.cuenta + de('entra');
  const sale = -(de('paga') + de('deuda'));
  const ahorro = -de('ahorro');
  return { inicio, fin, nombre: nombreDeMes(inicio), saldo: t.cuenta, filas, entra, sale, ahorro, libre: entra - sale - ahorro, dias: diasEntre(inicio, fin) + 1 };
}

/* =========================================================
   Cuadrar con el banco
   ========================================================= */
/** Compara lo que dice la app con lo que dice el banco.
    banco = { cuenta, bolsillos: { nombre: valor }, deudas: { id: valor } } (solo lo que se escribió).
    vuelven = { nombre: true } si lo que falta en ese bolsillo volvió a tu disponible (y no lo gastaste). */
export function compararBanco(s, banco, vuelven = {}, hoy = hoyISO()) {
  const mes = mesDe(s);
  const difs = [];
  let esperado = totales(mes).cuenta;
  const app = esperado;
  bolsillosDe(mes).forEach((b) => {
    const v = (banco.bolsillos || {})[b.nombre];
    if (v == null || v === b.total) return;
    const dif = v - b.total;
    const vuelve = dif < 0 && !!vuelven[b.nombre];
    if (dif > 0) esperado -= dif;
    if (vuelve) esperado -= dif;
    difs.push({ clase: 'bolsillo', nombre: b.nombre, app: b.total, banco: v, dif, vuelve });
  });
  if (banco.cuenta != null && banco.cuenta !== esperado) {
    difs.unshift({ clase: 'cuenta', nombre: 'Disponible', app, esperado, banco: banco.cuenta, dif: banco.cuenta - esperado });
  }
  s.deudas.forEach((d) => {
    const v = (banco.deudas || {})[d.id];
    if (v == null) return;
    const debe = Math.max(0, infoDeuda(s, d, hoy).saldo);
    if (v !== debe) difs.push({ clase: 'deuda', id: d.id, nombre: d.nombre, app: debe, banco: v, dif: v - debe });
  });
  return difs;
}

/** Pistas para una diferencia en el disponible: un pago o una entrada con ese mismo valor. */
export function pistasDe(s, dif) {
  const items = mesDe(s).items.filter((i) => !i.pasado);
  if (dif < 0) {
    return [
      ...items.filter((i) => i.tipo === 'sale' && pendiente(i) && porSepararDe(i) === -dif).map((i) => 'pagaste «' + i.nombre + '» y no lo has marcado'),
      ...items.filter((i) => i.tipo === 'entra' && i.hecho && i.valor === -dif).map((i) => 'marcaste «' + i.nombre + '» y todavía no te ha llegado'),
    ];
  }
  return [
    ...items.filter((i) => i.tipo === 'entra' && pendiente(i) && porRecibirDe(i) === dif).map((i) => 'ya te llegó «' + i.nombre + '» y no lo has marcado'),
    ...items.filter((i) => i.tipo === 'sale' && i.hecho && i.valor === dif).map((i) => 'marcaste «' + i.nombre + '» como pagado y todavía no ha salido'),
  ];
}
