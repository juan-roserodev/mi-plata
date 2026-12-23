/* Mi plata — dónde viven los datos.
   Todo se guarda en este dispositivo (localStorage). Si la nube está activa, nube.js se entera
   de cada cambio con alGuardar() y sube una copia. */
import { aRespaldo, desdeRespaldo, normalizar } from './modelo.js';
import { sincronizar } from './movimientos.js';
import { copiar } from './util.js';

const CLAVE = 'mi-plata';
const CLAVE_RESCATE = 'mi-plata-rescate';

/** El estado actual. Los demás módulos lo leen; para cambiarlo se usa cambiar() o reemplazar(). */
export let estado = null;
export let guardadoEn = null;
export let sePuedeGuardar = true;

const alPintar = new Set();
const alGuardarFns = new Set();
/** Se llama después de cada cambio, para volver a pintar. */
export const alCambiar = (fn) => alPintar.add(fn);
/** Se llama cada vez que se guarda algo que hizo la persona (no lo que llega de la nube). */
export const alGuardar = (fn) => alGuardarFns.add(fn);

/* ---------- Preferencias de este dispositivo ---------- */
export const pref = {
  leer(clave) { try { return localStorage.getItem('mi-plata-' + clave); } catch (e) { return null; } },
  poner(clave, valor) { try { if (valor == null) localStorage.removeItem('mi-plata-' + clave); else localStorage.setItem('mi-plata-' + clave, String(valor)); } catch (e) { /* sin espacio o bloqueado */ } },
};

export function cargar() {
  let crudo = null;
  try { crudo = localStorage.getItem(CLAVE); } catch (e) { sePuedeGuardar = false; }
  if (!crudo) return;
  try {
    const j = JSON.parse(crudo);
    const s = desdeRespaldo(j);
    if (s) { estado = s; guardadoEn = j.at || null; sincronizar(estado); return; }
  } catch (e) { /* se rescata abajo */ }
  // No se pudo leer: se guarda una copia aparte para no perderla.
  try { localStorage.setItem(CLAVE_RESCATE, crudo); } catch (e) { /* nada */ }
}
export const datosPorRescatar = () => { try { return localStorage.getItem(CLAVE_RESCATE); } catch (e) { return null; } };

let persistenciaPedida = false;
function guardar(cuando = Date.now()) {
  guardadoEn = cuando;
  try {
    if (estado) localStorage.setItem(CLAVE, JSON.stringify(aRespaldo(estado, cuando)));
    else localStorage.removeItem(CLAVE);
    sePuedeGuardar = true;
  } catch (e) { sePuedeGuardar = false; }
  // Le pide al navegador que no borre estos datos por falta de espacio.
  if (!persistenciaPedida && navigator.storage && navigator.storage.persist) {
    persistenciaPedida = true;
    navigator.storage.persist().catch(() => {});
  }
}

const avisar = (animar) => alPintar.forEach((fn) => fn(animar));

/** Cambia el estado, guarda y pinta. Devuelve una función para deshacer (o null si no cambió nada). */
export function cambiar(mutar) {
  const antes = copiar(estado);
  if (mutar(estado) === false) return null;
  if (estado) sincronizar(estado);
  guardar();
  avisar(true);
  alGuardarFns.forEach((fn) => fn());
  return () => { estado = antes; guardar(); avisar(true); alGuardarFns.forEach((fn) => fn()); };
}

/** Pone otro estado completo: un respaldo, los datos de ejemplo, lo de la nube o null para empezar de cero.
    deLaNube: true si es lo que ya estaba arriba (no hay que volver a subirlo). */
export function reemplazar(nuevo, { deLaNube = false, cuando } = {}) {
  const antes = copiar(estado);
  estado = nuevo ? normalizar(nuevo) : null;
  if (estado) sincronizar(estado);
  guardar(cuando);
  avisar(false);
  if (!deLaNube) alGuardarFns.forEach((fn) => fn());
  return () => { estado = antes; guardar(); avisar(true); alGuardarFns.forEach((fn) => fn()); };
}
