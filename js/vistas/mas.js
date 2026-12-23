/* Mi plata — Más: el menú, los fijos, el historial, las fechas, instalar y la ayuda. */
import { comoSeUsa, html, paso, titulo, vacio, volverA } from '../dom.js';
import { estado } from '../estado.js';
import { icono } from '../iconos.js';
import { agenda, armarPlan, bolsillosDe, deudaDe, gastosDe, infoDeuda, infoMeta, mesDe, metaDe, semaforosDe, totales } from '../modelo.js';
import { fechaCorta, fechaHablada, hoyISO, mayuscula, minuscula, plata, plural, suma } from '../util.js';
import { hojaFecha, hojaFechasMes, hojaFijo } from '../hojas/mes.js';
import { instalable, instalada, instalar } from '../instalar.js';
import * as nube from '../nube.js';
import { filasPorCategoria } from '../hojas/gastos.js';

/* ---------- Menú ---------- */
const libresDespues = (v) => (v < 0 ? 'Te faltarían ' + plata(-v) : 'Te quedarían ' + plata(v) + ' libres');
export function vistaMas() {
  const s = estado;
  const mes = mesDe(s);
  const debes = suma(s.deudas, (d) => Math.max(0, infoDeuda(s, d).saldo));
  const cerrados = s.meses.filter((m) => m.cerrado).length;
  const proxima = agenda(s)[0];
  const fila = (vista, ico, nombre, detalle, color = '') => html`<button type="button" class="linea" data-go=${vista}><span class=${'linea-ico ' + color}>${icono(ico)}</span><span class="linea-txt"><b>${nombre}</b><span>${detalle}</span></span>${icono('siguiente', 'chev')}</button>`;
  const grupo = (nombre, filas) => html`<section class="pila"><h2 class="menu-tit">${nombre}</h2><nav class="card menu" aria-label=${nombre}>${filas}</nav></section>`;
  return [
    grupo('Tu plata', [
      fila('proximo', 'proximo', 'Próximo mes', s.fijos.length || s.plan ? libresDespues(armarPlan(s).libre) : 'Mira cuánto te va a quedar libre'),
      fila('bolsillos', 'bolsillo', 'Bolsillos', bolsillosDe(mes).length ? plata(totales(mes).bolsillos) + ' guardados' : 'Plata guardada para algo', 'bolsillo'),
      fila('deudas', 'tarjeta', 'Deudas', s.deudas.length ? (debes ? 'Debes ' + plata(debes) : 'No debes nada') : 'Tarjeta, préstamos, cuotas', 'deuda'),
      fila('metas', 'meta', 'Metas de ahorro', s.metas.length ? s.metas.map((m) => m.nombre + ': ' + plata(infoMeta(s, m).ahorrado)).join(' · ') : 'Un fondo de emergencia, un viaje', 'ahorro'),
    ]),
    grupo('Organizarte', [
      fila('fijos', 'fijos', 'Pagos fijos', s.fijos.length ? plural(s.fijos.length, 'se carga solo', 'se cargan solos') + ' cada mes' : 'Lo que se repite cada mes'),
      fila('cuadrar', 'cuadrar', 'Cuadrar con el banco', 'Que la app diga lo mismo que tu banco'),
      fila('fechas', 'calendario', 'Fechas importantes', proxima ? mayuscula(fechaHablada(proxima.fecha)) + ': ' + minuscula(proxima.que) : 'Cortes, pagos y cobros'),
      fila('historial', 'historial', 'Historial', cerrados ? plural(cerrados, 'mes guardado', 'meses guardados') : 'Aquí quedan tus meses anteriores'),
    ]),
    grupo('La app', [
      fila('datos', nube.conectada() ? 'nube-ok' : 'nube', 'Tus datos y copias', nube.disponible() ? (nube.conectada() ? 'Se guardan solos en la nube' : 'Guárdalos en la nube o en un archivo') : 'Guardar o cargar una copia'),
      fila('instalar', 'celular', 'Instalar la app', instalada() ? 'Ya está instalada en este dispositivo' : 'Tenla como app en tu celular o PC'),
      fila('ayuda', 'ayuda', 'Cómo se usa', 'Qué hacer en cada caso'),
    ]),
  ];
}

