/* Mi plata — copias en un archivo: descargarla, enviarla por WhatsApp o Drive, y cargarla. */
import { aviso } from './avisos.js';
import { html } from './dom.js';
import { datosPorRescatar, estado, pref, reemplazar } from './estado.js';
import { icono } from './iconos.js';
import { aRespaldo, desdeRespaldo } from './modelo.js';
import { hoyISO } from './util.js';

const nombre = (ext) => 'mi-plata-' + hoyISO() + '.' + ext;
const contenido = () => JSON.stringify(aRespaldo(estado), null, 2);
const pintar = () => document.dispatchEvent(new CustomEvent('pintar'));
function anotarRespaldo() { pref.poner('ultimo-respaldo', Date.now()); pintar(); }

export function diasSinRespaldo() {
  const t = Number(pref.leer('ultimo-respaldo')) || 0;
  return t ? Math.floor((Date.now() - t) / 86400000) : Infinity;
}

function bajar(texto, archivo) {
  const a = html`<a download=${archivo}></a>`;
  a.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
export function descargarRespaldo() {
  bajar(contenido(), nombre('json'));
  aviso('Copia descargada', 'Quedó en tus descargas. Guárdala también en Drive o mándatela por WhatsApp.');
  anotarRespaldo();
}
export function descargarRescate() { bajar(datosPorRescatar(), 'mi-plata-rescate.json'); }

/* Los navegadores no dejan compartir .json, pero sí .txt: por dentro es el mismo archivo. */
const archivoTxt = () => new File([contenido()], nombre('txt'), { type: 'text/plain' });
export function puedeCompartir() {
  try { return !!navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] }); } catch (e) { return false; }
}
export async function compartirRespaldo() {
  try {
    await navigator.share({ files: [archivoTxt()], title: 'Copia de Mi plata' });
    aviso('Copia enviada', 'Para recuperarla: Más → Tus datos y copias → Cargar una copia.');
    anotarRespaldo();
  } catch (e) { if (e.name !== 'AbortError') descargarRespaldo(); }
}

export const botonesRespaldo = () => html`<div class="btns">
  ${puedeCompartir() ? html`<button type="button" class="btn sm" onclick=${compartirRespaldo}>${icono('compartir')}Enviar a WhatsApp o Drive</button>` : ''}
  <button type="button" class=${'btn sm' + (puedeCompartir() ? ' sec' : '')} onclick=${descargarRespaldo}>${icono('bajar')}Descargar</button></div>`;

/** Botón para escoger el archivo. alCargar recibe el estado ya leído. */
export function botonCargar(texto, clase, alCargar) {
  const error = html`<p class="error" role="alert" hidden>Ese archivo no es una copia de Mi plata.</p>`;
  const input = html`<input type="file" accept=".json,.txt,application/json,text/plain" hidden onchange=${async () => {
    const f = input.files[0];
    if (!f) return;
    let s = null;
    try { s = desdeRespaldo(JSON.parse(await f.text())); } catch (e) { /* no era un archivo de la app */ }
    input.value = '';
    error.hidden = !!s;
    if (s) alCargar(s);
  }}>`;
  return html`<div class="pila"><button type="button" class=${clase} onclick=${() => input.click()}>${icono('subir')}${texto}</button>${input}${error}</div>`;
}
export function cargarCopia(s) {
  pref.poner('ultimo-respaldo', Date.now()); // ese archivo es tu copia
  const deshacer = reemplazar(s);
  aviso('Cargué tu copia', 'Ya está todo como lo tenías.', deshacer);
}
