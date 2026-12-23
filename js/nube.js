/* Mi plata — la nube.
   Con tu cuenta de Google, cada cambio se guarda solo en Firestore y se puede recuperar en otro
   dispositivo o después de borrar el historial del navegador.
   - El documento usuarios/{uid} tiene lo último. `rev` sube con cada guardada: así se sabe si otro
     equipo guardó algo que este no ha visto.
   - usuarios/{uid}/copias/{día del mes} guarda cómo quedó cada día. Al mes siguiente se reescribe,
     así que siempre hay unos 30 días para volver atrás.
   La librería de Firebase solo se descarga si se usa la nube. */
import { FIREBASE } from './config.js';
import { hojaAbierta } from './avisos.js';
import { alGuardar, estado, guardadoEn, pref, reemplazar } from './estado.js';
import { aRespaldo, desdeRespaldo, mesDe, totales } from './modelo.js';
import { hoyISO } from './util.js';

/* ---------- Qué sabe este dispositivo ---------- */
// { uid, correo, rev: última versión vista, sucio: hay cambios sin subir, ultima: cuándo se sincronizó }
let ficha = null;
try { ficha = JSON.parse(pref.leer('nube') || 'null'); } catch (e) { ficha = null; }
const guardarFicha = () => pref.poner('nube', ficha ? JSON.stringify(ficha) : null);

let fase = 'quieta'; // quieta · entrando · guardando · sin-red · error · conflicto
let mensaje = '';
let remoto = null; // lo que hay arriba cuando dos equipos cambiaron cosas distintas
let vacia = false; // la cuenta entró bien pero arriba no hay nada

export const disponible = () => !!FIREBASE;
export const conectada = () => disponible() && !!ficha;
export const info = () => ({ fase, mensaje, remoto, vacia, correo: ficha ? ficha.correo : '', pendiente: !!ficha && ficha.sucio, ultima: ficha ? ficha.ultima : null });
function cambiarFase(f, m = '') {
  fase = f;
  mensaje = m;
  document.dispatchEvent(new CustomEvent('nube'));
}

/* ---------- Firebase (se carga una sola vez y solo si hace falta) ---------- */
let carga = null;
function cargar() {
  if (!carga) {
    carga = import('./vendor/firebase.js').then((fb) => {
      const app = fb.initializeApp(FIREBASE);
      const auth = fb.initializeAuth(app, {
        persistence: [fb.indexedDBLocalPersistence, fb.browserLocalPersistence],
        // Lo de la ventana de Google solo se prepara cuando todavía no has entrado.
        popupRedirectResolver: ficha ? undefined : fb.browserPopupRedirectResolver,
      });
      const db = fb.getFirestore(app);
      if (FIREBASE.emulador) { // para probar en el PC sin tocar los datos reales
        fb.connectAuthEmulator(auth, FIREBASE.emulador.auth, { disableWarnings: true });
        fb.connectFirestoreEmulator(db, FIREBASE.emulador.host, FIREBASE.emulador.puerto);
      }
      return { fb, auth, db };
    });
    carga.catch(() => { carga = null; });
  }
  return carga;
}
/** Se llama al mostrar el botón de entrar, para que la ventana de Google abra sin demora (si no, el navegador la bloquea). */
export const preparar = () => { if (disponible() && navigator.onLine) cargar().catch(() => {}); };

/* ---------- Entrar y salir ---------- */
export async function entrar() {
  cambiarFase('entrando');
  try {
    const { fb, auth } = await cargar();
    const google = new fb.GoogleAuthProvider();
    google.setCustomParameters({ prompt: 'select_account' });
    const { user } = await (FIREBASE.emulador && FIREBASE.emulador.cuenta
      ? fb.signInWithCredential(auth, fb.GoogleAuthProvider.credential(JSON.stringify(FIREBASE.emulador.cuenta)))
      : fb.signInWithPopup(auth, google, fb.browserPopupRedirectResolver));
    ficha = { uid: user.uid, correo: user.email || '', rev: null, sucio: hayDatos(), ultima: null };
    guardarFicha();
    await sincronizar();
    return fase !== 'error';
  } catch (e) {
    cambiarFase('error', explicar(e));
    return false;
  }
}
/** Desconecta este dispositivo. Lo que está en la nube se queda allá. */
export async function salir({ recargar = true } = {}) {
  clearTimeout(reloj);
  ficha = null;
  guardarFicha();
  try { const { fb, auth } = await cargar(); await fb.signOut(auth); } catch (e) { /* sin internet: igual se olvida aquí */ }
  if (recargar) location.reload(); else cambiarFase('quieta');
}
/** Borra lo tuyo de la nube, con sus copias. Lo de este dispositivo no se toca. */
export async function borrarNube() {
  const { fb, auth, db } = await cargar();
  await auth.authStateReady();
  const base = ['usuarios', auth.currentUser.uid];
  const fotos = await fb.getDocs(fb.collection(db, ...base, 'copias'));
  await fb.runTransaction(db, async (t) => { fotos.docs.forEach((d) => t.delete(d.ref)); t.delete(fb.doc(db, ...base)); });
}