/* ---------- Pagos fijos ---------- */
export function vistaFijos() {
  const orden = (a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0);
  const de = (tipo) => estado.fijos.filter((f) => f.tipo === tipo).sort(orden);
  const total = (tipo) => suma(de(tipo).filter((f) => !f.pausado), (f) => f.valor);
  const fila = (f) => {
    const d = deudaDe(estado, f.deudaId);
    const m = metaDe(estado, f.metaId);
    const nota = [f.pausado ? 'En pausa' : '', f.descuentos ? plata(f.base) + ' menos ' + f.descuentos.map((x) => x.nombre).join(', ') : '', d ? 'Abona a ' + d.nombre : m ? 'Va a ' + m.nombre : '', f.nota].filter(Boolean).join('. ');
    return html`<button type="button" class=${'linea sin-ico' + (f.pausado ? ' pausado' : '')} onclick=${() => hojaFijo(f.tipo, f.id)}><span class="linea-txt"><b>${f.nombre}</b>${nota ? html`<span>${nota}</span>` : ''}</span><span class="linea-val">${plata(f.valor)}</span></button>`;
  };
  const lista = (nombre, tipo, agregar) => html`<section class="card">${titulo(nombre, plata(total(tipo)))}
    ${de(tipo).length ? html`<div class="lista">${de(tipo).map(fila)}</div>` : ''}<button type="button" class="link" onclick=${() => hojaFijo(tipo)}>${icono('sumar')}${agregar}</button></section>`;
  return [
    volverA('Pagos fijos'),
    html`<section class="card"><p class="ayuda-txt">Se cargan solos cada vez que empiezas un mes. Lo que cambies aquí no toca el mes que llevas.</p></section>`,
    lista('Lo que te entra', 'entra', 'Agregar una entrada fija'),
    lista('Lo que pagas', 'sale', 'Agregar un pago fijo'),
    comoSeUsa([
      paso`Toca un nombre para cambiar el valor o hacerle descuentos.`,
      paso`Si por ahora no lo pagas, ponlo ${'en pausa'}: no lo pierdes y no se carga.`,
      paso`Si el cambio es solo por un mes, hazlo en ${'Próximo mes'}.`,
    ]),
  ];
}

/* ---------- Historial ---------- */
export function vistaHistorial() {
  const cerrados = estado.meses.filter((m) => m.cerrado && m.cierre).sort((a, b) => b.inicio.localeCompare(a.inicio));
  const mes = mesDe(estado);
  const barras = [...cerrados.slice().reverse().map((m) => [m.nombre, m.cierre.gastado]), [mes.nombre + ' (va)', totales(mes).gastado]];
  const max = Math.max(1, ...barras.map(([, v]) => v));
  return [
    volverA('Historial'),
    html`<section class="card">${titulo('El mes que llevas')}<p class="ayuda-txt"><b>${mes.nombre}</b>, del ${fechaCorta(mes.inicio)} al ${fechaCorta(mes.fin)}.</p><button type="button" class="link" onclick=${hojaFechasMes}>${icono('editar')}Corregir el nombre o las fechas</button></section>`,
    cerrados.length ? html`<section class="card">${titulo('Lo que gastaste de tu libre')}<div class="cat-barras">${barras.map(([n, v]) => { const p = html`<span class="cat-pista"><span></span></span>`; p.firstChild.style.width = (v / max * 100).toFixed(1) + '%'; return html`<div class="cat-barra"><span class="cat-lab">${n.replace(/^Pago de /, '')}</span>${p}<span class="num">${plata(v)}</span></div>`; })}</div></section>`
      : html`<section class="card">${vacio('Cuando empieces un mes nuevo, el que termina se guarda aquí con todo lo que recibiste, pagaste y gastaste.')}</section>`,
    ...cerrados.map(mesCerrado),
  ];
}
function mesCerrado(m) {
  const c = m.cierre;
  const items = (tipo) => m.items.filter((i) => i.tipo === tipo && i.valor > 0);
  const linea = (i) => html`<div class="linea sin-ico"><span class="linea-txt"><b>${i.nombre}</b><span>${i.hecho ? (i.tipo === 'entra' ? 'Te llegó' : 'Pagado') + (i.fecha_hecho ? ' el ' + fechaCorta(i.fecha_hecho) : '') : i.pasado ? 'Pasó al mes siguiente' : 'Quedó sin marcar'}</span></span><span class="linea-val">${plata(i.valor)}</span></div>`;
  const gastos = gastosDe(estado, m);
  return html`<section class="card"><div class="card-head"><h2>${m.nombre}</h2><p class="sub">${fechaCorta(m.inicio)} – ${fechaCorta(m.fin)}</p></div>
    <dl class="recibo"><div><dt>Te entró</dt><dd>${plata(c.recibido)}</dd></div><div><dt>Pagaste</dt><dd>${plata(c.pagado)}</dd></div><div><dt>Gastaste de tu libre</dt><dd>${plata(c.gastado)}</dd></div><div class="total"><dt>Te quedó disponible</dt><dd>${plata(c.cuentaReal != null ? c.cuentaReal : c.cuenta)}</dd></div></dl>
    ${gastos.length ? filasPorCategoria(gastos, semaforosDe(estado, m, hoyISO(), c.topes || {})) : ''}
    <details class="plegable" data-plegable=${'h:' + m.id}><summary>Ver el detalle${icono('siguiente')}</summary><div class="pila">
      ${items('entra').length ? html`<div><h3>Entradas</h3>${items('entra').map(linea)}</div>` : ''}${items('sale').length ? html`<div><h3>Pagos</h3>${items('sale').map(linea)}</div>` : ''}
      ${gastos.length ? html`<div><h3>Gastos</h3>${gastos.map((g) => html`<div class="linea sin-ico"><span class="linea-txt"><b>${g.nota || g.categoria}</b><span>${fechaCorta(g.fecha)} · ${g.categoria}</span></span><span class="linea-val">${plata(g.valor)}</span></div>`)}</div>` : ''}</div></details></section>`;
}

