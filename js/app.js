/* Mi plata — lógica de la app.
   Todo vive en el navegador (localStorage): no hay servidor ni cuentas.
   Estructura del archivo:
     1. Utilidades        5. Acciones (lo que hace cada botón)
     2. Datos             6. Pintar la pantalla
     3. Cálculos          7. Navegación y eventos
     4. Avisos y números  8. Arranque */
(() => {
  'use strict';

  /* =========================================================
     1. Utilidades
     ========================================================= */
  const KEY = 'mi-plata';
  const KEY_GUIA = 'mi-plata-guia-vista';
  const KEY_INSTALAR_NO = 'mi-plata-instalar-no';
  const KEY_RESPALDO = 'mi-plata-ultimo-respaldo';
  const KEY_RESCATE = 'mi-plata-rescate';
  const CATEGORIAS = ['Comida', 'Domicilios', 'Mecato', 'Salidas', 'Peluquería', 'Transporte', 'Imprevistos', 'Otro'];
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
  const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const TABS = ['inicio', 'pagos', 'entradas', 'gastos', 'mas'];
  const SUBVISTAS = ['deudas', 'metas', 'mesnuevo', 'historial', 'fijos', 'fechas', 'instalar', 'datos'];

  const reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const nf = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const money = (v) => {
    const n = Math.round(Number(v) || 0);
    return (n < 0 ? '-$' : '$') + nf.format(Math.abs(n));
  };
  const deltaTxt = (v) => (v > 0 ? '+' : '−') + '$' + nf.format(Math.abs(Math.round(v)));
  const parseMoney = (s) => Number(String(s == null ? '' : s).replace(/[^0-9]/g, '')) || 0;
  const parseDecimal = (s) => {
    const n = Number(String(s == null ? '' : s).replace(/[^0-9.,]/g, '').replace(',', '.'));
    return isFinite(n) ? n : 0;
  };
  const pad = (n) => String(n).padStart(2, '0');
  const isoDe = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const hoyISO = () => isoDe(new Date());
  const diaLocal = (iso) => { const p = String(iso).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  const isoValido = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) && !isNaN(diaLocal(iso));
  const sumarDias = (iso, n) => { const d = diaLocal(iso); d.setDate(d.getDate() + n); return isoDe(d); };
  const diasEntre = (a, b) => Math.round((diaLocal(b) - diaLocal(a)) / 86400000);
  const diasDelMes = (y, m0) => new Date(y, m0 + 1, 0).getDate();
  /** Un ciclo dura un mes: del 30 nov al 29 dic, del 30 dic al 29 ene… */
  const finDeCiclo = (inicioIso) => {
    const d = diaLocal(inicioIso);
    const sig = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    const tope = new Date(sig.getFullYear(), sig.getMonth(), Math.min(d.getDate(), diasDelMes(sig.getFullYear(), sig.getMonth())));
    tope.setDate(tope.getDate() - 1);
    return isoDe(tope);
  };
  const nombreDeMes = (inicioIso) => 'Pago de ' + MESES_LARGOS[diaLocal(inicioIso).getMonth()];
  const fechaCorta = (iso) => {
    const p = String(iso || '').split('-').map(Number);
    return p.length === 3 && p[1] >= 1 && p[1] <= 12 ? p[2] + ' ' + MESES[p[1] - 1] : '';
  };
  const fechaConAnio = (iso) => {
    const p = String(iso || '').split('-').map(Number);
    return p.length === 3 && p[1] >= 1 && p[1] <= 12 ? p[2] + ' ' + MESES[p[1] - 1] + ' ' + p[0] : '';
  };
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const boton = (cls, text, fn) => {
    const b = el('button', cls, text);
    b.type = 'button';
    if (fn) b.addEventListener('click', fn);
    return b;
  };
  const campo = (label, input) => { const l = el('label', 'field'); l.append(el('span', null, label), input); return l; };
  const entrada = (attrs) => {
    const i = el('input', 'input');
    Object.entries(attrs || {}).forEach(([k, v]) => { if (v != null) i.setAttribute(k, v); });
    i.autocomplete = 'off';
    return i;
  };
  const entradaPlata = (valor, placeholder) => {
    const i = entrada({ inputmode: 'numeric', placeholder: placeholder || '' });
    if (valor != null && valor !== '') i.value = nf.format(valor);
    formatear(i);
    return i;
  };
  const svgCheck = () => {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', 'M5 12.5l4.5 4.5L19 7.5');
    s.append(p);
    return s;
  };
  const listaNatural = (xs, y = ' y ') => xs.length <= 1 ? xs.join('') : xs.slice(0, -1).join(', ') + y + xs[xs.length - 1];
  const suma = (xs, f) => xs.reduce((s, x) => s + (Number(f(x)) || 0), 0);
  function formatear(input) {
    input.addEventListener('blur', () => {
      if (!input.value.trim()) return;
      const n = parseMoney(input.value);
      input.value = n > 0 ? nf.format(n) : '';
    });
  }
  const alEnter = (input, fn) => input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); fn(); }
  });

  /* =========================================================
     2. Datos: guardar, cargar y traer respaldos viejos
     ========================================================= */
  let state = null;
  let savedAt = null;
  let storageOk = true;

  function estadoVacio() {
    const ini = hoyISO();
    return {
      v: 3,
      mesActual: 'm1',
      meses: [{ id: 'm1', nombre: nombreDeMes(ini), inicio: ini, fin: finDeCiclo(ini), items: [], gastos: [], cerrado: false }],
      fijos: [], deudas: [], metas: [], fechas: [],
    };
  }

  const num = (v) => Math.round(Number(v) || 0);
  function normalizar(s) {
    if (!s || typeof s !== 'object') return null;
    const arr = (x) => (Array.isArray(x) ? x : []);
    s.v = 3;
    s.meses = arr(s.meses).filter((m) => m && m.id && isoValido(m.inicio) && isoValido(m.fin));
    s.meses.forEach((m) => {
      m.items = arr(m.items).filter((i) => i && i.id && (i.tipo === 'entra' || i.tipo === 'sale'));
      m.items.forEach((i) => { i.valor = num(i.valor); i.hecho = !!i.hecho; i.nombre = String(i.nombre || 'Sin nombre'); });
      m.gastos = arr(m.gastos).filter((g) => g && g.id);
      m.gastos.forEach((g) => { g.valor = num(g.valor); });
      m.cerrado = !!m.cerrado;
    });
    s.fijos = arr(s.fijos).filter((f) => f && f.id && (f.tipo === 'entra' || f.tipo === 'sale'));
    s.fijos.forEach((f) => { f.valor = num(f.valor); });
    s.deudas = arr(s.deudas).filter((d) => d && d.id);
    s.deudas.forEach((d) => {
      d.saldoInicial = num(d.saldoInicial);
      d.movs = arr(d.movs).filter((m) => m && m.id);
      d.movs.forEach((m) => { m.valor = num(m.valor); });
    });
    s.metas = arr(s.metas).filter((m) => m && m.id);
    s.metas.forEach((m) => {
      m.meta = num(m.meta); m.ahorradoInicial = num(m.ahorradoInicial); m.porRecibir = num(m.porRecibir);
      m.movs = arr(m.movs).filter((x) => x && x.id);
      m.movs.forEach((x) => { x.valor = num(x.valor); });
    });
    s.fechas = arr(s.fechas).filter((f) => f && f.id && isoValido(f.fecha));
    if (!s.meses.length) return null;
    if (!s.meses.some((m) => m.id === s.mesActual)) s.mesActual = s.meses[s.meses.length - 1].id;
    return s;
  }

  /** Respaldos de la versión anterior (un solo mes, tarjeta y fondo fijos). */
  function migrarV2(v2) {
    const mes = v2.mes || {};
    const tarjeta = v2.tarjeta || {};
    const fondo = v2.fondo || {};
    const esFijo = (i) => (i.tipo === 'sale' && i.grupo === 'cuentas' && !i.propio) || (i.tipo === 'entra' && i.id === 'e1');
    const items = (v2.items || []).map((i) => {
      const it = clone(i);
      if (i.grupo === 'tarjeta') it.deudaId = 'tarjeta';
      if (i.grupo === 'ahorro') it.metaId = 'fondo';
      if (esFijo(i)) it.fijoId = 'f-' + i.id;
      delete it.grupo;
      return it;
    });
    const fijos = (v2.items || []).filter(esFijo)
      .map((i) => ({ id: 'f-' + i.id, tipo: i.tipo, nombre: i.nombre, nota: i.nota || '', valor: i.valor, orden: i.orden || 0 }));
    const s = {
      v: 3,
      mesActual: 'm-' + (mes.id || 'actual'),
      meses: [{ id: 'm-' + (mes.id || 'actual'), nombre: mes.nombre || 'Mi mes', inicio: mes.inicio, fin: mes.fin, items, gastos: v2.gastos || [], cerrado: false }],
      fijos,
      deudas: [],
      metas: [],
      fechas: (v2.fechas || []).map((f) => ({ id: f.id || uid('fe'), fecha: f.fecha, cuando: f.cuando || '', que: f.que || '', valor: f.valor || 0 })),
    };
    if (tarjeta.deuda) {
      s.deudas.push({
        id: 'tarjeta', nombre: 'Tarjeta de crédito', saldoInicial: tarjeta.deuda, fechaInicial: mes.inicio,
        cuota: 0, diaPago: tarjeta.limite ? diaLocal(tarjeta.limite).getDate() : null, tasa: 0,
        nota: tarjeta.despues || '', movs: [],
      });
    }
    if (fondo.meta) {
      s.metas.push({
        id: 'fondo', nombre: 'Fondo de emergencia', meta: fondo.meta, ahorradoInicial: fondo.en_bolsillo || 0,
        porRecibir: fondo.te_debe_mama || 0, porRecibirNota: fondo.te_debe_mama ? 'Te lo debe tu mamá' : '',
        nota: fondo.nota || '', movs: [],
      });
    }
    return s;
  }

  /** Lee un respaldo (de esta versión o de la anterior). Devuelve el estado o null. */
  function desdeRespaldo(j) {
    if (!j || j.app !== 'mi-plata' || !j.state) return null;
    if (j.v === 3) return normalizar(clone(j.state));
    if (j.v === 2 && Array.isArray(j.state.items) && j.state.mes) return normalizar(migrarV2(j.state));
    return null;
  }

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { storageOk = false; }
    if (!raw) return null;
    try {
      const j = JSON.parse(raw);
      const s = desdeRespaldo(j);
      if (s) { savedAt = j.at || null; return s; }
    } catch (e) { /* se guarda abajo para no perderlo */ }
    // No se pudo leer: se guarda una copia aparte para poder rescatarla.
    try { localStorage.setItem(KEY_RESCATE, raw); } catch (e) { /* nada */ }
    return null;
  }

  let persistenciaPedida = false;
  function save() {
    savedAt = Date.now();
    try {
      if (state) localStorage.setItem(KEY, JSON.stringify({ app: 'mi-plata', v: 3, at: savedAt, state }));
      else localStorage.removeItem(KEY);
      storageOk = true;
    } catch (e) {
      storageOk = false;
    }
    if (!persistenciaPedida && navigator.storage && navigator.storage.persist) {
      persistenciaPedida = true;
      navigator.storage.persist().catch(() => {});
    }
  }

  const mesActual = () => state.meses.find((m) => m.id === state.mesActual);
  const deudaPorId = (id) => (id ? state.deudas.find((d) => d.id === id) : null);
  const metaPorId = (id) => (id ? state.metas.find((m) => m.id === id) : null);
  const todosLosItems = () => state.meses.flatMap((m) => m.items.map((it) => ({ it, mes: m })));

  /* =========================================================
     3. Cálculos
     ========================================================= */
  /** Lo que ya salió de un pago (todo si está pagado, o la suma de lo que fuiste sacando). */
  const pagadoDe = (it) => (it.hecho ? Number(it.valor) || 0 : Math.min(Number(it.valor) || 0, suma(it.salidas || [], (x) => x.valor)));
  const restoDe = (it) => (Number(it.valor) || 0) - pagadoDe(it);
  /** Entradas que llegan por partes (por ejemplo, turnos). */
  const recibidoDe = (it) => (it.hecho ? Number(it.valor) || 0 : Math.min(Number(it.valor) || 0, suma(it.llegadas || [], (x) => x.valor)));
  /** Lo que hay en el bolsillo para este pago: lo separado menos lo que ya se sacó de ahí. */
  const enBolsilloDe = (it) => {
    if (it.tipo !== 'sale' || !it.bolsillo || it.hecho) return 0;
    const separado = it.separado != null ? Number(it.separado) || 0 : Number(it.valor) || 0;
    const sacado = suma((it.salidas || []).filter((x) => x.deBolsillo !== false), (x) => x.valor);
    return Math.max(0, Math.min(restoDe(it), separado - sacado));
  };
  /** Lo que falta pagar y todavía no está separado. */
  const porSepararDe = (it) => (it.hecho ? 0 : restoDe(it) - enBolsilloDe(it));

  function totales(mes = mesActual()) {
    const t = {
      recibido: 0, porRecibir: 0, pagado: 0, porPagar: 0, bolsillos: 0, entraTotal: 0, saleTotal: 0, gastado: 0,
      nSale: 0, nSaleHechos: 0, nBolsillo: 0, nPorSeparar: 0, nEntra: 0, nEntraHechos: 0,
    };
    mes.items.forEach((it) => {
      if (it.pasado) return;
      const v = Number(it.valor) || 0;
      if (it.tipo === 'entra') {
        t.entraTotal += v; t.nEntra++;
        const r = recibidoDe(it);
        t.recibido += r; t.porRecibir += v - r;
        if (it.hecho) t.nEntraHechos++;
      } else {
        t.saleTotal += v; t.nSale++;
        t.pagado += pagadoDe(it);
        if (it.hecho) t.nSaleHechos++;
        else {
          const b = enBolsilloDe(it);
          t.bolsillos += b; t.porPagar += restoDe(it) - b;
          if (b > 0) t.nBolsillo++;
          if (porSepararDe(it) > 0) t.nPorSeparar++;
        }
      }
    });
    t.gastado = suma(mes.gastos, (g) => g.valor);
    // «cuenta» es el disponible: lo que el banco muestra sin contar bolsillos.
    t.cuenta = t.recibido - t.pagado - t.bolsillos - t.gastado;
    t.totalCuenta = t.cuenta + t.bolsillos;
    t.nPendPagos = t.nPorSeparar;
    t.libre = t.entraTotal - t.saleTotal;
    t.queda = t.libre - t.gastado;
    const hoy = hoyISO();
    const desde = hoy > mes.inicio ? hoy : mes.inicio;
    t.dias = Math.max(0, diasEntre(desde, mes.fin) + 1);
    const disp = Math.max(0, t.queda);
    t.semana = t.dias >= 7 ? Math.round(disp / t.dias * 7) : Math.round(disp);
    return t;
  }

  function porCategoria(gastos) {
    const tot = {};
    gastos.forEach((g) => { tot[g.categoria] = (tot[g.categoria] || 0) + (Number(g.valor) || 0); });
    return tot;
  }

  function proximaFecha(dia) {
    const hoy = diaLocal(hoyISO());
    let y = hoy.getFullYear();
    let m = hoy.getMonth();
    let d = new Date(y, m, Math.min(dia, diasDelMes(y, m)));
    if (d < hoy) { m += 1; if (m > 11) { m = 0; y += 1; } d = new Date(y, m, Math.min(dia, diasDelMes(y, m))); }
    return isoDe(d);
  }

  function infoDeuda(d) {
    let cargos = 0; let pagosMan = 0; let ajustes = 0;
    d.movs.forEach((m) => {
      if (m.tipo === 'cargo') cargos += m.valor;
      else if (m.tipo === 'pago') pagosMan += m.valor;
      else if (m.tipo === 'ajuste') ajustes += m.valor;
    });
    const vinculados = todosLosItems().filter(({ it }) => it.tipo === 'sale' && it.deudaId === d.id && pagadoDe(it) > 0 && !it.pasado);
    const pagosItems = suma(vinculados, (x) => pagadoDe(x.it));
    const saldo = d.saldoInicial + cargos + ajustes - pagosMan - pagosItems;
    const pagado = pagosMan + pagosItems;
    const total = pagado + Math.max(0, saldo);
    return {
      saldo, pagado, total, vinculados,
      cuotasFaltan: d.cuota > 0 && saldo > 0 ? Math.ceil(saldo / d.cuota) : null,
      interes: d.tasa > 0 && saldo > 0 ? Math.round(saldo * d.tasa / 100) : null,
      proximo: d.diaPago && saldo > 0 ? proximaFecha(d.diaPago) : null,
    };
  }

  function infoMeta(m) {
    const abonos = suma(m.movs, (x) => x.valor);
    const vinculados = todosLosItems().filter(({ it }) => it.tipo === 'sale' && it.metaId === m.id && (it.hecho || it.bolsillo) && !it.pasado);
    const ahorrado = m.ahorradoInicial + abonos + suma(vinculados, (x) => x.it.valor);
    const porRecibir = m.porRecibir || 0;
    return { ahorrado, porRecibir, vinculados, falta: Math.max(0, m.meta - ahorrado - porRecibir) };
  }

  const destinoDe = (x) => (deudaPorId(x.deudaId) ? 'd:' + x.deudaId : metaPorId(x.metaId) ? 'm:' + x.metaId : '');
  function aplicarDestino(x, destino) {
    delete x.deudaId; delete x.metaId;
    if (destino && destino.startsWith('d:') && deudaPorId(destino.slice(2))) x.deudaId = destino.slice(2);
    if (destino && destino.startsWith('m:') && metaPorId(destino.slice(2))) x.metaId = destino.slice(2);
  }
  function textoDestino(x) {
    const d = deudaPorId(x.deudaId);
    if (d) return 'Abona a ' + d.nombre;
    const m = metaPorId(x.metaId);
    if (m) return 'Va a ' + m.nombre;
    return '';
  }

  /* =========================================================
     4. Avisos y números animados
     ========================================================= */
  function setNum(node, value, animate) {
    const from = Number(node.dataset.v);
    node.dataset.v = String(value);
    node.classList.toggle('neg', value < 0);
    if (node._raf) cancelAnimationFrame(node._raf);
    if (!animate || reduceMotion || !isFinite(from) || from === value) { node.textContent = money(value); return; }
    const dur = 650;
    let start = null;
    const step = (ts) => {
      if (start === null) start = ts;
      const p = Math.min(1, (ts - start) / dur);
      node.textContent = money(from + (value - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) node._raf = requestAnimationFrame(step);
    };
    node._raf = requestAnimationFrame(step);
  }
  function pulse(id, d) {
    if (!d) return;
    const tile = document.getElementById(id);
    const chip = tile.querySelector('.kpi-delta');
    chip.textContent = deltaTxt(d);
    chip.className = 'kpi-delta show ' + (d > 0 ? 'up' : 'down');
    tile.classList.remove('flash-up', 'flash-down');
    void tile.offsetWidth;
    tile.classList.add(d > 0 ? 'flash-up' : 'flash-down');
    clearTimeout(tile._t);
    tile._t = setTimeout(() => { chip.classList.remove('show'); tile.classList.remove('flash-up', 'flash-down'); }, 2400);
  }
  function setMeter(node, frac, over) {
    if (!node) return;
    node.firstElementChild.style.width = (Math.max(0, Math.min(1, frac || 0)) * 100).toFixed(2) + '%';
    node.classList.toggle('m-over', !!over);
  }
  const medidor = (frac, cls) => { const m = el('div', 'meter thin ' + (cls || '')); m.append(el('span')); setMeter(m, frac); return m; };
  function barraRepartida(partes, etiqueta) {
    const tot = Math.max(1, suma(partes, (p) => p[0]));
    const b = el('div', 'split');
    b.setAttribute('role', 'img');
    b.setAttribute('aria-label', etiqueta);
    partes.filter((p) => p[0] > 0).forEach(([v, color, nombre]) => {
      const s = el('span');
      s.style.flexGrow = String(v / tot);
      s.style.background = color;
      s.title = nombre + ': ' + money(v);
      b.append(s);
    });
    return b;
  }

  let toastTimer = null;
  let undoFn = null;
  function toast(title, sub, undo) {
    $('#toast-title').textContent = title;
    const s = $('#toast-sub');
    s.textContent = sub || '';
    s.hidden = !sub;
    undoFn = undo || null;
    $('#toast-undo').hidden = !undo;
    $('#toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, undo ? 6500 : 3200);
  }
  function hideToast() { $('#toast').classList.remove('show'); undoFn = null; }

  /* =========================================================
     5. Acciones
     ========================================================= */
  let abierto = null;          // panel de edición abierto (uno a la vez)
  const detallesAbiertos = new Set();

  function commit() { save(); render(true); }

  /** Cambia el estado, guarda, pinta y ofrece «Deshacer». */
  function hacer(mutar, mensaje) {
    const antes = JSON.stringify(state);
    if (mutar() === false) return;
    abierto = null;
    commit();
    const t = state ? totales() : null;
    const [titulo, sub] = typeof mensaje === 'function' ? mensaje(t) : mensaje;
    toast(titulo, sub, () => {
      state = JSON.parse(antes);
      save();
      render(true);
      if (vista === 'bienvenida') showView('inicio');
      toast('Listo, lo deshice', '');
    });
  }

  const buscarItem = (id) => mesActual().items.find((i) => i.id === id);

  /** estado: 'hecho' (pagado o recibido), 'bolsillo' (separado, aún no pagado) o 'pendiente'. */
  /** Nombre del bolsillo: el que tenga, o lo que va antes de «:» (Moto: gasolina → Moto). */
  const nombreBolsillo = (it) => (it.bolsilloNombre || String(it.nombre).split(':')[0].replace(/\s*\(.*\)\s*$/, '')).trim() || 'General';

  function marcarItem(id, estado) {
    const it = buscarItem(id);
    if (!it) return;
    const desdeBolsillo = !!it.bolsillo;
    hacer(() => {
      it.hecho = estado === 'hecho';
      it.fecha_hecho = it.hecho ? hoyISO() : null;
      // Si estaba completo por partes y lo desmarcas, vuelve entero.
      if (!it.hecho && it.salidas && suma(it.salidas, (x) => x.valor) >= it.valor) it.salidas = [];
      if (!it.hecho && it.llegadas && suma(it.llegadas, (x) => x.valor) >= it.valor) it.llegadas = [];
      if (estado !== 'bolsillo') delete it.separado;
      it.bolsillo = estado === 'bolsillo';
      if (it.bolsillo && !it.bolsilloNombre) it.bolsilloNombre = nombreBolsillo(it);
      it.fecha_bolsillo = it.bolsillo ? hoyISO() : null;
    }, (t) => {
      const d = deudaPorId(it.deudaId);
      const m = metaPorId(it.metaId);
      const deudaTxt = d ? ' ' + d.nombre + ' quedó en ' + money(Math.max(0, infoDeuda(d).saldo)) + '.' : '';
      if (estado === 'hecho' && it.tipo === 'entra') return ['Te llegó ' + money(it.valor) + ': ' + it.nombre, 'Ahora tienes ' + money(t.cuenta) + ' disponibles.'];
      if (estado === 'bolsillo') {
        return ['Separaste ' + money(it.valor) + ' en el bolsillo ' + nombreBolsillo(it) + ': ' + it.nombre,
          'Disponible: ' + money(t.cuenta) + ' · En bolsillos: ' + money(t.bolsillos) + '.' + (m ? ' Tu meta lleva ' + money(infoMeta(m).ahorrado) + '.' : ' Tu libre sigue igual.')];
      }
      if (estado === 'hecho' && desdeBolsillo) {
        return ['Pagaste ' + money(it.valor) + ' con lo del bolsillo: ' + it.nombre, 'Tu disponible no cambia (' + money(t.cuenta) + '). En bolsillos quedan ' + money(t.bolsillos) + '.' + deudaTxt];
      }
      if (estado === 'hecho') {
        const extra = d ? deudaTxt : m ? ' Tu meta lleva ' + money(infoMeta(m).ahorrado) + '.' : ' Tu libre sigue igual: ese pago ya estaba descontado.';
        return ['Pagaste ' + money(it.valor) + ': ' + it.nombre, 'Te quedan ' + money(t.cuenta) + ' disponibles.' + extra];
      }
      return ['Desmarcaste: ' + it.nombre, it.tipo === 'entra' ? 'Volvió a «Te falta recibir».' : 'Volvió a «Te falta pagar».' + (desdeBolsillo ? ' La plata vuelve a tu disponible.' : '')];
    });
  }

  /** Sacar o pagar una parte: queda anotado dentro del mismo pago. Cuando se completa, el pago queda pagado. */
  function pagarParte(id, monto, para, deBolsillo) {
    const it = buscarItem(id);
    if (!it || it.hecho || !(monto > 0) || monto > restoDe(it)) return;
    const eraBolsillo = deBolsillo == null ? !!it.bolsillo : deBolsillo;
    hacer(() => {
      it.salidas = it.salidas || [];
      it.salidas.push({ id: uid('s'), fecha: hoyISO(), valor: monto, nota: para || '', deBolsillo: eraBolsillo });
      if (!eraBolsillo && it.bolsillo && it.separado == null) it.separado = enBolsilloDe({ ...it, salidas: it.salidas.slice(0, -1) });
      if (restoDe(it) <= 0) { it.hecho = true; it.fecha_hecho = hoyISO(); }
    }, (t) => it.hecho
      ? ['Completaste ' + it.nombre + ': ' + money(it.valor), 'Ya salió todo' + (eraBolsillo ? ' del bolsillo' : '') + '. Disponible: ' + money(t.cuenta) + '.']
      : [(eraBolsillo ? 'Sacaste ' : 'Pagaste ') + money(monto) + (para ? ' para ' + para : '') + ' de ' + it.nombre,
        'Quedan ' + money(eraBolsillo ? enBolsilloDe(it) : restoDe(it)) + (eraBolsillo ? ' en el bolsillo' : ' por pagar') + '. Disponible: ' + money(t.cuenta) + '.']);
  }

  /** Mete plata en el bolsillo de un pago (sin deshacer propio). */
  function meterEnBolsillo(it, monto, nombreBolsa) {
    const yaHay = enBolsilloDe(it);
    const sacado = suma((it.salidas || []).filter((x) => x.deBolsillo !== false), (x) => x.valor);
    it.bolsillo = true;
    it.separado = yaHay + monto + sacado;
    if (nombreBolsa) it.bolsilloNombre = nombreBolsa;
    else if (!it.bolsilloNombre) it.bolsilloNombre = nombreBolsillo(it);
    if (!it.fecha_bolsillo) it.fecha_bolsillo = hoyISO();
  }

  /** Separar en un bolsillo todo o una parte de un pago. */
  function separarParte(id, monto, nombreBolsa) {
    const it = buscarItem(id);
    if (!it || it.hecho || !(monto > 0) || monto > porSepararDe(it)) return;
    hacer(() => meterEnBolsillo(it, monto, nombreBolsa), (t) => ['Separaste ' + money(monto) + ' en el bolsillo ' + nombreBolsillo(it) + ': ' + it.nombre,
      'Disponible: ' + money(t.cuenta) + ' · En bolsillos: ' + money(t.bolsillos) + (porSepararDe(it) > 0 ? '. Te falta separar ' + money(porSepararDe(it)) + '.' : '.')]);
  }

  /** Registrar que te llegó todo o una parte de una entrada. */
  function recibirParte(id, monto, bolsaId) {
    const it = buscarItem(id);
    if (!it || it.hecho || !(monto > 0)) return;
    const falta = it.valor - recibidoDe(it);
    if (monto > falta) return;
    const destino = bolsaId ? buscarItem(bolsaId) : null;
    const aBolsa = destino && !destino.hecho ? Math.min(monto, porSepararDe(destino)) : 0;
    hacer(() => {
      it.llegadas = it.llegadas || [];
      it.llegadas.push({ id: uid('l'), fecha: hoyISO(), valor: monto });
      if (recibidoDe(it) >= it.valor) { it.hecho = true; it.fecha_hecho = hoyISO(); }
      if (aBolsa > 0) meterEnBolsillo(destino, aBolsa);
    }, (t) => [(it.hecho ? 'Te llegó todo: ' + it.nombre + ' (' + money(it.valor) + ')' : 'Te llegaron ' + money(monto) + ' de ' + it.nombre)
        + (aBolsa > 0 ? ' → bolsillo ' + nombreBolsillo(destino) : ''),
      (it.hecho ? '' : 'Faltan ' + money(it.valor - recibidoDe(it)) + '. ')
        + (aBolsa > 0 ? 'En el bolsillo ' + nombreBolsillo(destino) + ': ' + money(enBolsilloDe(destino)) + '. ' : '')
        + 'Disponible: ' + money(t.cuenta) + '.']);
  }
  function quitarSalida(id, salidaId) {
    const it = buscarItem(id);
    if (!it) return;
    hacer(() => {
      it.salidas = (it.salidas || []).filter((x) => x.id !== salidaId);
      if (it.hecho && restoDe({ ...it, hecho: false }) > 0 && (it.salidas.length)) { it.hecho = false; it.fecha_hecho = null; }
    }, (t) => ['Quitaste esa salida de ' + it.nombre, 'Disponible: ' + money(t.cuenta) + '.']);
  }

  function guardarItem(id, cambios) {
    const it = buscarItem(id);
    if (!it) return;
    hacer(() => {
      it.nombre = cambios.nombre || it.nombre;
      if (cambios.bolsilloNombre) it.bolsilloNombre = cambios.bolsilloNombre;
      it.valor = cambios.valor;
      if (it.tipo === 'sale') aplicarDestino(it, cambios.destino);
    }, (t) => ['Guardado: ' + it.nombre + ' (' + money(it.valor) + ')', 'Tu libre para gastar ahora es ' + money(t.queda) + '.']);
  }

  function quitarItem(id) {
    const it = buscarItem(id);
    if (!it) return;
    hacer(() => { mesActual().items = mesActual().items.filter((x) => x.id !== id); },
      (t) => ['Quitaste: ' + it.nombre, 'Tu libre para gastar ahora es ' + money(t.queda) + '.']);
  }

  function agregarItem(tipo, nombre, valor, destino) {
    hacer(() => {
      const it = { id: uid('i'), tipo, nombre, nota: '', valor, hecho: false, fecha_hecho: null, orden: 900 + mesActual().items.length };
      if (tipo === 'sale') aplicarDestino(it, destino);
      mesActual().items.push(it);
    }, (t) => ['Agregaste: ' + nombre + ' (' + money(valor) + ')', 'Tu libre para gastar ahora es ' + money(t.queda) + '.']);
  }

  function anotarGasto(valor, categoria, nota) {
    hacer(() => {
      mesActual().gastos.push({ id: uid('g'), fecha: hoyISO(), categoria, nota, valor, creado: Date.now() });
    }, (t) => ['Anotado: ' + categoria + ' ' + money(valor), 'Te quedan ' + money(t.queda) + ' libres para gastar.']);
  }

  function borrarGasto(id) {
    const g = mesActual().gastos.find((x) => x.id === id);
    if (!g) return;
    hacer(() => { mesActual().gastos = mesActual().gastos.filter((x) => x.id !== id); },
      (t) => ['Borraste el gasto de ' + g.categoria + ' (' + money(g.valor) + ')', 'Te quedan ' + money(t.queda) + ' libres.']);
  }

  // ---- Deudas ----
  function crearDeuda(datos) {
    hacer(() => {
      state.deudas.push({
        id: uid('d'), nombre: datos.nombre, saldoInicial: datos.saldo, fechaInicial: hoyISO(),
        cuota: datos.cuota || 0, diaPago: datos.dia || null, tasa: datos.tasa || 0, nota: datos.nota || '', movs: [],
      });
    }, ['Agregaste la deuda: ' + datos.nombre, 'Debes ' + money(datos.saldo) + '. Si pagas una cuota en Pagos, dile que abona a esta deuda.']);
  }
  function movimientoDeuda(id, tipo, valor, nota) {
    const d = deudaPorId(id);
    if (!d) return;
    hacer(() => { d.movs.push({ id: uid('dm'), fecha: hoyISO(), tipo, valor, nota }); },
      () => [(tipo === 'pago' ? 'Registraste un pago a ' : 'Agregaste una compra a ') + d.nombre + ': ' + money(valor),
        'Ahora debes ' + money(Math.max(0, infoDeuda(d).saldo)) + '.']);
  }
  function editarDeuda(id, datos) {
    const d = deudaPorId(id);
    if (!d) return;
    hacer(() => {
      d.nombre = datos.nombre || d.nombre;
      d.cuota = datos.cuota || 0;
      d.diaPago = datos.dia || null;
      d.tasa = datos.tasa || 0;
      d.nota = datos.nota || '';
      const actual = infoDeuda(d).saldo;
      if (datos.saldo !== actual) d.movs.push({ id: uid('dm'), fecha: hoyISO(), tipo: 'ajuste', valor: datos.saldo - actual, nota: 'Corregiste el saldo' });
    }, () => ['Guardaste ' + d.nombre, 'Ahora debes ' + money(Math.max(0, infoDeuda(d).saldo)) + '.']);
  }
  function eliminarDeuda(id) {
    const d = deudaPorId(id);
    if (!d) return;
    hacer(() => {
      state.deudas = state.deudas.filter((x) => x.id !== id);
      state.meses.forEach((m) => m.items.forEach((i) => { if (i.deudaId === id) delete i.deudaId; }));
      state.fijos.forEach((f) => { if (f.deudaId === id) delete f.deudaId; });
    }, ['Eliminaste la deuda: ' + d.nombre, '']);
  }
  function quitarMovDeuda(deudaId, movId) {
    const d = deudaPorId(deudaId);
    if (!d) return;
    hacer(() => { d.movs = d.movs.filter((m) => m.id !== movId); },
      () => ['Quitaste el movimiento', 'Ahora debes ' + money(Math.max(0, infoDeuda(d).saldo)) + '.']);
  }

  // ---- Metas ----
  function crearMeta(datos) {
    hacer(() => {
      state.metas.push({ id: uid('mt'), nombre: datos.nombre, meta: datos.meta, ahorradoInicial: datos.ahorrado || 0, porRecibir: 0, porRecibirNota: '', nota: datos.nota || '', movs: [] });
    }, ['Creaste la meta: ' + datos.nombre, 'Quieres juntar ' + money(datos.meta) + '.']);
  }
  function abonoMeta(id, valor, nota) {
    const m = metaPorId(id);
    if (!m) return;
    hacer(() => { m.movs.push({ id: uid('mm'), fecha: hoyISO(), valor, nota }); },
      () => ['Sumaste ' + money(valor) + ' a ' + m.nombre, 'Llevas ' + money(infoMeta(m).ahorrado) + ' de ' + money(m.meta) + '.']);
  }
  function recibirPendienteMeta(id) {
    const m = metaPorId(id);
    if (!m || !(m.porRecibir > 0)) return;
    const v = m.porRecibir;
    hacer(() => {
      m.movs.push({ id: uid('mm'), fecha: hoyISO(), valor: v, nota: m.porRecibirNota || 'Lo que estaba pendiente' });
      m.porRecibir = 0;
    }, () => ['Te llegaron ' + money(v) + ' para ' + m.nombre, 'Llevas ' + money(infoMeta(m).ahorrado) + ' de ' + money(m.meta) + '.']);
  }
  function editarMeta(id, datos) {
    const m = metaPorId(id);
    if (!m) return;
    hacer(() => {
      m.nombre = datos.nombre || m.nombre;
      m.meta = datos.meta;
      m.porRecibir = datos.porRecibir || 0;
      m.porRecibirNota = datos.porRecibirNota || '';
      m.nota = datos.nota || '';
      const actual = infoMeta(m).ahorrado;
      if (datos.ahorrado !== actual) m.movs.push({ id: uid('mm'), fecha: hoyISO(), valor: datos.ahorrado - actual, nota: 'Corregiste lo ahorrado' });
    }, () => ['Guardaste ' + m.nombre, 'Llevas ' + money(infoMeta(m).ahorrado) + ' de ' + money(m.meta) + '.']);
  }
  function eliminarMeta(id) {
    const m = metaPorId(id);
    if (!m) return;
    hacer(() => {
      state.metas = state.metas.filter((x) => x.id !== id);
      state.meses.forEach((ms) => ms.items.forEach((i) => { if (i.metaId === id) delete i.metaId; }));
      state.fijos.forEach((f) => { if (f.metaId === id) delete f.metaId; });
    }, ['Eliminaste la meta: ' + m.nombre, '']);
  }
  function quitarMovMeta(metaId, movId) {
    const m = metaPorId(metaId);
    if (!m) return;
    hacer(() => { m.movs = m.movs.filter((x) => x.id !== movId); },
      () => ['Quitaste el movimiento', 'Llevas ' + money(infoMeta(m).ahorrado) + ' de ' + money(m.meta) + '.']);
  }

  // ---- Pagos fijos (plantilla del mes) ----
  function agregarFijo(tipo, nombre, valor, destino) {
    hacer(() => {
      const f = { id: uid('f'), tipo, nombre, nota: '', valor, orden: 900 + state.fijos.length };
      if (tipo === 'sale') aplicarDestino(f, destino);
      state.fijos.push(f);
    }, ['Agregaste a tus fijos: ' + nombre, 'Se va a cargar solo cuando empieces un mes nuevo.']);
  }
  function guardarFijo(id, cambios) {
    const f = state.fijos.find((x) => x.id === id);
    if (!f) return;
    hacer(() => {
      f.nombre = cambios.nombre || f.nombre;
      f.valor = cambios.valor;
      if (f.tipo === 'sale') aplicarDestino(f, cambios.destino);
    }, ['Guardado en tus fijos: ' + f.nombre + ' (' + money(cambios.valor) + ')', 'Aplica desde el próximo mes.']);
  }
  function quitarFijo(id) {
    const f = state.fijos.find((x) => x.id === id);
    if (!f) return;
    hacer(() => { state.fijos = state.fijos.filter((x) => x.id !== id); }, ['Quitaste de tus fijos: ' + f.nombre, 'Ya no se va a cargar en los meses nuevos.']);
  }

  // ---- Fechas ----
  function agregarFecha(fecha, que, valor) {
    hacer(() => { state.fechas.push({ id: uid('fe'), fecha, cuando: '', que, valor: valor || 0 }); },
      ['Agregaste la fecha: ' + fechaCorta(fecha), que]);
  }
  function quitarFecha(id) {
    const f = state.fechas.find((x) => x.id === id);
    if (!f) return;
    hacer(() => { state.fechas = state.fechas.filter((x) => x.id !== id); }, ['Quitaste la fecha', f.que]);
  }

  // ---- Mes ----
  function editarMesActual(nombre, inicio, fin) {
    const m = mesActual();
    hacer(() => { m.nombre = nombre || m.nombre; m.inicio = inicio; m.fin = fin; },
      ['Guardaste el mes: ' + (nombre || m.nombre), fechaCorta(inicio) + ' – ' + fechaCorta(fin)]);
  }

  function empezarMes(datos) {
    const viejo = mesActual();
    hacer(() => {
      const t = totales(viejo);
      viejo.cerrado = true;
      viejo.cierre = {
        fecha: hoyISO(), cuenta: t.cuenta, cuentaReal: datos.saldo,
        recibido: t.recibido, pagado: t.pagado, gastado: t.gastado,
        entraTotal: t.entraTotal, saleTotal: t.saleTotal, libre: t.libre,
        porPagar: t.porPagar, porRecibir: t.porRecibir, bolsillos: t.bolsillos,
        porCategoria: porCategoria(viejo.gastos),
      };
      const nuevo = { id: uid('m'), nombre: datos.nombre, inicio: datos.inicio, fin: datos.fin, items: [], gastos: [], cerrado: false };
      let orden = 0;
      if (datos.saldo > 0) {
        nuevo.items.push({ id: uid('i'), tipo: 'entra', nombre: 'Saldo del mes pasado', nota: 'Lo que te quedó de ' + viejo.nombre, valor: datos.saldo, hecho: true, fecha_hecho: hoyISO(), orden: orden++ });
      }
      state.fijos.filter((f) => datos.fijos.includes(f.id)).sort((a, b) => (a.orden || 0) - (b.orden || 0)).forEach((f) => {
        const it = { id: uid('i'), tipo: f.tipo, nombre: f.nombre, nota: f.nota || '', valor: f.valor, hecho: false, fecha_hecho: null, orden: orden++, fijoId: f.id };
        aplicarDestino(it, destinoDe(f));
        nuevo.items.push(it);
      });
      const pasan = viejo.items.filter((i) => datos.pendientes.includes(i.id));
      // Lo que sigue en bolsillos pasa con su plata: entra como «Bolsillos del mes pasado» y sale como separado.
      const enBolsillo = suma(pasan, enBolsilloDe);
      if (enBolsillo > 0) {
        nuevo.items.push({ id: uid('i'), tipo: 'entra', nombre: 'Bolsillos del mes pasado', nota: 'Lo que tenías separado sin pagar', valor: enBolsillo, hecho: true, fecha_hecho: hoyISO(), orden: orden++ });
      }
      pasan.forEach((i) => {
        const it = clone(i);
        it.id = uid('i');
        it.valor = i.tipo === 'sale' ? restoDe(i) : i.valor - recibidoDe(i);
        if (i.tipo === 'sale' && i.bolsillo) it.separado = enBolsilloDe(i);
        it.salidas = [];
        it.llegadas = [];
        it.hecho = false;
        it.fecha_hecho = null;
        it.orden = orden++;
        it.nota = [i.nota, 'Quedó pendiente de ' + viejo.nombre].filter(Boolean).join(' · ');
        delete it.pasado;
        nuevo.items.push(it);
        i.pasado = true;
      });
      state.meses.push(nuevo);
      state.mesActual = nuevo.id;
    }, ['Empezaste ' + datos.nombre, viejo.nombre + ' quedó guardado en el Historial.']);
    showView('inicio');
  }

  // ---- Respaldo ----
  function descargarRespaldo() {
    const d = new Date();
    const nombre = 'respaldo-mi-plata-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.json';
    const blob = new Blob([JSON.stringify({ app: 'mi-plata', v: 3, at: Date.now(), state }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    try { localStorage.setItem(KEY_RESPALDO, String(Date.now())); } catch (e) { /* nada */ }
    toast('Respaldo descargado', 'Quedó en tu carpeta de descargas. Guárdalo también en Drive o WhatsApp.');
    if (state) render();
  }
  function diasSinRespaldo() {
    let t = 0;
    try { t = Number(localStorage.getItem(KEY_RESPALDO)) || 0; } catch (e) { t = 0; }
    return t ? Math.floor((Date.now() - t) / 86400000) : null;
  }
  function descargarRescate() {
    let raw = null;
    try { raw = localStorage.getItem(KEY_RESCATE); } catch (e) { raw = null; }
    if (!raw) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
    a.download = 'mi-plata-rescate.json';
    document.body.append(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  async function leerRespaldo(file) {
    const j = JSON.parse(await file.text());
    const s = desdeRespaldo(j);
    if (!s) throw new Error('formato');
    return s;
  }

  /* =========================================================
     6. Pintar la pantalla
     ========================================================= */
  let lastT = null;

  function render(animate) {
    document.body.classList.toggle('sin-datos', !state);
    $('#banner-storage').hidden = storageOk;
    if (!state) { $('#periodo').textContent = ''; lastT = null; return; }
    const mes = mesActual();
    const t = totales(mes);
    $$('[data-num]').forEach((n) => setNum(n, t[n.dataset.num], animate));
    if (animate && lastT) {
      pulse('kpi-cuenta', t.cuenta - lastT.cuenta);
      pulse('kpi-libre', t.queda - lastT.queda);
    }
    lastT = t;
    $('#periodo').textContent = mes.nombre + ' · ' + fechaCorta(mes.inicio) + ' – ' + fechaCorta(mes.fin);
    const pend = t.nPendPagos;
    const pe = t.nEntra - t.nEntraHechos;
    $('#badge-pagos').textContent = String(pend);
    $('#badge-pagos').hidden = pend === 0;
    $('#badge-entradas').textContent = String(pe);
    $('#badge-entradas').hidden = pe === 0;

    renderInicio(t, mes);
    renderPagos(t, mes);
    renderEntradas(t, mes);
    renderGastos(t, mes);
    renderMas(t, mes);
    renderDeudas();
    renderMetas();
    renderHistorial(t, mes);
    renderFijos();
    renderFechas();
    renderInstalar();
    renderDatos();
    refrescarDestinos();
  }

  // ---- Filas de pagos, entradas y fijos ----
  function selectorDestino(valor) {
    const s = el('select', 'input');
    llenarDestinos(s, valor);
    return s;
  }
  function llenarDestinos(select, valor) {
    const v = valor != null ? valor : select.value;
    select.replaceChildren();
    const op = (val, txt) => { const o = el('option', null, txt); o.value = val; select.append(o); };
    op('', 'Es un pago normal');
    state.deudas.forEach((d) => op('d:' + d.id, 'Abona a la deuda: ' + d.nombre));
    state.metas.forEach((m) => op('m:' + m.id, 'Va a la meta: ' + m.nombre));
    select.value = Array.from(select.options).some((o) => o.value === v) ? v : '';
  }
  function refrescarDestinos() {
    $$('select[name="destino"]').forEach((s) => llenarDestinos(s));
  }

  function textoHecho(it) {
    const verbo = it.hecho_txt || (it.tipo === 'entra' ? 'Te llegó' : 'Pagado');
    return verbo + (it.fecha_hecho ? ' el ' + fechaCorta(it.fecha_hecho) : '');
  }

  /** Una fila de la lista. modo: 'mes' (con botón Pagué / Me llegó) o 'fijo'. */
  /** Una fila de la lista. modo: 'mes' o 'fijo'. vista (solo pagos): 'bolsa' muestra lo que hay en el bolsillo; si no, lo que falta. */
  function fila(it, modo, vista) {
    const done = modo === 'mes' && !!it.hecho;
    const clave = (modo === 'fijo' ? 'fijo:' : 'item:' + (vista || '') + ':') + it.id;
    const li = el('li', 'item' + (done ? ' done' : ''));
    li.dataset.id = it.id;
    const enMes = modo === 'mes' && !done;
    const esSale = it.tipo === 'sale';
    const enBolsa = enMes && esSale ? enBolsilloDe(it) : 0;
    const salidas = modo === 'mes' ? (it.salidas || []) : [];
    const llegadas = modo === 'mes' ? (it.llegadas || []) : [];
    let mostrar = it.valor;
    if (enMes && esSale) mostrar = vista === 'bolsa' ? enBolsa : porSepararDe(it);
    if (enMes && !esSale) mostrar = it.valor - recibidoDe(it);
    const llevas = !enMes ? 0 : esSale ? pagadoDe(it) + enBolsa : recibidoDe(it);
    const enProgreso = enMes && vista !== 'bolsa' && llevas > 0;
    const deTotal = enProgreso ? '' : mostrar !== it.valor ? ' de ' + money(it.valor) : '';
    const valTxt = (enProgreso ? 'Faltan ' : '') + money(mostrar) + deTotal;

    const info = boton('info');
    info.setAttribute('aria-expanded', abierto === clave ? 'true' : 'false');
    info.setAttribute('aria-label', it.nombre + ', ' + valTxt + '. Toca para editar');
    info.append(el('span', 'name', it.nombre), el('span', 'val-inline', valTxt));
    let estadoTxt = '';
    if (done) estadoTxt = textoHecho(it);
    else if (enMes && esSale && vista === 'bolsa') estadoTxt = 'En el bolsillo';
    else if (enProgreso && esSale) estadoTxt = 'Llevas ' + money(llevas) + ' de ' + money(it.valor)
      + (enBolsa > 0 && enBolsa === llevas ? ' en el bolsillo ' + nombreBolsillo(it)
        : enBolsa > 0 ? ' (' + money(enBolsa) + ' en el bolsillo ' + nombreBolsillo(it) + ')' : ' pagados');
    else if (enProgreso) estadoTxt = 'Te llegaron ' + money(llevas) + ' de ' + money(it.valor);
    const partesTxt = [
      salidas.length ? 'Sacaste: ' + salidas.map((x) => (x.nota || fechaCorta(x.fecha)) + ' ' + money(x.valor)).join(' · ') : '',
      llegadas.length ? (enProgreso ? '' : 'Te llegó: ') + llegadas.map((x) => money(x.valor) + ' el ' + fechaCorta(x.fecha)).join(' + ') : '',
    ].filter(Boolean).join(' · ');
    const nota = [estadoTxt, partesTxt, textoDestino(it), it.nota].filter(Boolean).join(' · ');
    if (nota) info.append(el('span', 'note', nota));
    info.addEventListener('click', () => {
      abierto = abierto === clave ? null : clave;
      render(false);
      const inp = document.getElementById('editar-' + it.id);
      if (abierto && inp) inp.focus();
    });
    li.append(info, el('span', 'val', valTxt));

    if (modo === 'mes') {
      const acts = el('span', 'acts');
      const accion = (cls, texto, estado, etiqueta, conCheck) => {
        const b = boton(cls);
        if (conCheck) b.append(svgCheck());
        b.append(document.createTextNode(texto));
        b.setAttribute('aria-label', etiqueta + ' ' + it.nombre);
        b.addEventListener('click', () => {
          $$('button', acts).forEach((x) => { x.disabled = true; });
          if (reduceMotion) { marcarItem(it.id, estado); return; }
          li.classList.add('leaving');
          setTimeout(() => marcarItem(it.id, estado), 170);
        });
        return b;
      };
      /** Botón que abre un panel pequeño (cuánto). */
      const abre = (cls, texto, tipoPanel, etiqueta, conCheck) => {
        const b = boton(cls);
        if (conCheck) b.append(svgCheck());
        b.append(document.createTextNode(texto));
        b.setAttribute('aria-label', etiqueta + ' ' + it.nombre);
        b.addEventListener('click', () => {
          const k = tipoPanel + ':' + it.id;
          abierto = abierto === k ? null : k;
          render(false);
          const f = document.getElementById(tipoPanel + '-' + it.id);
          if (abierto && f) { f.focus(); f.select(); }
        });
        return b;
      };
      const simple = !(it.salidas || []).length && !it.bolsillo;
      if (done) {
        acts.append(accion('act ghost', 'Desmarcar', 'pendiente', 'Desmarcar', false));
      } else if (!esSale) {
        acts.append(abre('act', 'Me llegó', 'llega', 'Me llegó', true));
      } else if (vista === 'bolsa') {
        acts.append(accion('act ghost', 'Devolver', 'pendiente', 'Devolver al disponible', false), abre('act', 'Saqué plata', 'saca', 'Saqué plata del bolsillo', true));
      } else {
        acts.append(abre('act bolsa', 'Bolsillo', 'separa', 'Separar en bolsillo', false),
          simple ? accion('act', 'Pagué', 'hecho', 'Pagué', true) : abre('act', 'Pagué', 'paga', 'Pagué', true));
      }
      li.append(acts);
    }

    if (abierto === clave) li.append(panelItem(it, modo));
    if (abierto === 'saca:' + it.id && vista === 'bolsa') li.append(panelCuanto(it, 'saca'));
    if (abierto === 'separa:' + it.id && vista !== 'bolsa') li.append(panelCuanto(it, 'separa'));
    if (abierto === 'paga:' + it.id && vista !== 'bolsa') li.append(panelCuanto(it, 'paga'));
    if (abierto === 'llega:' + it.id) li.append(panelCuanto(it, 'llega'));
    return li;
  }

  /** Panel pequeño que pregunta cuánto: sacar del bolsillo, separar, pagar o recibir. */
  function panelCuanto(it, tipo) {
    const box = el('div', 'edit');
    const tope = tipo === 'saca' ? enBolsilloDe(it) : tipo === 'llega' ? it.valor - recibidoDe(it) : porSepararDe(it);
    const valor = entradaPlata(tope);
    valor.id = tipo + '-' + it.id;
    const textos = {
      saca: ['¿Cuánto sacaste?', 'En el bolsillo hay ' + money(tope) + '. Si sacaste todo, deja el valor como está.'],
      separa: ['¿Cuánto separaste?', 'Falta separar ' + money(tope) + '. Si separaste solo una parte, escribe cuánto.'],
      paga: ['¿Cuánto pagaste?', 'Falta pagar ' + money(tope) + ' (sin contar lo que está en el bolsillo).'],
      llega: ['¿Cuánto te llegó?', 'Falta que te llegue ' + money(tope) + '. Si te llegó solo una parte, escribe cuánto.'],
    }[tipo];
    let extra = null;
    if (tipo === 'saca' || tipo === 'paga') extra = campo('¿Para qué? (opcional)', entrada({ maxlength: '40', placeholder: 'Ej. 2.ª tanqueada' }));
    if (tipo === 'llega') {
      const sel = el('select', 'input');
      const op = (val, txt) => { const o = el('option', null, txt); o.value = val; sel.append(o); };
      op('', 'No, queda disponible para gastar');
      const nota = (it.nota || '').toLowerCase();
      let sugerido = '';
      mesActual().items.filter((x) => x.tipo === 'sale' && !x.hecho && porSepararDe(x) > 0).forEach((x) => {
        const nb = nombreBolsillo(x);
        op(x.id, (x.bolsillo ? 'Bolsillo ' + nb : 'Separar para: ' + x.nombre) + ' · falta ' + money(porSepararDe(x)));
        if (!sugerido && x.bolsillo && nota.includes(nb.toLowerCase())) sugerido = x.id;
      });
      sel.value = sugerido;
      extra = campo('¿Lo guardaste en un bolsillo?', sel);
    }
    if (tipo === 'separa') {
      const b = entrada({ maxlength: '30', list: 'nombres-bolsillos' });
      b.value = nombreBolsillo(it);
      extra = campo('¿En qué bolsillo?', b);
    }
    const two = el('div', extra && tipo !== 'llega' ? 'two' : 'stack');
    two.append(campo(textos[0], valor));
    if (extra) two.append(extra);
    const err = el('p', 'msg-err', 'Escribe un valor mayor que cero y hasta ' + money(tope) + '.');
    err.hidden = true;
    const ok = () => {
      const v = parseMoney(valor.value);
      if (!(v > 0) || v > tope) { err.hidden = false; return; }
      const inp = extra ? extra.querySelector('input, select') : null;
      const txt = inp ? inp.value.trim().slice(0, 40) : '';
      if (tipo === 'saca') pagarParte(it.id, v, txt, true);
      if (tipo === 'paga') pagarParte(it.id, v, txt, false);
      if (tipo === 'separa') separarParte(it.id, v, txt);
      if (tipo === 'llega') recibirParte(it.id, v, txt);
    };
    alEnter(valor, ok);
    if (extra && extra.querySelector('input')) alEnter(extra.querySelector('input'), ok);
    const b = el('div', 'row-btns');
    b.append(boton('btn sm', 'Listo', ok), boton('btn sec sm', 'Cancelar', () => { abierto = null; render(false); }));
    box.append(el('p', 'help', textos[1]), two, err, b);
    return box;
  }

  function panelItem(it, modo) {
    const box = el('div', 'edit');
    const nombre = entrada({ maxlength: '40' });
    nombre.value = it.nombre;
    const valor = entradaPlata(it.valor);
    valor.id = 'editar-' + it.id;
    const dos = el('div', 'two');
    dos.append(campo('Nombre', nombre), campo('Valor', valor));
    box.append(dos);
    let bolsa = null;
    if (modo === 'mes' && it.bolsillo && !it.hecho) {
      bolsa = entrada({ maxlength: '30', list: 'nombres-bolsillos' });
      bolsa.value = nombreBolsillo(it);
      box.append(campo('¿En qué bolsillo está?', bolsa));
    }
    let destino = null;
    if (it.tipo === 'sale' && (state.deudas.length || state.metas.length)) {
      destino = selectorDestino(destinoDe(it));
      box.append(campo('¿A dónde va?', destino));
    }
    if (modo === 'mes' && it.tipo === 'sale' && !it.hecho) {
      const enBolsa = !!it.bolsillo;
      const parte = entradaPlata(null, 'Ej. 36.000');
      const para = entrada({ maxlength: '40', placeholder: enBolsa ? 'Ej. 2.ª tanqueada' : 'Ej. primera cuota' });
      const errP = el('p', 'msg-err', 'Escribe un valor mayor que cero y hasta ' + money(restoDe(it)) + '.');
      errP.hidden = true;
      const okP = () => {
        const v = parseMoney(parte.value);
        if (!(v > 0) || v > restoDe(it)) { errP.hidden = false; return; }
        pagarParte(it.id, v, para.value.trim().slice(0, 40));
      };
      alEnter(parte, () => para.focus());
      alEnter(para, okP);
      const two = el('div', 'two');
      two.append(campo(enBolsa ? '¿Cuánto sacaste del bolsillo?' : '¿Cuánto pagaste?', parte), campo('¿Para qué?', para));
      const sub = el('div', 'panel');
      sub.append(el('h3', null, enBolsa ? 'Sacar una parte del bolsillo' : 'Pagar solo una parte'),
        el('p', 'help', 'Quedan ' + money(restoDe(it)) + '. Lo que saques queda anotado aquí mismo; cuando llegue a cero, pasa a «Ya pagaste».'),
        two, errP, boton('btn sm', enBolsa ? 'Saqué esta parte' : 'Pagué esta parte', okP));
      if ((it.salidas || []).length) {
        const ul = el('ul', 'movs');
        ul.append(...it.salidas.map((x) => filaMov({ fecha: x.fecha, texto: x.nota || (enBolsa ? 'Salió del bolsillo' : 'Pago'), valor: x.valor, signo: '−', tono: '', quitar: () => quitarSalida(it.id, x.id) })));
        sub.append(ul);
      }
      box.append(sub);
    }
    const err = el('p', 'msg-err', 'Escribe un nombre y un valor mayor que cero.');
    err.hidden = true;
    box.append(err);
    const guardar = () => {
      const v = parseMoney(valor.value);
      const n = nombre.value.trim().slice(0, 40);
      if (!n || !(v > 0)) { err.hidden = false; return; }
      const cambios = { nombre: n, valor: v, destino: destino ? destino.value : '', bolsilloNombre: bolsa ? bolsa.value.trim().slice(0, 30) : '' };
      if (modo === 'fijo') guardarFijo(it.id, cambios); else guardarItem(it.id, cambios);
    };
    alEnter(valor, guardar);
    alEnter(nombre, guardar);
    const btns = el('div', 'row-btns');
    btns.append(
      boton('btn sm', 'Guardar', guardar),
      boton('btn sec sm', 'Cancelar', () => { abierto = null; render(false); }),
      boton('btn sec sm danger', 'Quitar', () => (modo === 'fijo' ? quitarFijo(it.id) : quitarItem(it.id))),
    );
    box.append(btns);
    return box;
  }

  const porOrden = (a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0);
  const porFechaHecho = (a, b) => String(b.fecha_hecho || '').localeCompare(String(a.fecha_hecho || '')) || porOrden(a, b);
  const llenar = (ul, items, modo) => ul.replaceChildren(...items.map((i) => fila(i, modo || 'mes')));

  // ---- Inicio ----
  function renderInicio(t, mes) {
    const dias = diasSinRespaldo();
    const avisoR = $('#aviso-respaldo');
    if (avisoR) {
      avisoR.hidden = dias !== null && dias < 7;
      $('#aviso-respaldo-txt').textContent = dias === null
        ? 'Aún no has descargado un respaldo.'
        : 'Hace ' + dias + ' días que no descargas un respaldo.';
    }
    $('#libre-pasado').hidden = t.queda >= 0;
    setMeter($('#libre-meter'), t.libre > 0 ? Math.max(0, t.queda) / t.libre : 0, t.queda < 0);
    $('#dias-txt').replaceChildren(
      document.createTextNode('Quedan '), el('b', null, String(t.dias)),
      document.createTextNode((t.dias === 1 ? ' día' : ' días') + ' para que termine el mes (' + fechaCorta(mes.fin) + '). Tu libre ya tiene descontadas todas tus cuentas: solo baja cuando anotas un gasto.'),
    );
    $('#go-pagos').textContent = 'Ver pagos (' + t.nPendPagos + ')';
    $('#kpi-bolsillos').textContent = t.bolsillos ? '+ ' + money(t.bolsillos) + ' en bolsillos' : '';
    $('#kpi-bolsillos').hidden = !t.bolsillos;
    $('#recibo-bolsillos').hidden = !t.bolsillos;
    const porBolsa = {};
    mes.items.filter((i) => enBolsilloDe(i) > 0 && !i.pasado).forEach((i) => { porBolsa[nombreBolsillo(i)] = (porBolsa[nombreBolsillo(i)] || 0) + enBolsilloDe(i); });
    $('#recibo-bolsillos').replaceChildren(document.createTextNode('Además tienes '), el('b', null, money(t.bolsillos)),
      document.createTextNode(' en bolsillos: ' + Object.keys(porBolsa).sort().map((n) => n + ' ' + money(porBolsa[n])).join(' · ') + '.'),
      document.createTextNode(' Total en la cuenta: ' + money(t.totalCuenta) + '. Esa plata ya está apartada para sus pagos, por eso no suma a tu libre.'));
    $('#go-entradas').textContent = 'Ver entradas (' + (t.nEntra - t.nEntraHechos) + ')';

    // Aviso de fin de mes
    const hoy = hoyISO();
    const aviso = $('#aviso-mes');
    if (hoy > mes.fin) {
      aviso.hidden = false;
      $('#aviso-mes-txt').textContent = 'Tu mes «' + mes.nombre + '» terminó el ' + fechaCorta(mes.fin) + '. Empieza el siguiente y tus pagos fijos se cargan solos.';
    } else if (diasEntre(hoy, mes.fin) <= 2) {
      aviso.hidden = false;
      $('#aviso-mes-txt').textContent = 'Tu mes termina el ' + fechaCorta(mes.fin) + '. Cuando te llegue el próximo pago, empieza el mes nuevo.';
    } else {
      aviso.hidden = true;
    }

    // Deudas
    const activas = state.deudas.map((d) => ({ d, i: infoDeuda(d) })).filter((x) => x.i.saldo > 0);
    const totalDeuda = suma(activas, (x) => x.i.saldo);
    $('#inicio-deudas-total').replaceChildren(...(activas.length ? [document.createTextNode('Debes '), el('b', 'num', money(totalDeuda))] : []));
    const ld = $('#inicio-deudas-lista');
    if (!state.deudas.length) {
      ld.replaceChildren(el('p', 'help', 'No tienes deudas registradas. Si debes algo (tarjeta, Addi, la moto), agrégalo para ver cómo baja.'));
    } else if (!activas.length) {
      ld.replaceChildren(el('p', 'ok-line', '✓ No debes nada. Bien ahí.'));
    } else {
      ld.replaceChildren(...activas.map(({ d, i }) => {
        const r = el('div', 'res-row');
        const top = el('div', 'res-top');
        top.append(el('span', null, d.nombre), el('b', null, money(i.saldo)));
        r.append(top, medidor(i.total > 0 ? i.pagado / i.total : 0, 'm-tarjeta'));
        return r;
      }));
    }
    $('#inicio-deudas button').textContent = state.deudas.length ? 'Ver tus deudas' : 'Agregar una deuda';

    // Metas
    const lm = $('#inicio-metas-lista');
    if (!state.metas.length) {
      lm.replaceChildren(el('p', 'help', 'Todavía no tienes metas de ahorro. Crea una (por ejemplo, tu fondo de emergencia) y mira cómo avanza.'));
    } else {
      lm.replaceChildren(...state.metas.map((m) => {
        const i = infoMeta(m);
        const r = el('div', 'res-row');
        const top = el('div', 'res-top');
        top.append(el('span', null, m.nombre), el('b', null, money(i.ahorrado) + ' de ' + money(m.meta)));
        r.append(top, barraRepartida([[i.ahorrado, 'var(--c-ahorro)', 'Ahorrado'], [i.porRecibir, 'var(--c-mama)', 'Por recibir'], [i.falta, 'var(--c-falta)', 'Falta']],
          'Ahorrado ' + money(i.ahorrado) + ', por recibir ' + money(i.porRecibir) + ', falta ' + money(i.falta)));
        return r;
      }));
    }
    $('#inicio-metas button').textContent = state.metas.length ? 'Ver tus metas' : 'Crear una meta';

    // Lo que viene
    const proximas = state.fechas.filter((f) => f.fecha >= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, 5);
    const ol = $('#inicio-fechas');
    ol.replaceChildren(...(proximas.length ? proximas.map((f) => filaFecha(f, false)) : [el('li', 'help', 'No tienes fechas próximas.')]));
  }

  function filaFecha(f, conQuitar) {
    const li = el('li', 'date' + (conQuitar ? ' con-x' : ''));
    li.append(el('span', 'date-when', f.cuando || fechaCorta(f.fecha)), el('span', null, f.que || ''));
    li.append(el('span', 'date-val', Number(f.valor) > 0 ? money(f.valor) : ''));
    if (conQuitar) {
      const x = boton('x', '×', () => quitarFecha(f.id));
      x.setAttribute('aria-label', 'Quitar la fecha: ' + (f.que || ''));
      li.append(x);
    }
    return li;
  }

  // ---- Pagos ----
  function renderPagos(t, mes) {
    setMeter($('#pagos-meter'), t.saleTotal > 0 ? t.pagado / t.saleTotal : 1);
    $('#pagos-progreso').replaceChildren(
      document.createTextNode('Llevas '), el('b', null, String(t.nSaleHechos)),
      document.createTextNode(' de '), el('b', null, String(t.nSale)),
      document.createTextNode(' pagos (' + money(t.pagado) + ' de ' + money(t.saleTotal) + ')' + (t.bolsillos ? ' y tienes ' + money(t.bolsillos) + ' separados en bolsillos.' : '.')),
    );
    $('#pagos-todo').hidden = !(t.nSale > 0 && t.porPagar === 0 && t.bolsillos === 0);
    const sale = mes.items.filter((i) => i.tipo === 'sale' && !i.pasado);
    const grupo = (i) => (deudaPorId(i.deudaId) ? 'deudas' : metaPorId(i.metaId) ? 'ahorro' : 'cuentas');
    ['cuentas', 'deudas', 'ahorro'].forEach((g) => {
      const todos = sale.filter((i) => grupo(i) === g);
      const pend = todos.filter((i) => porSepararDe(i) > 0).sort(porOrden);
      if (g !== 'cuentas') $('#g-' + g).hidden = todos.length === 0;
      llenar($('#l-' + g), pend);
      $('#g-' + g + '-sub').textContent = pend.length ? 'Faltan ' + money(suma(pend, porSepararDe)) : '';
      $('#g-' + g + '-vacio').hidden = pend.length > 0 || todos.length === 0;
    });
    const bolsas = sale.filter((i) => enBolsilloDe(i) > 0).sort(porOrden);
    $('#g-bolsillo').hidden = bolsas.length === 0;
    const grupos = {};
    bolsas.forEach((i) => { (grupos[nombreBolsillo(i)] = grupos[nombreBolsillo(i)] || []).push(i); });
    $('#l-bolsillo').replaceChildren(...Object.keys(grupos).sort().map((nb) => {
      const w = el('div', 'bolsa-grupo');
      const head = el('div', 'res-top');
      head.append(el('h3', null, 'Bolsillo ' + nb), el('b', null, money(suma(grupos[nb], enBolsilloDe))));
      const ul = el('ul', 'list');
      ul.append(...grupos[nb].map((i) => fila(i, 'mes', 'bolsa')));
      w.append(head, ul);
      return w;
    }));
    $('#nombres-bolsillos').replaceChildren(...[...new Set(todosLosItems().map(({ it }) => it.bolsilloNombre).filter(Boolean))].map((n) => { const o = el('option'); o.value = n; return o; }));
    $('#g-bolsillo-sub').textContent = 'Separado ' + money(t.bolsillos);
    if (!sale.length) $('#l-cuentas').replaceChildren(el('li', 'help', 'Todavía no tienes pagos este mes. Agrégalos con «+ Agregar un pago».'));
    const hechos = sale.filter((i) => i.hecho).sort(porFechaHecho);
    llenar($('#l-pagos-hechos'), hechos);
    $('#pagos-hechos').hidden = hechos.length === 0;
    $('#pagos-hechos-sum').textContent = 'Ya pagaste (' + hechos.length + ') · ' + money(t.pagado);
  }

  // ---- Entradas ----
  function renderEntradas(t, mes) {
    setMeter($('#entradas-meter'), t.entraTotal > 0 ? t.recibido / t.entraTotal : 1);
    $('#entradas-progreso').replaceChildren(
      document.createTextNode('Ya te llegaron '), el('b', null, money(t.recibido)),
      document.createTextNode(' de ' + money(t.entraTotal) + '.'),
    );
    const entra = mes.items.filter((i) => i.tipo === 'entra' && !i.pasado);
    const pend = entra.filter((i) => !i.hecho).sort(porOrden);
    llenar($('#l-entradas'), pend);
    $('#entradas-sub').textContent = pend.length ? pend.length + (pend.length === 1 ? ' pendiente' : ' pendientes') : '';
    $('#entradas-vacio').hidden = pend.length > 0 || entra.length === 0;
    if (!entra.length) $('#l-entradas').replaceChildren(el('li', 'help', 'Agrega lo que te va a entrar este mes: tu salario, lo que te deben, turnos…'));
    const hechas = entra.filter((i) => i.hecho).sort(porFechaHecho);
    llenar($('#l-entradas-hechas'), hechas);
    $('#entradas-hechas').hidden = hechas.length === 0;
    $('#entradas-hechas-sum').textContent = 'Ya te llegó (' + hechas.length + ') · ' + money(t.recibido);
  }

  // ---- Gastos ----
  function barrasCategorias(cont, tot) {
    const cats = Object.keys(tot).map((c) => ({ c, v: tot[c] })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
    const max = Math.max(1, ...cats.map((x) => x.v));
    cont.replaceChildren(...cats.map((x) => {
      const row = el('div', 'cat');
      const track = el('span', 'cat-track');
      const fill = el('span', 'cat-fill');
      fill.style.width = (x.v / max * 100).toFixed(1) + '%';
      track.append(fill);
      row.append(el('span', 'cat-lab', x.c), track, el('span', 'num', money(x.v)));
      return row;
    }));
  }

  function renderGastos(t, mes) {
    setMeter($('#gastos-meter'), t.libre > 0 ? t.gastado / t.libre : 0, t.gastado > t.libre);
    $('#gastos-semana').replaceChildren(
      document.createTextNode('Para que te alcance hasta el ' + fechaCorta(mes.fin) + ': unos '),
      el('b', null, money(t.semana)), document.createTextNode(' por semana.'),
    );
    const gs = mes.gastos.slice().sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || (Number(b.creado) || 0) - (Number(a.creado) || 0));
    $('#gastos-vacio').hidden = gs.length > 0;
    const ultimo = mes.gastos.slice().sort((a, b) => (Number(b.creado) || 0) - (Number(a.creado) || 0))[0];
    $('#gastos-ultimo').hidden = !ultimo;
    if (ultimo) {
      $('#gastos-ultimo').replaceChildren(document.createTextNode('Último gasto: '), el('b', null, ultimo.categoria + ' ' + money(ultimo.valor)),
        document.createTextNode((ultimo.nota ? ' (' + ultimo.nota + ')' : '') + ' · ' + fechaCorta(ultimo.fecha) + '. En total llevas ' + money(t.gastado) + '.'));
    }
    $('#gastos-lista-card').hidden = gs.length === 0;
    barrasCategorias($('#cats'), porCategoria(gs));
    $('#l-gastos').replaceChildren(...gs.map((g) => {
      const li = el('li', 'g-item');
      const main = el('span', 'g-main');
      main.append(el('span', 'g-cat', g.categoria), el('span', 'g-meta', fechaCorta(g.fecha) + (g.nota ? ' · ' + g.nota : '')));
      const del = boton('act ghost', 'Borrar', () => borrarGasto(g.id));
      del.setAttribute('aria-label', 'Borrar el gasto de ' + g.categoria + ' por ' + money(g.valor));
      li.append(main, el('span', 'val', money(g.valor)), del);
      return li;
    }));
  }

  // ---- Más (menú) ----
  function renderMas(t, mes) {
    const activas = state.deudas.map(infoDeuda).filter((i) => i.saldo > 0);
    $('#menu-deudas').textContent = state.deudas.length ? (activas.length ? 'Debes ' + money(suma(activas, (i) => i.saldo)) : 'No debes nada') : 'Agrega lo que debes y mira cómo baja';
    $('#menu-metas').textContent = state.metas.length ? state.metas.map((m) => m.nombre + ': ' + money(infoMeta(m).ahorrado)).join(' · ') : 'Fondo de emergencia, viajes, lo que quieras';
    $('#menu-mesnuevo').textContent = mes.nombre + ' termina el ' + fechaCorta(mes.fin);
    const cerrados = state.meses.filter((m) => m.cerrado).length;
    $('#menu-historial').textContent = cerrados ? cerrados + (cerrados === 1 ? ' mes guardado' : ' meses guardados') : 'Aquí quedan tus meses anteriores';
    $('#menu-fijos').textContent = state.fijos.length ? state.fijos.length + ' entre pagos y entradas' : 'Lo que se repite cada mes';
    const futuras = state.fechas.filter((f) => f.fecha >= hoyISO()).length;
    $('#menu-fechas').textContent = futuras ? futuras + (futuras === 1 ? ' fecha próxima' : ' fechas próximas') : 'Corte de la tarjeta, pagos, cobros';
    $('#menu-instalar').textContent = instalada() ? 'Ya está instalada en este dispositivo' : 'Tenla como app en tu celular o PC';
    $('#menu-datos').textContent = 'Descargar o cargar un respaldo';
  }

  // ---- Deudas ----
  function renderDeudas() {
    const lista = state.deudas.map((d) => ({ d, i: infoDeuda(d) }));
    const activas = lista.filter((x) => x.i.saldo > 0);
    const pagadas = lista.filter((x) => x.i.saldo <= 0);
    $('#deudas-total').textContent = money(suma(activas, (x) => x.i.saldo));
    $('#deudas-lista').replaceChildren(...activas.map(({ d, i }) => tarjetaDeuda(d, i)));
    $('#deudas-vacio').hidden = state.deudas.length > 0;
    $('#deudas-pagadas').hidden = pagadas.length === 0;
    $('#deudas-pagadas-sum').textContent = 'Ya pagadas (' + pagadas.length + ')';
    $('#deudas-pagadas-lista').replaceChildren(...pagadas.map(({ d, i }) => tarjetaDeuda(d, i)));
  }

  function detalles(clave, titulo, contenido) {
    const det = el('details', 'movs-det');
    det.open = detallesAbiertos.has(clave);
    const sum = el('summary', 'link-btn', titulo);
    det.append(sum, contenido);
    det.addEventListener('toggle', () => { if (det.open) detallesAbiertos.add(clave); else detallesAbiertos.delete(clave); });
    return det;
  }

  /** Una línea de movimientos. m = { fecha, texto, valor, signo: '+' | '−' | '', tono: 'bueno' | 'malo' | '', quitar } */
  function filaMov(m) {
    const li = el('li', 'mov');
    const t = el('span');
    t.append(el('span', null, m.texto), el('span', 'when', fechaConAnio(m.fecha)));
    const tono = m.tono === 'bueno' ? ' menos' : m.tono === 'malo' ? ' mas' : '';
    li.append(t, el('span', 'amt' + tono, (m.signo || '') + money(Math.abs(m.valor))));
    const x = boton('x', '×', m.quitar || null);
    if (m.quitar) x.setAttribute('aria-label', 'Quitar este movimiento');
    else x.hidden = true;
    li.append(x);
    return li;
  }
  /** Más reciente primero; si son del mismo día, lo último que hiciste va arriba. */
  function ordenarMovs(movs) {
    movs.forEach((m, i) => { m._i = i; });
    movs.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || b._i - a._i);
  }

  function tarjetaDeuda(d, i) {
    const card = el('section', 'card');
    const head = el('div', 'card-head');
    head.append(el('h3', null, d.nombre));
    if (i.saldo <= 0) head.append(el('span', 'tag', i.saldo < 0 ? 'Saldo a favor ' + money(-i.saldo) : '✓ Pagada'));
    else if (i.proximo) head.append(el('span', 'sub', 'Próximo pago: ' + fechaCorta(i.proximo)));
    card.append(head);
    card.append(el('p', 'mid num', money(Math.max(0, i.saldo))));
    const m = el('div', 'meter m-tarjeta');
    m.append(el('span'));
    setMeter(m, i.total > 0 ? i.pagado / i.total : 0);
    card.append(m);
    const mini = el('dl', 'mini');
    const dato = (k, v) => { const w = el('div'); w.append(el('dt', null, k), el('dd', null, v)); return w; };
    mini.append(
      dato('Pagado', money(i.pagado)),
      dato('Cuota', d.cuota > 0 ? money(d.cuota) : '—'),
      dato('Te faltan', i.cuotasFaltan != null ? i.cuotasFaltan + (i.cuotasFaltan === 1 ? ' cuota' : ' cuotas') : '—'),
    );
    card.append(mini);
    if (i.interes) card.append(el('p', 'help', '≈ ' + money(i.interes) + ' de intereses al mes si no la pagas completa (' + String(d.tasa).replace('.', ',') + '% mensual).'));
    if (d.nota) card.append(el('p', 'help', d.nota));

    const btns = el('div', 'row-btns');
    const abrir = (k) => () => { abierto = abierto === k ? null : k; render(false); const f = document.getElementById('foco-' + d.id); if (abierto && f) f.focus(); };
    btns.append(
      boton('btn sec sm', 'Registrar pago', abrir('dpago:' + d.id)),
      boton('btn sec sm', 'Agregar compra', abrir('dcargo:' + d.id)),
      boton('btn sec sm', 'Editar', abrir('deditar:' + d.id)),
    );
    card.append(btns);

    if (abierto === 'dpago:' + d.id || abierto === 'dcargo:' + d.id) {
      const esPago = abierto === 'dpago:' + d.id;
      const p = el('div', 'panel');
      const valor = entradaPlata(null, esPago ? 'Ej. 97.000' : 'Ej. 63.972');
      valor.id = 'foco-' + d.id;
      const nota = entrada({ maxlength: '60', placeholder: esPago ? 'Ej. cuota de diciembre' : 'Ej. Claude, gimnasio' });
      const dos = el('div', 'two');
      dos.append(campo(esPago ? '¿Cuánto pagaste?' : '¿De cuánto fue la compra?', valor), campo('Nota (opcional)', nota));
      const err = el('p', 'msg-err', 'Escribe un valor mayor que cero.');
      err.hidden = true;
      const ok = () => { const v = parseMoney(valor.value); if (!(v > 0)) { err.hidden = false; return; } movimientoDeuda(d.id, esPago ? 'pago' : 'cargo', v, nota.value.trim().slice(0, 60)); };
      alEnter(valor, ok);
      alEnter(nota, ok);
      const b = el('div', 'row-btns');
      b.append(boton('btn sm', esPago ? 'Registrar pago' : 'Agregar compra', ok), boton('btn sec sm', 'Cancelar', () => { abierto = null; render(false); }));
      p.append(el('p', 'help', esPago
        ? 'Úsalo para pagos que no marcaste en Pagos. Si el pago está en tu lista del mes, mejor márcalo allá: la deuda baja sola.'
        : 'Una compra nueva, un cobro o intereses que hicieron crecer la deuda.'), dos, err, b);
      card.append(p);
    }

    if (abierto === 'deditar:' + d.id) {
      const p = el('div', 'panel');
      const nombre = entrada({ maxlength: '40' });
      nombre.value = d.nombre;
      nombre.id = 'foco-' + d.id;
      const saldo = entradaPlata(Math.max(0, i.saldo));
      const cuota = entradaPlata(d.cuota || null, 'Opcional');
      const dia = entrada({ inputmode: 'numeric', maxlength: '2', placeholder: 'Opcional' });
      dia.value = d.diaPago || '';
      const tasa = entrada({ inputmode: 'decimal', placeholder: 'Opcional' });
      tasa.value = d.tasa ? String(d.tasa).replace('.', ',') : '';
      const nota = entrada({ maxlength: '160' });
      nota.value = d.nota || '';
      const f1 = el('div', 'two');
      f1.append(campo('Nombre', nombre), campo('¿Cuánto debes hoy?', saldo));
      const f2 = el('div', 'two');
      f2.append(campo('Cuota al mes', cuota), campo('Día de pago', dia));
      const err = el('p', 'msg-err', 'Revisa el nombre y el saldo.');
      err.hidden = true;
      const ok = () => {
        const n = nombre.value.trim().slice(0, 40);
        const diaN = parseInt(dia.value, 10);
        if (!n) { err.hidden = false; return; }
        editarDeuda(d.id, {
          nombre: n, saldo: parseMoney(saldo.value), cuota: parseMoney(cuota.value),
          dia: diaN >= 1 && diaN <= 31 ? diaN : null, tasa: Math.min(100, Math.max(0, parseDecimal(tasa.value))), nota: nota.value.trim().slice(0, 160),
        });
      };
      const b = el('div', 'row-btns');
      b.append(boton('btn sm', 'Guardar', ok), boton('btn sec sm', 'Cancelar', () => { abierto = null; render(false); }));
      const borrar = boton('btn sec sm danger', 'Eliminar deuda', () => eliminarDeuda(d.id));
      p.append(f1, f2, campo('Interés mensual % (opcional)', tasa), campo('Nota', nota), err, b, borrar);
      card.append(p);
    }

    // Movimientos: lo que subió la deuda va en rojo con «+», lo que la bajó en verde con «−».
    const movs = [{ fecha: d.fechaInicial || '', texto: 'Saldo cuando la agregaste', valor: d.saldoInicial, signo: '', tono: '' }];
    d.movs.forEach((m) => {
      const sube = m.tipo === 'cargo' || (m.tipo === 'ajuste' && m.valor > 0);
      movs.push({
        fecha: m.fecha,
        texto: (m.tipo === 'pago' ? 'Pago' : m.tipo === 'cargo' ? 'Compra o cobro' : 'Ajuste') + (m.nota ? ': ' + m.nota : ''),
        valor: m.valor, signo: sube ? '+' : '−', tono: sube ? 'malo' : 'bueno',
        quitar: () => quitarMovDeuda(d.id, m.id),
      });
    });
    i.vinculados.forEach(({ it, mes }) => movs.push({ fecha: it.fecha_hecho || mes.inicio, texto: it.nombre + ' (desde Pagos, ' + mes.nombre + ')', valor: it.valor, signo: '−', tono: 'bueno' }));
    ordenarMovs(movs);
    const ul = el('ul', 'movs');
    ul.append(...movs.map(filaMov));
    card.append(detalles('dmov:' + d.id, 'Movimientos (' + movs.length + ')', ul));
    return card;
  }

  // ---- Metas ----
  function renderMetas() {
    $('#metas-lista').replaceChildren(...state.metas.map(tarjetaMeta));
    $('#metas-vacio').hidden = state.metas.length > 0;
  }

  function tarjetaMeta(m) {
    const i = infoMeta(m);
    const card = el('section', 'card');
    const head = el('div', 'card-head');
    head.append(el('h3', null, m.nombre));
    if (i.falta <= 0 && i.porRecibir <= 0) head.append(el('span', 'tag', '✓ Meta cumplida'));
    else head.append(el('span', 'sub', 'Meta: ' + money(m.meta)));
    card.append(head);
    card.append(el('p', 'mid num', money(i.ahorrado)));
    card.append(barraRepartida(
      [[i.ahorrado, 'var(--c-ahorro)', 'Ahorrado'], [i.porRecibir, 'var(--c-mama)', 'Por recibir'], [i.falta, 'var(--c-falta)', 'Falta']],
      'Ahorrado ' + money(i.ahorrado) + ', por recibir ' + money(i.porRecibir) + ', falta ' + money(i.falta),
    ));
    const mini = el('dl', 'mini');
    const dato = (k, dot, v) => { const w = el('div'); const dt = el('dt'); dt.append(el('i', 'dot ' + dot), document.createTextNode(k)); w.append(dt, el('dd', null, v)); return w; };
    mini.append(dato('Ahorrado', 'dot-ahorro', money(i.ahorrado)), dato('Por recibir', 'dot-mama', money(i.porRecibir)), dato('Falta', 'dot-falta', money(i.falta)));
    card.append(mini);
    if (i.porRecibir > 0 && m.porRecibirNota) card.append(el('p', 'help', 'Por recibir: ' + m.porRecibirNota + '.'));
    if (m.nota) card.append(el('p', 'help', m.nota));

    const btns = el('div', 'row-btns');
    const abrir = (k) => () => { abierto = abierto === k ? null : k; render(false); const f = document.getElementById('foco-' + m.id); if (abierto && f) f.focus(); };
    btns.append(boton('btn sec sm', 'Sumar ahorro', abrir('mabono:' + m.id)), boton('btn sec sm', 'Editar', abrir('meditar:' + m.id)));
    if (i.porRecibir > 0) btns.append(boton('btn sec sm', 'Ya me llegó lo pendiente', () => recibirPendienteMeta(m.id)));
    card.append(btns);

    if (abierto === 'mabono:' + m.id) {
      const p = el('div', 'panel');
      const valor = entradaPlata(null, 'Ej. 1.000.000');
      valor.id = 'foco-' + m.id;
      const nota = entrada({ maxlength: '60', placeholder: 'Ej. del salario de diciembre' });
      const dos = el('div', 'two');
      dos.append(campo('¿Cuánto ahorraste?', valor), campo('Nota (opcional)', nota));
      const err = el('p', 'msg-err', 'Escribe un valor mayor que cero.');
      err.hidden = true;
      const ok = () => { const v = parseMoney(valor.value); if (!(v > 0)) { err.hidden = false; return; } abonoMeta(m.id, v, nota.value.trim().slice(0, 60)); };
      alEnter(valor, ok);
      alEnter(nota, ok);
      const b = el('div', 'row-btns');
      b.append(boton('btn sm', 'Sumar', ok), boton('btn sec sm', 'Cancelar', () => { abierto = null; render(false); }));
      p.append(dos, err, b);
      card.append(p);
    }

    if (abierto === 'meditar:' + m.id) {
      const p = el('div', 'panel');
      const nombre = entrada({ maxlength: '40' });
      nombre.value = m.nombre;
      nombre.id = 'foco-' + m.id;
      const meta = entradaPlata(m.meta);
      const ahorrado = entradaPlata(i.ahorrado);
      const porRecibir = entradaPlata(m.porRecibir || null, 'Opcional');
      const porNota = entrada({ maxlength: '80', placeholder: 'Ej. Te lo debe tu mamá' });
      porNota.value = m.porRecibirNota || '';
      const nota = entrada({ maxlength: '160' });
      nota.value = m.nota || '';
      const f1 = el('div', 'two');
      f1.append(campo('Nombre', nombre), campo('Meta', meta));
      const f2 = el('div', 'two');
      f2.append(campo('¿Cuánto llevas?', ahorrado), campo('Te van a dar', porRecibir));
      const err = el('p', 'msg-err', 'Escribe el nombre y una meta mayor que cero.');
      err.hidden = true;
      const ok = () => {
        const n = nombre.value.trim().slice(0, 40);
        const mt = parseMoney(meta.value);
        if (!n || !(mt > 0)) { err.hidden = false; return; }
        editarMeta(m.id, { nombre: n, meta: mt, ahorrado: parseMoney(ahorrado.value), porRecibir: parseMoney(porRecibir.value), porRecibirNota: porNota.value.trim().slice(0, 80), nota: nota.value.trim().slice(0, 160) });
      };
      const b = el('div', 'row-btns');
      b.append(boton('btn sm', 'Guardar', ok), boton('btn sec sm', 'Cancelar', () => { abierto = null; render(false); }));
      p.append(f1, f2, campo('¿Quién o qué te lo va a dar?', porNota), campo('Nota', nota), err, b, boton('btn sec sm danger', 'Eliminar meta', () => eliminarMeta(m.id)));
      card.append(p);
    }

    // Movimientos: lo que sumó a la meta va en verde con «+», un retiro en rojo con «−».
    const movs = [{ fecha: '', texto: 'Lo que tenías cuando la creaste', valor: m.ahorradoInicial, signo: '', tono: '' }];
    m.movs.forEach((x) => movs.push({
      fecha: x.fecha, texto: x.nota || (x.valor >= 0 ? 'Ahorro' : 'Retiro'), valor: x.valor,
      signo: x.valor >= 0 ? '+' : '−', tono: x.valor >= 0 ? 'bueno' : 'malo',
      quitar: () => quitarMovMeta(m.id, x.id),
    }));
    i.vinculados.forEach(({ it, mes }) => movs.push({ fecha: it.fecha_hecho || mes.inicio, texto: it.nombre + ' (desde Pagos, ' + mes.nombre + ')', valor: it.valor, signo: '+', tono: 'bueno' }));
    ordenarMovs(movs);
    const ul = el('ul', 'movs');
    ul.append(...movs.map(filaMov));
    card.append(detalles('mmov:' + m.id, 'Movimientos (' + movs.length + ')', ul));
    return card;
  }

  // ---- Historial ----
  function renderHistorial(t, mes) {
    const cerrados = state.meses.filter((m) => m.cerrado && m.cierre).sort((a, b) => b.inicio.localeCompare(a.inicio));
    $('#historial-vacio').hidden = cerrados.length > 0;
    const todos = cerrados.slice().reverse().map((m) => ({ nombre: m.nombre, v: m.cierre.gastado }));
    todos.push({ nombre: mes.nombre + ' (va)', v: t.gastado });
    $('#historial-comparar').hidden = cerrados.length === 0;
    const cont = $('#historial-barras');
    const max = Math.max(1, ...todos.map((x) => x.v));
    cont.replaceChildren(...todos.map((x) => {
      const row = el('div', 'cat');
      const track = el('span', 'cat-track');
      const fill = el('span', 'cat-fill');
      fill.style.width = (x.v / max * 100).toFixed(1) + '%';
      track.append(fill);
      row.append(el('span', 'cat-lab', x.nombre.replace(/^Pago de /, '')), track, el('span', 'num', money(x.v)));
      return row;
    }));

    $('#historial-lista').replaceChildren(...cerrados.map((m) => {
      const c = m.cierre;
      const card = el('section', 'card');
      const head = el('div', 'card-head');
      head.append(el('h3', null, m.nombre), el('span', 'sub', fechaCorta(m.inicio) + ' – ' + fechaCorta(m.fin)));
      card.append(head);
      const mini = el('dl', 'mini');
      const dato = (k, v) => { const w = el('div'); w.append(el('dt', null, k), el('dd', null, money(v))); return w; };
      mini.append(dato('Te entró', c.recibido), dato('Pagaste', c.pagado), dato('Gastaste', c.gastado));
      card.append(mini);
      const p = el('p', 'help');
      p.append(document.createTextNode('Te quedó en la cuenta: '), el('b', null, money(c.cuentaReal != null ? c.cuentaReal : c.cuenta)), document.createTextNode('. Gastaste ' + money(c.gastado) + ' de ' + money(c.libre) + ' libres.'));
      card.append(p);
      const cats = el('div', 'cats');
      barrasCategorias(cats, c.porCategoria || {});
      if (cats.childElementCount) card.append(cats);
      const det = el('div', 'stack');
      const pagos = m.items.filter((i) => i.tipo === 'sale');
      const entradas = m.items.filter((i) => i.tipo === 'entra');
      const lista = (titulo, items) => {
        const w = el('div', 'stack');
        w.append(el('h3', null, titulo));
        const ul = el('ul', 'movs');
        ul.append(...items.map((i) => {
          const li = el('li', 'mov');
          const s = el('span');
          s.append(el('span', null, i.nombre), el('span', 'when', i.hecho ? (i.tipo === 'entra' ? 'Te llegó' : 'Pagado') + (i.fecha_hecho ? ' el ' + fechaCorta(i.fecha_hecho) : '') : i.pasado ? 'Pasó al mes siguiente' : 'Quedó pendiente'));
          li.append(s, el('span', 'amt', money(i.valor)), el('span'));
          return li;
        }));
        w.append(ul);
        return w;
      };
      if (entradas.length) det.append(lista('Entradas', entradas));
      if (pagos.length) det.append(lista('Pagos', pagos));
      if (m.gastos.length) {
        const w = el('div', 'stack');
        w.append(el('h3', null, 'Gastos'));
        const ul = el('ul', 'movs');
        ul.append(...m.gastos.slice().sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).map((g) => {
          const li = el('li', 'mov');
          const s = el('span');
          s.append(el('span', null, g.categoria + (g.nota ? ': ' + g.nota : '')), el('span', 'when', fechaCorta(g.fecha)));
          li.append(s, el('span', 'amt', money(g.valor)), el('span'));
          return li;
        }));
        w.append(ul);
        det.append(w);
      }
      card.append(detalles('hist:' + m.id, 'Ver el detalle', det));
      return card;
    }));
  }

  // ---- Pagos fijos ----
  function renderFijos() {
    const entra = state.fijos.filter((f) => f.tipo === 'entra').sort(porOrden);
    const sale = state.fijos.filter((f) => f.tipo === 'sale').sort(porOrden);
    llenar($('#l-fijos-entra'), entra, 'fijo');
    llenar($('#l-fijos-sale'), sale, 'fijo');
    $('#fijos-entra-vacio').hidden = entra.length > 0;
    $('#fijos-sale-vacio').hidden = sale.length > 0;
    const te = suma(entra, (f) => f.valor);
    const ts = suma(sale, (f) => f.valor);
    $('#fijos-entra').textContent = money(te);
    $('#fijos-sale').textContent = money(ts);
    $('#fijos-queda').textContent = money(te - ts);
    $('#fijos-queda').classList.toggle('neg', te - ts < 0);
  }

  // ---- Fechas ----
  function renderFechas() {
    const hoy = hoyISO();
    const futuras = state.fechas.filter((f) => f.fecha >= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const pasadas = state.fechas.filter((f) => f.fecha < hoy).sort((a, b) => b.fecha.localeCompare(a.fecha));
    $('#fechas-futuras').replaceChildren(...(futuras.length ? futuras.map((f) => filaFecha(f, true)) : [el('li', 'help', 'No tienes fechas próximas.')]));
    $('#fechas-pasadas').hidden = pasadas.length === 0;
    $('#fechas-pasadas-sum').textContent = 'Ya pasaron (' + pasadas.length + ')';
    $('#fechas-pasadas-lista').replaceChildren(...pasadas.map((f) => filaFecha(f, true)));
  }

  // ---- Instalar y datos ----
  let promptInstalar = null;
  const instalada = () => !!((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone);
  let instalarNo = false;
  try { instalarNo = !!localStorage.getItem(KEY_INSTALAR_NO); } catch (e) { instalarNo = false; }
  function renderInstalar() {
    const ya = instalada();
    $('#instalar-lista').hidden = !ya;
    $('#instalar-btn').hidden = ya || !promptInstalar;
    $('#instalar-pasos').hidden = ya;
    $('#instalar-card').hidden = ya || !promptInstalar || instalarNo;
  }
  function renderDatos() {
    $('#guardado').textContent = savedAt
      ? new Date(savedAt).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
      : 'todavía no has hecho cambios';
  }

  // ---- Mes nuevo (se arma al entrar, para no borrar lo que escribes) ----
  function renderMesNuevo() {
    const cuerpo = $('#mesnuevo-cuerpo');
    if (!state) { cuerpo.replaceChildren(); return; }
    const mes = mesActual();
    const t = totales(mes);
    const inicio = sumarDias(mes.fin, 1);

    // 1. Cerrar el mes
    const c1 = el('section', 'card');
    c1.append(el('h2', null, 'Vas a cerrar «' + mes.nombre + '»'));
    c1.append(el('p', 'help', fechaCorta(mes.inicio) + ' – ' + fechaCorta(mes.fin) + '. Queda guardado en el Historial con todo lo que marcaste y gastaste.'));
    const saldo = entradaPlata(Math.max(0, t.cuenta));
    saldo.id = 'mn-saldo';
    c1.append(campo('¿Cuánto te quedó disponible?', saldo));
    c1.append(el('p', 'help', 'Según lo que marcaste: ' + money(t.cuenta) + ' disponibles' + (t.bolsillos ? ' (los ' + money(t.bolsillos) + ' de bolsillos pasan aparte)' : '') + '. Si tu app del banco dice otra cosa, escribe lo que dice tu app. Esto entra al mes nuevo como «Saldo del mes pasado».'));
    const editarLink = boton('link-btn', '¿Las fechas de este mes están mal? Corrígelas');
    const editarBox = el('div', 'panel');
    editarBox.hidden = true;
    const enNombre = entrada({ maxlength: '40' });
    enNombre.value = mes.nombre;
    const enIni = entrada({ type: 'date' });
    enIni.value = mes.inicio;
    const enFin = entrada({ type: 'date' });
    enFin.value = mes.fin;
    const f = el('div', 'two');
    f.append(campo('Desde', enIni), campo('Hasta', enFin));
    const errMes = el('p', 'msg-err', 'Revisa las fechas: «Hasta» debe ser después de «Desde».');
    errMes.hidden = true;
    const bMes = el('div', 'row-btns');
    bMes.append(boton('btn sm', 'Guardar este mes', () => {
      if (!isoValido(enIni.value) || !isoValido(enFin.value) || enFin.value < enIni.value) { errMes.hidden = false; return; }
      editarMesActual(enNombre.value.trim().slice(0, 40), enIni.value, enFin.value);
      renderMesNuevo();
    }), boton('btn sec sm', 'Cancelar', () => { editarBox.hidden = true; editarLink.hidden = false; }));
    editarBox.append(campo('Nombre de este mes', enNombre), f, errMes, bMes);
    editarLink.addEventListener('click', () => { editarBox.hidden = false; editarLink.hidden = true; });
    c1.append(editarLink, editarBox);

    // 2. El mes nuevo
    const c2 = el('section', 'card');
    c2.append(el('h2', null, 'El mes nuevo'));
    const nombre = entrada({ maxlength: '40' });
    nombre.value = nombreDeMes(inicio);
    nombre.id = 'mn-nombre';
    const ini = entrada({ type: 'date' });
    ini.value = inicio;
    ini.id = 'mn-inicio';
    const fin = entrada({ type: 'date' });
    fin.value = finDeCiclo(inicio);
    fin.id = 'mn-fin';
    ini.addEventListener('change', () => {
      if (!isoValido(ini.value)) return;
      fin.value = finDeCiclo(ini.value);
      nombre.value = nombreDeMes(ini.value);
    });
    const dos = el('div', 'two');
    dos.append(campo('Desde', ini), campo('Hasta', fin));
    c2.append(campo('Nombre', nombre), dos);

    // 3. Pagos fijos
    const c3 = el('section', 'card');
    const h3 = el('div', 'card-head');
    h3.append(el('h2', null, 'Se cargan tus fijos'));
    h3.append(boton('link-btn', 'Cambiar fijos', () => showView('fijos')));
    c3.append(h3);
    const fijos = state.fijos.slice().sort((a, b) => (a.tipo === b.tipo ? porOrden(a, b) : a.tipo === 'entra' ? -1 : 1));
    const ulF = el('ul', 'check-list');
    const fila3 = (id, nombreTxt, sub, valor, signo, marcado) => {
      const li = el('li');
      const lab = el('label', 'check-row');
      const cb = el('input');
      cb.type = 'checkbox';
      cb.checked = marcado;
      cb.value = id;
      cb.dataset.valor = String(valor);
      cb.dataset.signo = String(signo);
      const txt = el('span');
      txt.append(el('span', 'name', nombreTxt));
      if (sub) txt.append(el('span', 'note', sub));
      lab.append(cb, txt, el('span', 'val', (signo > 0 ? '+' : signo < 0 ? '−' : '') + money(valor)));
      li.append(lab);
      return li;
    };
    fijos.forEach((x) => ulF.append(fila3(x.id, x.nombre, textoDestino(x), x.valor, x.tipo === 'entra' ? 1 : -1, true)));
    ulF.id = 'mn-fijos';
    if (fijos.length) c3.append(ulF);
    else c3.append(el('p', 'help', 'No tienes pagos fijos todavía. Agrégalos en «Pagos fijos del mes» y se van a cargar solos cada mes.'));

    // 4. Pendientes
    const pendientes = mes.items.filter((i) => !i.hecho && !i.pasado).sort(porOrden);
    // Si un pago fijo quedó sin marcar, ya viene en los fijos del mes nuevo: no lo repetimos por defecto.
    const yaEnFijos = (i) => !!i.fijoId && state.fijos.some((f) => f.id === i.fijoId);
    const c4 = el('section', 'card');
    c4.append(el('h2', null, 'Lo que quedó pendiente'));
    c4.append(el('p', 'help', 'Lo marcado pasa al mes nuevo. Lo que ya viene en tus fijos queda sin marcar para que no se repita; márcalo solo si de verdad quedó debiéndose.'));
    const ulP = el('ul', 'check-list');
    ulP.id = 'mn-pendientes';
    pendientes.forEach((i) => {
      // Lo que está en un bolsillo pasa con su plata: no cambia el libre del mes nuevo y va marcado por defecto.
      if (enBolsilloDe(i) > 0) {
        const ps = porSepararDe(i);
        ulP.append(fila3(i.id, i.nombre, money(enBolsilloDe(i)) + ' en bolsillo pasan con su plata' + (ps > 0 ? ' · faltan ' + money(ps) : ''), ps > 0 ? ps : enBolsilloDe(i), ps > 0 ? -1 : 0, true));
        return;
      }
      const sub = yaEnFijos(i) ? 'Ya viene en tus fijos' : i.tipo === 'entra' ? 'Por recibir' : textoDestino(i) || 'Por pagar';
      ulP.append(fila3(i.id, i.nombre, sub, i.tipo === 'sale' ? restoDe(i) : i.valor - recibidoDe(i), i.tipo === 'entra' ? 1 : -1, !yaEnFijos(i)));
    });
    c4.append(ulP);
    c4.hidden = pendientes.length === 0;

    // 5. Resumen y botón
    const c5 = el('section', 'card');
    const est = el('p', 'help');
    const errFechas = el('p', 'msg-err', 'Revisa las fechas: «Hasta» debe ser después de «Desde».');
    errFechas.hidden = true;
    const btn = boton('btn', '');
    const estimar = () => {
      let libre = parseMoney(saldo.value);
      $$('input[type="checkbox"]', cuerpo).forEach((cb) => { if (cb.checked) libre += Number(cb.dataset.valor) * Number(cb.dataset.signo); });
      est.replaceChildren(document.createTextNode('Con esto, tu libre del mes nuevo quedaría en '), el('b', libre < 0 ? 'neg' : null, money(libre)), document.createTextNode(' antes de gastos.'));
      btn.textContent = 'Empezar «' + (nombre.value.trim() || 'mes nuevo') + '»';
    };
    cuerpo.onchange = estimar;
    cuerpo.oninput = estimar;
    btn.addEventListener('click', () => {
      if (!isoValido(ini.value) || !isoValido(fin.value) || fin.value < ini.value) { errFechas.hidden = false; return; }
      const marcados = (id) => $$('#' + id + ' input:checked', cuerpo).map((cb) => cb.value);
      empezarMes({
        nombre: nombre.value.trim().slice(0, 40) || nombreDeMes(ini.value),
        inicio: ini.value, fin: fin.value,
        saldo: parseMoney(saldo.value),
        fijos: marcados('mn-fijos'),
        pendientes: marcados('mn-pendientes'),
      });
    });
    c5.append(est, errFechas, btn, el('p', 'help', 'Si te equivocas, toca «Deshacer» en el aviso que sale abajo.'));
    cuerpo.replaceChildren(c1, c2, c3, c4, c5);
    estimar();
  }

  /* =========================================================
     7. Navegación y eventos
     ========================================================= */
  let vista = 'inicio';

  function arrancarVista(name) {
    vista = name;
    $$('.view').forEach((v) => { v.hidden = v.id !== 'v-' + name; });
  }

  function showView(name, opciones) {
    const push = !opciones || opciones.push !== false;
    if (!state) name = 'bienvenida';
    else if (!TABS.includes(name) && !SUBVISTAS.includes(name)) name = 'inicio';
    const tab = SUBVISTAS.includes(name) ? 'mas' : name;
    if (abierto && vista !== name) { abierto = null; render(false); }
    arrancarVista(name);
    $$('.tab').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab ? 'true' : 'false'));
    if (name === 'mesnuevo') renderMesNuevo();
    window.scrollTo(0, 0);
    const h = '#' + name;
    if (location.hash !== h) {
      try {
        if (push && SUBVISTAS.includes(name)) history.pushState(null, '', h);
        else history.replaceState(null, '', h);
      } catch (e) { /* algunos visores no dejan cambiar la dirección */ }
    }
  }

  $$('.tab').forEach((b) => b.addEventListener('click', () => showView(b.dataset.tab)));
  document.addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]');
    if (!go) return;
    showView(go.dataset.go);
    if (go.dataset.go === 'gastos') setTimeout(() => $('#gasto-valor').focus(), 60);
  });
  window.addEventListener('popstate', () => showView(location.hash.slice(1) || 'inicio', { push: false }));

  // Categorías de gastos
  $('#gasto-cats').append(...CATEGORIAS.map((c, i) => {
    const l = el('label', 'chip');
    const r = el('input');
    r.type = 'radio';
    r.name = 'categoria';
    r.value = c;
    r.checked = i === 0;
    l.append(r, el('span', null, c));
    return l;
  }));

  formatear($('#gasto-valor'));
  formatear($('#banco-valor'));

  function guardarGasto() {
    const vEl = $('#gasto-valor');
    const valor = parseMoney(vEl.value);
    $('#gasto-invalido').hidden = valor > 0;
    if (!(valor > 0)) { vEl.focus(); return; }
    const cat = ($('#gasto-cats input:checked') || {}).value || 'Otro';
    const nota = $('#gasto-nota').value.trim().slice(0, 60);
    anotarGasto(valor, cat, nota);
    vEl.value = '';
    $('#gasto-nota').value = '';
    vEl.blur();
    $('#gasto-nota').blur();
  }
  $('#gasto-guardar').addEventListener('click', guardarGasto);
  alEnter($('#gasto-valor'), guardarGasto);
  alEnter($('#gasto-nota'), guardarGasto);

  /** Formularios de «+ Agregar…» que se abren y se cierran. */
  function formulario(abrirId, boxId, alAceptar) {
    const abrirBtn = document.getElementById(abrirId);
    const box = document.getElementById(boxId);
    const err = box.querySelector('.msg-err');
    const campos = $$('input, select', box);
    campos.forEach((c) => { if (c.getAttribute('inputmode') === 'numeric') formatear(c); });
    const cerrar = () => { box.hidden = true; abrirBtn.hidden = false; campos.forEach((c) => { if (c.tagName === 'INPUT') c.value = ''; }); err.hidden = true; };
    abrirBtn.addEventListener('click', () => {
      box.hidden = false;
      abrirBtn.hidden = true;
      $$('select', box).forEach((s) => llenarDestinos(s, ''));
      if (campos[0]) campos[0].focus();
    });
    const ok = () => {
      const v = {};
      campos.forEach((c) => { v[c.name] = c.value; });
      if (alAceptar(v) === false) { err.hidden = false; return; }
      cerrar();
    };
    box.querySelector('[data-cancel]').addEventListener('click', cerrar);
    box.querySelector('[data-ok]').addEventListener('click', ok);
    campos.forEach((c, i) => { if (c.tagName === 'INPUT') alEnter(c, () => (campos[i + 1] && campos[i + 1].tagName === 'INPUT' ? campos[i + 1].focus() : ok())); });
  }

  const nombreYValor = (v, tipo, fn) => {
    const nombre = String(v.nombre || '').trim().slice(0, 40);
    const valor = parseMoney(v.valor);
    if (!nombre || !(valor > 0)) return false;
    return fn(tipo, nombre, valor, v.destino || '');
  };
  formulario('add-pago-abrir', 'add-pago', (v) => nombreYValor(v, 'sale', agregarItem));
  formulario('add-entrada-abrir', 'add-entrada', (v) => nombreYValor(v, 'entra', agregarItem));
  formulario('add-fijo-entra-abrir', 'add-fijo-entra', (v) => nombreYValor(v, 'entra', agregarFijo));
  formulario('add-fijo-sale-abrir', 'add-fijo-sale', (v) => nombreYValor(v, 'sale', agregarFijo));
  formulario('add-deuda-abrir', 'add-deuda', (v) => {
    const nombre = String(v.nombre || '').trim().slice(0, 40);
    const saldo = parseMoney(v.saldo);
    if (!nombre || !(saldo > 0)) return false;
    const dia = parseInt(v.dia, 10);
    crearDeuda({ nombre, saldo, cuota: parseMoney(v.cuota), dia: dia >= 1 && dia <= 31 ? dia : null, tasa: Math.min(100, Math.max(0, parseDecimal(v.tasa))), nota: String(v.nota || '').trim().slice(0, 160) });
    return true;
  });
  formulario('add-meta-abrir', 'add-meta', (v) => {
    const nombre = String(v.nombre || '').trim().slice(0, 40);
    const meta = parseMoney(v.meta);
    if (!nombre || !(meta > 0)) return false;
    crearMeta({ nombre, meta, ahorrado: parseMoney(v.ahorrado), nota: String(v.nota || '').trim().slice(0, 160) });
    return true;
  });
  formulario('add-fecha-abrir', 'add-fecha', (v) => {
    const que = String(v.que || '').trim().slice(0, 80);
    if (!isoValido(v.fecha) || !que) return false;
    agregarFecha(v.fecha, que, parseMoney(v.valor));
    return true;
  });

  // ¿Cuadra con el banco?
  function revisarBanco() {
    const res = $('#banco-res');
    const input = $('#banco-valor');
    if (!input.value.trim()) { res.hidden = true; return; }
    const v = parseMoney(input.value);
    const t = totales();
    const diff = v - t.cuenta;
    res.hidden = false;
    res.style.color = '';
    if (Math.abs(diff) < 1) {
      res.textContent = '✓ Cuadra perfecto. Todo está marcado.';
      res.style.color = 'var(--ok)';
      return;
    }
    const items = mesActual().items.filter((i) => !i.pasado);
    const pistas = [];
    if (diff < 0) {
      items.filter((i) => i.tipo === 'sale' && !i.hecho && i.valor === -diff).forEach((i) => pistas.push('ya hayas pagado «' + i.nombre + '» y no lo hayas marcado'));
      items.filter((i) => i.tipo === 'entra' && i.hecho && i.valor === -diff).forEach((i) => pistas.push('hayas marcado «' + i.nombre + '» como recibido y todavía no te haya llegado'));
      res.textContent = 'Tu app tiene ' + money(-diff) + ' menos que aquí. ' + (pistas.length ? 'Puede que ' + listaNatural(pistas, ' o ') + '.' : 'Puede que te falte marcar un pago o anotar un gasto.');
    } else {
      items.filter((i) => i.tipo === 'entra' && !i.hecho && i.valor === diff).forEach((i) => pistas.push('ya te haya llegado «' + i.nombre + '» y no lo hayas marcado'));
      items.filter((i) => i.tipo === 'sale' && i.hecho && i.valor === diff).forEach((i) => pistas.push('hayas marcado «' + i.nombre + '» como pagado y todavía no haya salido de la cuenta'));
      res.textContent = 'Tu app tiene ' + money(diff) + ' más que aquí. ' + (pistas.length ? 'Puede que ' + listaNatural(pistas, ' o ') + '.' : 'Puede que te falte marcar algo que te llegó, o que un cobro todavía no se haya descontado.');
    }
  }
  $('#banco-revisar').addEventListener('click', () => { $('#banco-valor').blur(); revisarBanco(); });
  alEnter($('#banco-valor'), () => { $('#banco-valor').blur(); revisarBanco(); });

  // Guía
  let guiaVista = false;
  try { guiaVista = !!localStorage.getItem(KEY_GUIA); } catch (e) { guiaVista = false; }
  $('#tip-ok').addEventListener('click', () => {
    $('#tip').hidden = true;
    try { localStorage.setItem(KEY_GUIA, '1'); } catch (e) { /* nada */ }
  });
  $('#menu-guia').addEventListener('click', () => { $('#tip').hidden = false; showView('inicio'); });

  // Bienvenida
  function entrarConDatos(s, titulo, sub) {
    state = s;
    save();
    lastT = null;
    render(false);
    $('#tip').hidden = guiaVista;
    showView('inicio');
    toast(titulo, sub);
  }
  $('#bienvenida-archivo').addEventListener('change', async (e) => {
    const input = e.target;
    const f = input.files && input.files[0];
    $('#bienvenida-err').hidden = true;
    if (!f) return;
    try {
      const s = await leerRespaldo(f);
      entrarConDatos(s, 'Cargué tus datos', 'Ya está todo como lo tenías.');
    } catch (err) {
      $('#bienvenida-err').hidden = false;
    } finally {
      input.value = '';
    }
  });
  $('#bienvenida-rescate').addEventListener('click', descargarRescate);
  $('#aviso-respaldo-btn').addEventListener('click', descargarRespaldo);
  $('#bienvenida-cero').addEventListener('click', () => entrarConDatos(estadoVacio(), 'Listo, empezamos', 'Agrega lo que te entra y lo que pagas este mes.'));

  // Respaldo
  $('#respaldo-bajar').addEventListener('click', descargarRespaldo);
  $('#respaldo-subir').addEventListener('change', async (e) => {
    const input = e.target;
    const f = input.files && input.files[0];
    $('#respaldo-err').hidden = true;
    if (!f) return;
    try {
      const s = await leerRespaldo(f);
      hacer(() => { state = s; }, ['Cargué tu respaldo', 'Ya tienes aquí lo mismo que en el otro dispositivo.']);
    } catch (err) {
      $('#respaldo-err').hidden = false;
    } finally {
      input.value = '';
    }
  });

  // Borrar todo (pide confirmación con un segundo toque)
  let confirmarBorrado = 0;
  $('#borrar-todo').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (Date.now() - confirmarBorrado > 4000) {
      confirmarBorrado = Date.now();
      b.textContent = '¿Seguro? Toca otra vez para borrar';
      setTimeout(() => { b.textContent = 'Borrar todo'; }, 4000);
      return;
    }
    confirmarBorrado = 0;
    b.textContent = 'Borrar todo';
    hacer(() => { state = null; }, ['Borraste todo', 'Si fue sin querer, toca Deshacer.']);
    showView('bienvenida');
  });

  // Aviso con deshacer
  $('#toast-undo').addEventListener('click', () => {
    const f = undoFn;
    hideToast();
    if (f) f();
  });

  // Instalar
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    promptInstalar = e;
    if (state) render(false);
  });
  window.addEventListener('appinstalled', () => {
    promptInstalar = null;
    toast('Mi plata quedó instalada', 'Búscala entre tus apps.');
    if (state) render(false);
  });
  async function instalar() {
    if (!promptInstalar) return;
    promptInstalar.prompt();
    try { await promptInstalar.userChoice; } catch (e) { /* nada */ }
    promptInstalar = null;
    render(false);
  }
  $('#instalar-btn').addEventListener('click', instalar);
  $('#instalar-card-si').addEventListener('click', instalar);
  $('#instalar-card-no').addEventListener('click', () => {
    instalarNo = true;
    try { localStorage.setItem(KEY_INSTALAR_NO, '1'); } catch (e) { /* nada */ }
    render(false);
    toast('Listo', 'Si cambias de idea, está en Más → Instalar la app.');
  });

  /* =========================================================
     8. Arranque
     ========================================================= */
  state = load();
  render(false);
  $('#tip').hidden = guiaVista;
  try { $('#bienvenida-rescate').hidden = !localStorage.getItem(KEY_RESCATE); } catch (e) { /* nada */ }
  showView(state ? (location.hash.slice(1) || 'inicio') : 'bienvenida', { push: false });

  // Al volver a la app otro día, refresca fechas y días restantes.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && state) render(false); });

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
  }
})();
