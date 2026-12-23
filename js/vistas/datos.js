/* Mi plata — Bienvenida y «Tus datos y copias». */
import { abrirHoja, aviso, cerrarHoja } from '../avisos.js';
import { billeteraDibujada } from '../billetes.js';
import { alEnter, campo, comoSeUsa, entradaPlata, entradaTexto, html, paso, poner, titulo, valorDe, volverA } from '../dom.js';
import { datosPorRescatar, estado, guardadoEn, reemplazar } from '../estado.js';
import { estadoEjemplo } from '../ejemplo.js';
import { icono } from '../iconos.js';
import { estadoVacio } from '../modelo.js';
import { agregarItem } from '../movimientos.js';
import { fechaHablada, finDeCiclo, hoyISO, isoDe, nuevoId, plata } from '../util.js';
import { montoGrande, pieHoja } from '../hojas/comunes.js';
import * as nube from '../nube.js';
import { botonCargar, botonesRespaldo, cargarCopia, descargarRescate } from '../respaldo.js';

const hora = (ms) => { const d = new Date(ms); const h = d.getHours(); return (h % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0') + (h < 12 ? ' am' : ' pm'); };
const cuando = (ms) => fechaHablada(isoDe(new Date(ms))).toLowerCase() + ' a las ' + hora(ms);
function botonGoogle(texto) {
  nube.preparar();
  const i = nube.info();
  return html`<div class="pila"><button type="button" class="btn" disabled=${i.fase === 'entrando'} onclick=${() => nube.entrar()}>${icono('nube')}${i.fase === 'entrando' ? 'Abriendo Google…' : texto}</button>
    ${i.fase === 'error' ? html`<p class="error" role="alert">${i.mensaje}</p>` : ''}</div>`;
}

/* ---------- Bienvenida ---------- */
export function vistaBienvenida() {
  const i = nube.info();
  return html`<section class="card bienvenida">
    ${billeteraDibujada(187000, html`<p class="quieta-txt">Mi plata</p>`)}
    <h2>Mira cuánta plata te queda libre de verdad</h2>
    <p class="ayuda-txt">Anota lo que te entra, lo que pagas y lo que gastas. Tu billetera se llena y se vacía sola.</p>
    ${nube.conectada() && i.vacia ? html`<p class="ayuda-txt ojo">Entraste con ${i.correo}, pero esa cuenta no tiene datos guardados. Empieza desde cero o carga una copia: se guardan solos.</p>`
      : nube.disponible() ? [botonGoogle('Recuperar o entrar con Google'), html`<p class="ayuda-txt">Si ya la usabas con tu cuenta, vuelve todo como lo tenías.</p>`] : ''}
    <button type="button" class=${'btn' + (nube.disponible() && !i.vacia ? ' sec' : '')} onclick=${hojaEmpezar}>Empezar desde cero</button>
    ${botonCargar('Cargar una copia de un archivo', 'btn sec', (s) => cargarCopia(s))}
    <button type="button" class="link" onclick=${() => { reemplazar(estadoEjemplo()); aviso('Estás viendo un ejemplo', 'Toca lo que quieras: son datos inventados.'); }}>${icono('ver')}Mirar primero con datos de ejemplo</button>
    ${datosPorRescatar() ? html`<button type="button" class="link" onclick=${descargarRescate}>${icono('bajar')}Descargar datos que no se pudieron abrir</button>` : ''}</section>`;
}

function hojaEmpezar() {
  const hoy = hoyISO();
  const tengo = montoGrande(null, { 'aria-label': '¿Cuánto tienes hoy?' });
  const sueldo = entradaPlata(null, { placeholder: 'Opcional' });
  const dia = entradaTexto({ inputmode: 'numeric', maxlength: 2, placeholder: 'Ej. 30' });
  const pie = pieHoja('Empezar', () => {
    const n = parseInt(dia.value, 10);
    if (dia.value.trim() && !(n >= 1 && n <= 31)) return 'El día va del 1 al 31.';
    const s = estadoVacio(hoy);
    if (n) { s.diaCiclo = n; s.meses[0].fin = finDeCiclo(hoy, n); }
    if (valorDe(tengo) > 0) { const it = agregarItem(s, 'entra', { nombre: 'Lo que tenía al empezar', valor: valorDe(tengo) }); it.hecho = true; it.fecha_hecho = hoy; }
    if (valorDe(sueldo) > 0) s.fijos.push({ id: nuevoId('f'), tipo: 'entra', nombre: 'Mi salario', nota: '', valor: valorDe(sueldo), orden: 1 });
    cerrarHoja();
    reemplazar(s);
    aviso('Listo, empezamos', 'Ahora agrega lo que te falta pagar este mes en Pagos.');
    return undefined;
  });
  alEnter(dia, pie.aceptar);
  abrirHoja('Empezar desde cero', html`<div class="pila">
    ${campo('¿Cuánto tienes hoy en la cuenta, sin contar bolsillos?', tengo)}
    <div class="dos">${campo('¿Cuánto te pagan al mes?', sueldo)}${campo('¿Qué día?', dia)}</div>
    <p class="ayuda-txt">Con el día de pago sé cuándo termina tu mes. Todo se puede cambiar después.</p>${pie.nodo}</div>`);
}

/* ---------- Tus datos y copias ---------- */
export function vistaDatos() {
  return [
    volverA('Tus datos y copias'),
    nube.disponible() ? tarjetaNube() : '',
    html`<section class="card">${titulo('Copia en un archivo')}
      <p class="ayuda-txt">Guarda todo en un archivo tuyo. ${nube.conectada() ? 'Ya no hace falta para no perder nada, pero puedes tener una a la mano.' : 'Hazlo cada semana: si borras el historial del navegador, los datos de este dispositivo se van con él.'}</p>
      ${botonesRespaldo()}
      ${botonCargar('Cargar una copia', 'btn sec sm', (s) => cargarCopia(s))}
      <p class="ayuda-txt">Cargar una copia reemplaza lo que hay aquí. ${guardadoEn ? 'Último cambio en este dispositivo: ' + cuando(guardadoEn) + '.' : ''}</p></section>`,
    html`<section class="card">${titulo('Empezar de cero')}<p class="ayuda-txt">Borra todo lo de este dispositivo.${nube.conectada() ? ' Lo que está en la nube se queda allá.' : ' Guarda una copia antes, por si acaso.'}</p>
      <button type="button" class="btn sm peligro" onclick=${confirmarBorrado}>Borrar todo</button></section>`,
    comoSeUsa([
      ...(nube.disponible() ? [paso`Entra con ${'Google'} una sola vez en cada dispositivo. Desde ahí todo se guarda solo.`, paso`Si borras el historial o cambias de celular, abre la app, entra con la misma cuenta y vuelve todo.`, paso`En ${'Volver a un día anterior'} están las copias de los últimos 30 días.`] : []),
      paso`Con ${'Enviar a WhatsApp o Drive'} o ${'Descargar'} guardas una copia en un archivo.`,
      paso`Para recuperarla, toca ${'Cargar una copia'} y escoge ese archivo.`,
    ]),
  ];
}

function tarjetaNube() {
  const i = nube.info();
  if (!nube.conectada()) {
    return html`<section class="card nota">${titulo('Guardar en la nube')}
      <p class="ayuda-txt">Entra con tu cuenta de Google y cada cambio se guarda solo. Si borras el historial, cambias de celular o abres la app en el PC, tus datos aparecen ahí.</p>
      ${botonGoogle('Entrar con Google')}
      <p class="ayuda-txt">Se guarda en la base de datos de la app (Firebase, de Google). Solo tu cuenta puede abrir lo tuyo desde la app.</p></section>`;
  }
  const estados = {
    quieta: i.pendiente ? ['nube-sube', 'Guardando…', ''] : ['nube-ok', 'Todo guardado', 'bien'],
    guardando: ['nube-sube', 'Guardando…', ''],
    entrando: ['nube', 'Entrando…', ''],
    'sin-red': ['nube-no', 'Sin internet: se guarda apenas vuelva', 'ojo'],
    error: ['alerta', i.mensaje, 'ojo'],
    conflicto: ['alerta', 'Hay cambios distintos en otro dispositivo', 'ojo'],
  };
  const [ico, texto, color] = estados[i.fase] || estados.quieta;
  return html`<section class="card nota">${titulo('En la nube')}
    <p class=${'linea-ok ' + color}>${icono(ico)}${texto}</p>
    <p class="ayuda-txt">Cuenta: <b>${i.correo}</b>.${i.ultima ? ' Última vez: ' + cuando(i.ultima) + '.' : ''}</p>
    ${i.fase === 'conflicto' ? html`<button type="button" class="btn sm" onclick=${hojaConflicto}>Escoger con cuál me quedo</button>` : ''}
    <div class="btns"><button type="button" class="btn sec sm" onclick=${() => nube.sincronizar()}>${icono('actualizar')}Revisar ahora</button><button type="button" class="btn sec sm" onclick=${hojaCopias}>${icono('historial')}Volver a un día anterior</button></div>
    <button type="button" class="link" onclick=${hojaSalir}>${icono('salir')}Salir de la nube en este dispositivo</button></section>`;
}

function hojaSalir() {
  const error = html`<p class="error" role="alert" hidden></p>`;
  abrirHoja('Salir de la nube', html`<div class="pila"><p class="ayuda-txt">Tus datos se quedan en este dispositivo y en la nube, pero los cambios nuevos ya no se suben hasta que vuelvas a entrar.</p>
    <div class="hoja-ok">${error}<button type="button" class="btn" onclick=${() => nube.salir()}>Salir</button>
    <button type="button" class="btn peligro" onclick=${async () => { try { await nube.borrarNube(); nube.salir(); } catch (e) { error.hidden = false; error.textContent = 'No se pudo borrar. Revisa tu conexión y prueba otra vez.'; } }}>Salir y borrar mis datos de la nube</button></div></div>`);
}

function hojaCopias() {
  const cuerpo = html`<div class="pila"><p class="ayuda-txt">Buscando tus copias…</p></div>`;
  abrirHoja('Volver a un día anterior', cuerpo);
  nube.copias().then((lista) => {
    if (!lista.length) { poner(cuerpo, html`<p class="ayuda-txt">Todavía no hay copias.</p>`); return; }
    poner(cuerpo, html`<p class="ayuda-txt">Así quedó cada día al final. Si escoges una, reemplaza lo que ves ahora (y lo puedes deshacer).</p>`,
      html`<div class="lista">${lista.map((c) => html`<button type="button" class="linea sin-ico" onclick=${() => {
        const s = nube.leerCopia(c);
        cerrarHoja();
        if (s) { const deshacer = reemplazar(s); aviso('Volviste a lo de ' + cuando(c.at), 'Disponible ' + plata(c.resumen.disponible) + ' · Libre ' + plata(c.resumen.libre) + '.', deshacer); }
      }}><span class="linea-txt"><b>${fechaHablada(c.fecha)}</b><span>${hora(c.at)} · ${c.equipo}</span></span><span class="linea-txt derecha"><b class="num">${plata(c.resumen.disponible)}</b><span>libre ${plata(c.resumen.libre)}</span></span></button>`)}</div>`);
  }).catch(() => poner(cuerpo, html`<p class="error">No se pudieron traer. Revisa tu conexión y prueba otra vez.</p>`));
}

/** Dos equipos cambiaron cosas distintas. */
export function hojaConflicto() {
  const i = nube.info();
  if (!i.remoto) return;
  const caja = (nombre, detalle, r, al) => html`<div class="bloque"><b>${nombre}</b><p class="ayuda-txt">${detalle}</p><p class="ayuda-txt">Disponible <b>${plata(r.disponible)}</b> · Libre <b>${plata(r.libre)}</b></p><button type="button" class="btn sm" onclick=${al}>Quedarme con esto</button></div>`;
  abrirHoja('Hay cambios en dos dispositivos', html`<div class="pila"><p class="ayuda-txt">Anotaste cosas distintas en este dispositivo y en otro. Escoge cuál es la buena; la otra queda guardada en las copias de hoy.</p>
    ${caja('Lo de la nube', 'Guardado ' + cuando(i.remoto.at) + ' desde ' + i.remoto.equipo, i.remoto.resumen, () => { cerrarHoja(); nube.resolver('nube'); })}
    ${caja('Lo de este dispositivo', 'Guardado ' + cuando(guardadoEn), nube.resumenDe(estado), () => { cerrarHoja(); nube.resolver('este'); })}</div>`);
}

function confirmarBorrado() {
  abrirHoja('¿Borrar todo?', html`<div class="pila"><p class="ayuda-txt">Se borran tus meses, deudas, metas y gastos de este dispositivo.${nube.conectada() ? ' También sales de la nube, pero lo que está allá no se borra.' : ''}</p>
    <div class="hoja-ok"><button type="button" class="btn peligro" onclick=${() => {
      cerrarHoja();
      if (nube.conectada()) nube.salir({ recargar: false });
      aviso('Borraste todo', 'Si fue sin querer, toca Deshacer.', reemplazar(null), 12000);
    }}>Sí, borrar todo</button><button type="button" class="btn sec" onclick=${cerrarHoja}>No, dejarlo como está</button></div></div>`);
}