/* ---------- Fechas ---------- */
export function vistaFechas() {
  const hoy = hoyISO();
  const pasadas = estado.fechas.filter((f) => f.fecha < hoy).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const cuerpo = (f) => [html`<span class="linea-txt"><b>${f.que}</b><span>${f.cuando || fechaHablada(f.fecha, hoy)}</span></span>`, html`<span class="linea-val">${f.valor > 0 ? plata(f.valor) : ''}</span>`];
  const linea = (f) => (f.id ? html`<button type="button" class="linea sin-ico" onclick=${() => hojaFecha(f.id)}>${cuerpo(f)}</button>` : html`<div class="linea sin-ico">${cuerpo(f)}</div>`);
  const proximas = agenda(estado, hoy);
  return [
    volverA('Fechas importantes'),
    html`<section class="card">${titulo('Lo que viene')}<p class="ayuda-txt">Los cortes, pagos y cobros de tus deudas salen solos. Agrega aquí lo demás.</p>
      ${proximas.length ? html`<div class="lista">${proximas.map(linea)}</div>` : vacio('No tienes fechas próximas.')}
      <button type="button" class="link" onclick=${() => hojaFecha()}>${icono('sumar')}Agregar una fecha</button></section>`,
    pasadas.length ? html`<details class="card"><summary>Ya pasaron (${pasadas.length})</summary><div class="lista">${pasadas.map(linea)}</div></details>` : '',
  ];
}

/* ---------- Instalar ---------- */
export function vistaInstalar() {
  return [
    volverA('Instalar la app'),
    html`<section class="card">
      <img class="icono-app" src="icons/billetera-192.png" width="96" height="96" alt="El ícono de Mi plata: una billetera con billetes">
      ${instalada() ? html`<p class="linea-ok">${icono('listo')}Ya la tienes instalada en este dispositivo</p>` : ''}
      ${instalable() ? html`<button type="button" class="btn" onclick=${instalar}>Instalar Mi plata</button>` : ''}
      ${instalada() ? '' : html`<div class="pila"><h3>En el celular (Android, Chrome)</h3><ol class="pasos"><li>Toca <b>⋮</b>, arriba a la derecha.</li><li>Toca <b>Agregar a la pantalla principal</b> y luego <b>Instalar</b>.</li></ol>
        <h3>En el PC (Chrome o Edge)</h3><ol class="pasos"><li>Toca el ícono de instalar al final de la barra de direcciones.</li></ol>
        <h3>En iPhone (Safari)</h3><ol class="pasos"><li>Toca <b>Compartir</b> y luego <b>Agregar a inicio</b>.</li></ol></div>`}
      <p class="ayuda-txt">Se abre como cualquier app, en pantalla completa y sin internet.</p></section>`,
  ];
}

