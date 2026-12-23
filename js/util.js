/* Mi plata — utilidades: plata, fechas y textos.
   Nada de esto toca la pantalla, así que también corre en Node (pruebas/). */

export const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
export const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

/* ---------- Plata ---------- */
const nf = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
let oculta = false;

/** Con «ocultar saldos» encendido, todos los valores se ven como puntos. */
export const ocultarPlata = (si) => { oculta = !!si; };
export const plataOculta = () => oculta;

export const miles = (v) => nf.format(Math.abs(Math.round(Number(v) || 0)));
export const plata = (v) => {
  const n = Math.round(Number(v) || 0);
  return (n < 0 ? '−$' : '$') + (oculta ? '•••••' : miles(n));
};
/** Cómo quedó tu libre, en una frase. */
export const fraseLibre = (libre) => (libre < 0 ? 'Te pasaste ' + plata(-libre) + ' de tu libre.' : 'Te quedan ' + plata(libre) + ' libres para gastar.');
export const plataConSigno = (v) => (v > 0 ? '+' : '−') + '$' + (oculta ? '•••' : miles(v));
export const aNumero = (s) => Number(String(s == null ? '' : s).replace(/[^0-9]/g, '')) || 0;
export const aDecimal = (s) => {
  const n = Number(String(s == null ? '' : s).replace(/[^0-9.,]/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
export const entero = (v) => Math.round(Number(v) || 0);
/** Hacia abajo, para decir «unos…»: 147.761 → 147.000. */
export const redondo = (v) => { const paso = v >= 20000 ? 1000 : 100; return Math.floor(v / paso) * paso; };
/** En corto, para donde no cabe entero: 68 mil, 1,2 M. */
export const plataCorta = (v) => (oculta ? '•••' : v >= 1e6 ? (Math.floor(v / 1e5) / 10).toLocaleString('es-CO') + ' M' : v >= 1000 ? Math.round(v / 1000) + ' mil' : miles(v));
export const suma = (xs, f = (x) => x) => xs.reduce((s, x) => s + (Number(f(x)) || 0), 0);
export const entre = (v, min, max) => Math.max(min, Math.min(max, v));

/* ---------- Billetes ---------- */
/** Los billetes de Colombia, en miles. Cada uno tiene su color en toda la app (css/estilos.css). */
export const BILLETES = [100, 50, 20, 10, 5, 2];
/** Con cuántos billetes de cada uno se arma ese valor: { grupos: [[100, 6], [50, 1]], monedas }. */
export function enBilletes(v) {
  let resto = Math.max(0, entero(v));
  const grupos = BILLETES.map((n) => { const c = Math.floor(resto / (n * 1000)); resto -= c * n * 1000; return [n, c]; }).filter(([, c]) => c > 0);
  return { grupos, monedas: resto };
}
/** El billete más grande que cabe en ese valor. Lo que no llega a 2.000 va con el de 2. */
export const billeteDe = (v) => BILLETES.find((n) => v >= n * 1000) || 2;

/* ---------- Fechas (siempre como texto 'AAAA-MM-DD', hora local) ---------- */
let hoyFijo = null;
/** Solo para pruebas: deja quieto el día de «hoy». */
export const fijarHoy = (iso) => { hoyFijo = iso; };

const dos = (n) => String(n).padStart(2, '0');
export const isoDe = (d) => d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
export const hoyISO = () => hoyFijo || isoDe(new Date());
export const aFecha = (iso) => { const p = String(iso).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
export const isoValido = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) && isoDe(aFecha(iso)) === iso;
export const sumarDias = (iso, n) => { const d = aFecha(iso); d.setDate(d.getDate() + n); return isoDe(d); };
export const diasEntre = (a, b) => Math.round((aFecha(b) - aFecha(a)) / 86400000);
export const diaDe = (iso) => aFecha(iso).getDate();
const diasDelMes = (y, m0) => new Date(y, m0 + 1, 0).getDate();
/** La fecha con ese día en un mes; si el mes es más corto, el último día. */
const diaEnMes = (y, m0, dia) => isoDe(new Date(y, m0, Math.min(dia, diasDelMes(y, m0))));

/** Primera fecha con ese día del mes que sea igual o posterior a `desde`. */
export function siguienteDia(dia, desde) {
  const d = aFecha(desde);
  const este = diaEnMes(d.getFullYear(), d.getMonth(), dia);
  if (este >= desde) return este;
  const s = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return diaEnMes(s.getFullYear(), s.getMonth(), dia);
}
/** Última fecha con ese día del mes que sea igual o anterior a `hasta`. */
export function anteriorDia(dia, hasta) {
  const d = aFecha(hasta);
  const este = diaEnMes(d.getFullYear(), d.getMonth(), dia);
  if (este <= hasta) return este;
  const s = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  return diaEnMes(s.getFullYear(), s.getMonth(), dia);
}

/** Un ciclo va hasta el día antes del próximo «día de pago».
    Ej. con pago el 30: del 30 nov al 29 dic, y si empiezas antes (24 dic) igual va hasta el 29 ene. */
export function finDeCiclo(inicio, dia = diaDe(inicio)) {
  return sumarDias(siguienteDia(dia, sumarDias(inicio, 15)), -1);
}
export const nombreDeMes = (inicio) => 'Pago de ' + MESES_LARGOS[aFecha(inicio).getMonth()];

export const fechaCorta = (iso) => (isoValido(iso) ? aFecha(iso).getDate() + ' ' + MESES[aFecha(iso).getMonth()] : '');
export const fechaConAnio = (iso) => (isoValido(iso) ? fechaCorta(iso) + ' ' + aFecha(iso).getFullYear() : '');
/** «21 a 27 dic» o «28 dic a 3 ene». */
export const rango = (a, b) => (a.slice(0, 7) === b.slice(0, 7) ? diaDe(a) : fechaCorta(a)) + ' a ' + fechaCorta(b);
export const diaCorto = (iso) => DIAS[aFecha(iso).getDay()];
/** «Hoy», «Ayer», «Mañana» o «lun 21 dic». */
export function fechaHablada(iso, hoy = hoyISO()) {
  if (!isoValido(iso)) return '';
  const n = diasEntre(hoy, iso);
  if (n === 0) return 'Hoy';
  if (n === -1) return 'Ayer';
  if (n === 1) return 'Mañana';
  return DIAS[aFecha(iso).getDay()] + ' ' + fechaCorta(iso);
}

/* ---------- Textos y listas ---------- */
export const lista = (x) => (Array.isArray(x) ? x : []);
export const texto = (x, max = 60) => String(x == null ? '' : x).trim().slice(0, max);
export const listaNatural = (xs, y = ' y ') => (xs.length <= 1 ? xs.join('') : xs.slice(0, -1).join(', ') + y + xs[xs.length - 1]);
export const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const minuscula = (s) => s.charAt(0).toLowerCase() + s.slice(1);
export const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);
export const sinTildes = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const copiar = (x) => JSON.parse(JSON.stringify(x));
let contador = 0;
export const nuevoId = (p) => p + Date.now().toString(36) + (contador++).toString(36) + Math.random().toString(36).slice(2, 5);