function explicar(e) {
  const c = String((e && e.code) || '');
  if (c.includes('popup-closed') || c.includes('cancelled-popup')) return 'Cerraste la ventana de Google antes de terminar. Toca el botón otra vez.';
  if (c.includes('popup-blocked') || c.includes('operation-not-supported')) return 'El navegador no dejó abrir la ventana de Google. Abre Mi plata en Chrome (no desde el ícono de la app), entra ahí una vez y la app instalada queda conectada también.';
  if (c.includes('unauthorized-domain')) return 'Falta autorizar esta dirección en Firebase: Authentication → Settings → Authorized domains.';
  if (c.includes('operation-not-allowed') || c.includes('configuration-not-found')) return 'Falta activar Google en Firebase: Authentication → Sign-in method.';
  if (c.includes('permission-denied')) return 'Entraste bien, pero la base de datos no deja guardar con esta cuenta. Revisa las reglas de Firestore.';
  if (c.includes('not-found')) return 'Falta crear la base de datos de Firestore en Firebase.';
  if (c.includes('network') || c.includes('unavailable') || !navigator.onLine) return 'No hay conexión. Se guarda apenas vuelva el internet.';
  return 'No se pudo guardar en la nube' + (c ? ' (' + c + ')' : '') + '. Tus datos siguen en este dispositivo.';
}
const esDeRed = (e) => !navigator.onLine || /network|unavailable|deadline|Failed to fetch|NetworkError/i.test(String((e && e.code) || '') + String((e && e.message) || ''));

/* ---------- Sincronizar ---------- */
/** Un estado recién creado o de ejemplo no cuenta como datos tuyos. */
export const hayDatos = (s = estado) => !!s && !s.ejemplo && (s.meses.length > 1 || s.meses[0].items.length + s.meses[0].gastos.length + s.fijos.length + s.deudas.length + s.metas.length > 0);
export const resumenDe = (s) => { const t = totales(mesDe(s)); return { mes: mesDe(s).nombre, disponible: t.cuenta, libre: t.libre }; };
const equipo = () => {
  const ua = navigator.userAgent;
  return /Android/.test(ua) ? 'celular Android' : /iPhone|iPad/.test(ua) ? 'iPhone o iPad' : /Windows/.test(ua) ? 'PC con Windows' : /Mac/.test(ua) ? 'Mac' : 'otro dispositivo';
};

let turno = null;
let otraVez = false;
let reloj = null;
/** Deja este dispositivo y la nube iguales. Si ya está en eso, vuelve a revisar al terminar. */
export function sincronizar() {
  if (!conectada()) return Promise.resolve();
  if (turno) { otraVez = true; return turno; }
  turno = revisar().catch((e) => {
    // Otro dispositivo guardó en el mismo instante: se intenta de nuevo en un momento.
    if (/failed-precondition|aborted/.test(String((e && e.code) || ''))) { cambiarFase('quieta'); programar(3000); return; }
    cambiarFase(esDeRed(e) ? 'sin-red' : 'error', explicar(e));
  }).finally(() => {
    turno = null;
    if (otraVez) { otraVez = false; if (fase === 'quieta') programar(300); }
  });
  return turno;
}