/* ---------- Ayuda ---------- */
const CASOS = [
  ['¿Qué es disponible y qué es libre?', [
    paso`${'Disponible'} es lo que tienes hoy en la cuenta, sin contar bolsillos. Debe ser igual a lo que dice tu banco.`,
    paso`${'Libre para gastar'} es lo que te queda cuando te llegue todo lo que esperas y pagues todo lo que falta.`,
    paso`Los billetes que asoman de la billetera son tu ${'libre'}: gastas y salen, te llega plata y entran.`,
    paso`Toca cualquiera de los dos números, arriba, y te muestro la cuenta completa.`]],
  ['Me llegó plata', [paso`Toca ${'Anotar'} y luego ${'Me llegó plata'}.`, paso`Escoge qué fue y escribe cuánto. Si la metiste a un bolsillo, escógelo ahí mismo.`]],
  ['Pagué algo de mi lista', [paso`En ${'Pagos'} toca ${'Pagué'}. Si pagaste solo una parte, escribe esa parte.`, paso`Si la plata estaba en un bolsillo, sale de ahí primero.`]],
  ['Compré con la tarjeta de crédito', [paso`Toca ${'Anotar'} y luego ${'Compré con la tarjeta de crédito'}.`, paso`Suma a lo que debes y no toca tu disponible. En ${'Deudas'} ves cuánto es el extracto y qué queda para el siguiente.`, paso`Si alguien te va a devolver una parte, prende ${'Alguien me lo devuelve'}.`]],
  ['Guardé plata en un bolsillo', [paso`Si es para un pago de tu lista, toca ${'Bolsillo'} en ese pago.`, paso`Si es para otra cosa, ve a ${'Bolsillos'} y toca ${'Bolsillo nuevo'}.`]],
  ['Quiero saber en qué se me va la plata', [paso`En ${'Inicio'} toca lo que has gastado esta semana: ves cada día, en qué se fue y las semanas anteriores.`, paso`En ${'Gastos'} está todo el mes por categoría y uno por uno.`]],
  ['Quiero gastar menos en algo', [paso`En ${'Gastos'} toca la categoría y luego ${'Ponerle un tope'}: lo máximo que quieres gastar en eso al mes.`, paso`Su semáforo te dice cómo vas: ${'verde'}, vas bien; ${'amarillo'}, vas rápido; ${'rojo'}, te pasaste. También te avisa cuando estás anotando un gasto.`]],
  ['Saqué plata de un bolsillo para otra cosa', [paso`En ${'Bolsillos'} toca ${'Sacar'} y escoge ${'La gasté en otra cosa'}.`, paso`Sale de tu libre y el bolsillo te muestra cuánto le falta para completarse.`]],
  ['Un pago es «tanto menos esto y esto»', [paso`Toca el nombre del pago y luego ${'Descontarle algo'}.`, paso`Escribe cada descuento con su valor: la app hace la resta y te deja ver de dónde sale.`]],
  ['Quiero saber cómo queda mi próximo mes', [paso`Ve a ${'Próximo mes'}. Ya trae tus fijos, lo pendiente y lo que debes.`, paso`Cambia valores, quita o agrega cosas: no toca el mes que llevas.`, paso`Cuando te llegue el pago, toca ${'Empezar el mes nuevo'}.`]],
  ['No me cuadra con el banco', [paso`Ve a ${'Cuadrar con el banco'}, escribe lo que ves allá y toca ${'Comparar'}.`]],
  ['Me equivoqué', [paso`Toca ${'Deshacer'} en el aviso que sale abajo.`, paso`Si ya no está, toca el nombre de lo que anotaste para corregirlo o borrarlo.`]],
];
export function vistaAyuda() {
  return [
    volverA('Cómo se usa'),
    html`<section class="card"><p class="ayuda-txt">Busca lo que te pasó y mira qué hacer. El botón <b>Anotar</b> siempre está a la mano y te pregunta lo demás.</p></section>`,
    html`<section class="card casos">${CASOS.map(([pregunta, pasos]) => html`<details class="caso" data-plegable=${'a:' + pregunta}><summary>${pregunta}${icono('siguiente')}</summary><ol class="pasos">${pasos.map((p) => html`<li>${p}</li>`)}</ol></details>`)}</section>`,
  ];
}