async function revisar() {
  if (fase === 'conflicto') return;
  if (!navigator.onLine) { cambiarFase('sin-red'); return; }
  const { fb, auth, db } = await cargar();
  await auth.authStateReady();
  const u = auth.currentUser;
  if (!u) { cambiarFase('error', 'Se cerró tu sesión de Google. Sal y vuelve a entrar para seguir guardando.'); return; }
  cambiarFase('guardando');
  const ref = fb.doc(db, 'usuarios', u.uid);
  const foto = await fb.getDoc(ref);
  const arriba = foto.exists() ? foto.data() : null;

  if (arriba && arriba.rev !== ficha.rev) {
    // Arriba hay algo que este dispositivo no ha visto.
    const s = desdeRespaldo(JSON.parse(arriba.datos));
    if (!s) throw new Error('La copia de la nube está dañada');
    if (ficha.sucio && hayDatos() && !iguales(s, estado)) { remoto = { ...arriba, s }; cambiarFase('conflicto'); return; }
    if (hojaAbierta()) { cambiarFase('quieta'); programar(4000); return; } // no cambiar los datos mientras escribes
    bajar(arriba, s);
    return;
  }
  vacia = !arriba && !hayDatos();
  if (ficha.sucio && hayDatos() && !(await subir(arriba ? arriba.rev : 0))) { cambiarFase('quieta'); return; }
  listo();
}
const iguales = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function listo(rev = ficha.rev) {
  ficha.rev = rev;
  ficha.ultima = Date.now();
  guardarFicha();
  remoto = null;
  cambiarFase('quieta');
}
function bajar(arriba, s) {
  ficha.sucio = false;
  reemplazar(s, { deLaNube: true, cuando: arriba.at });
  listo(arriba.rev);
}

/** Sube lo de este dispositivo. Devuelve false si otro equipo guardó justo antes (se vuelve a revisar). */
async function subir(revEsperada, reemplazado) {
  const { fb, auth, db } = await cargar();
  const cuando = guardadoEn;
  const dia = hoyISO();
  const documento = { datos: JSON.stringify(aRespaldo(estado, cuando)), at: cuando, equipo: equipo(), resumen: resumenDe(estado) };
  const base = ['usuarios', auth.currentUser.uid];
  const guardado = await fb.runTransaction(db, async (t) => {
    const foto = await t.get(fb.doc(db, ...base));
    if ((foto.exists() ? foto.data().rev : 0) !== revEsperada) return false;
    t.set(fb.doc(db, ...base), { ...documento, rev: revEsperada + 1 });
    t.set(fb.doc(db, ...base, 'copias', dia.slice(8)), { ...documento, fecha: dia });
    // Si se escogió lo de este equipo, lo que había arriba también se guarda, por si acaso.
    if (reemplazado) t.set(fb.doc(db, ...base, 'copias', dia.slice(8) + '-otro'), { datos: reemplazado.datos, at: reemplazado.at, equipo: reemplazado.equipo, resumen: reemplazado.resumen, fecha: dia });
    return true;
  });
  if (!guardado) { otraVez = true; return false; }
  ficha.rev = revEsperada + 1;
  // Si cambiaste algo mientras subía, eso queda para la próxima vuelta.
  if (guardadoEn === cuando) ficha.sucio = false; else otraVez = true;
  guardarFicha();
  return true;
}

/** Dos equipos cambiaron cosas distintas: la persona escoge con cuál se queda. */
export async function resolver(cual) {
  const arriba = remoto;
  if (!arriba) return;
  fase = 'quieta';
  if (cual === 'nube') { bajar(arriba, arriba.s); return; }
  cambiarFase('guardando');
  try {
    if (await subir(arriba.rev, arriba)) listo(); else { cambiarFase('quieta'); programar(300); }
  } catch (e) { cambiarFase('error', explicar(e)); }
}

/* ---------- Copias de cada día ---------- */
export async function copias() {
  const { fb, auth, db } = await cargar();
  await auth.authStateReady();
  const fotos = await fb.getDocs(fb.collection(db, 'usuarios', auth.currentUser.uid, 'copias'));
  return fotos.docs.map((d) => d.data()).sort((a, b) => b.at - a.at);
}
export const leerCopia = (c) => desdeRespaldo(JSON.parse(c.datos));

/* ---------- Cuándo se sincroniza ---------- */
function programar(ms = 1200) { clearTimeout(reloj); reloj = setTimeout(sincronizar, ms); }

export function arrancar() {
  if (!disponible()) return;
  alGuardar(() => { if (!ficha) return; ficha.sucio = true; guardarFicha(); if (fase !== 'conflicto') { cambiarFase(fase === 'guardando' ? fase : 'quieta'); programar(); } });
  addEventListener('online', () => sincronizar());
  addEventListener('offline', () => { if (ficha) cambiarFase('sin-red'); });
  document.addEventListener('visibilitychange', () => {
    if (!ficha) return;
    if (document.hidden) { if (ficha.sucio) sincronizar(); } else if (Date.now() - (ficha.ultima || 0) > 20000) sincronizar();
  });
  // Al abrir, primero se ve la app y después se revisa la nube.
  if (ficha) programar(400);
}
