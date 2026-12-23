/* Pruebas de las cuentas. Se corren con: npm test */
import { beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { fijarHoy, finDeCiclo, siguienteDia, anteriorDia, aNumero, billeteDe, enBilletes, sumarDias } from '../js/util.js';
import { apilar } from '../js/billetes.js';
import * as M from '../js/modelo.js';
import * as V from '../js/movimientos.js';

/** Un mes sencillo: salario 2.000.000, arriendo 600.000, moto 200.000 y tarjeta con deuda. */
function ejemplo() {
  return M.normalizar({
    v: 3, mesActual: 'm1', diaCiclo: 30,
    meses: [{
      id: 'm1', nombre: 'Pago de noviembre', inicio: '2026-11-30', fin: '2026-12-29', gastos: [],
      items: [
        { id: 'sal', tipo: 'entra', nombre: 'Salario', valor: 2000000, hecho: true, fecha_hecho: '2026-11-30', orden: 1, fijoId: 'f1' },
        { id: 'tur', tipo: 'entra', nombre: 'Turnos', valor: 300000, orden: 2 },
        { id: 'arr', tipo: 'sale', nombre: 'Arriendo', valor: 600000, orden: 1, fijoId: 'f2' },
        { id: 'mot', tipo: 'sale', nombre: 'Moto (gasolina y aceite)', valor: 200000, orden: 2, fijoId: 'f3' },
        { id: 'tar', tipo: 'sale', nombre: 'Pagar la tarjeta', valor: 1, orden: 3, deudaId: 'tc', auto: 'saldo' },
      ],
    }],
    fijos: [
      { id: 'f1', tipo: 'entra', nombre: 'Salario', valor: 2000000, orden: 1 },
      { id: 'f2', tipo: 'sale', nombre: 'Arriendo', valor: 600000, orden: 2 },
      { id: 'f3', tipo: 'sale', nombre: 'Moto', valor: 200000, orden: 3 },
      { id: 'f4', tipo: 'sale', nombre: 'Ahorro', valor: 100000, orden: 4, metaId: 'fondo' },
      { id: 'f5', tipo: 'sale', nombre: 'Curso', valor: 50000, orden: 5, pausado: true },
    ],
    deudas: [{ id: 'tc', nombre: 'Tarjeta Visa', saldoInicial: 500000, fechaInicial: '2026-11-30', corte: 15, diaPago: 2, movs: [] }],
    metas: [{ id: 'fondo', nombre: 'Fondo', meta: 1000000, ahorradoInicial: 200000, movs: [] }],
  });
}
const it = (s, id) => M.itemDe(s, id);
const tot = (s) => M.totales(M.mesDe(s));
let s;
beforeEach(() => { fijarHoy('2026-12-20'); s = ejemplo(); V.sincronizar(s); });

describe('billetes', () => {
  const valores = [0, 50, 1999, 2000, 4999, 9000, 38500, 88999, 389000, 694100, 813130, 1899000, 12345678, ...Array.from({ length: 300 }, (_, i) => i * 7919)];
  test('los billetes y las monedas suman el valor completo', () => valores.forEach((v) => {
    const { grupos, monedas } = enBilletes(v);
    assert.equal(grupos.reduce((t, [n, c]) => t + n * 1000 * c, 0) + monedas, v);
    assert.ok(monedas < 2000);
  }));
  test('un gasto lleva el color del billete más grande que le cabe', () => {
    assert.deepEqual([500, 4999, 5000, 9999, 10000, 20000, 99999, 100000, 750000].map(billeteDe), [2, 2, 5, 5, 10, 20, 50, 100, 100]);
  });
  test('la pila cabe en la billetera, con los grandes atrás', () => valores.forEach((v) => [100, 196].forEach((espacio) => {
    const { billetes, alto } = apilar(v, espacio);
    assert.ok(alto <= Math.max(espacio, 6 * 21 + 10 * 2.5) + 0.01, v + ' mide ' + alto);
    assert.equal(new Set(billetes.map((b) => b.clave)).size, billetes.length);
    billetes.slice(1).forEach((b, i) => assert.ok(b.n <= billetes[i].n && b.y < billetes[i].y));
  })));
});

describe('tu semana', () => {
  // El mes va del lunes 30 nov al martes 29 dic. Hoy es domingo 20; libre: 1.000.000.
  const gasto = (valor, fecha) => V.gastar(s, { valor, categoria: 'Comida', fecha });
  const w = (dia) => M.tuSemana(M.mesDe(s), dia);
  test('va de lunes a domingo y no se sale del mes', () => {
    const de = (dia) => { const x = M.semanaDe(M.mesDe(s), dia); return [x.lunes, x.desde, x.hasta]; };
    assert.deepEqual(de('2026-12-20'), ['2026-12-14', '2026-12-14', '2026-12-20']);
    assert.deepEqual(de('2026-12-21'), ['2026-12-21', '2026-12-21', '2026-12-27']);
    assert.deepEqual(de('2026-12-28'), ['2026-12-28', '2026-12-28', '2026-12-29']);
    M.mesDe(s).inicio = '2026-12-02';
    assert.deepEqual(de('2026-12-02'), ['2026-11-30', '2026-12-02', '2026-12-06']);
    assert.deepEqual([de('2026-11-20'), de('2027-01-15')], [de('2026-12-02'), de('2026-12-29')]);
  });
  test('todas las semanas juntas suman lo gastado en el mes', () => {
    [['2026-11-28', 5000], ['2026-11-30', 10000], ['2026-12-06', 20000], ['2026-12-07', 40000], ['2026-12-20', 80000], ['2026-12-29', 160000], ['2027-01-02', 320000]].forEach(([f, v]) => gasto(v, f));
    const semanas = ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'].map((d) => w(d).gastado);
    assert.deepEqual(semanas, [35000, 40000, 80000, 0, 480000]);
    assert.equal(semanas.reduce((a, b) => a + b), tot(s).gastado);
  });
  test('te alcanza para tu libre repartido en lo que falta, y no se mueve con cada gasto', () => {
    // Del 14 al 29 son 16 días: 1.000.000 / 16 × 7.
    assert.equal(w().alcanza, 437500);
    gasto(100000, '2026-12-15');
    gasto(30000, '2026-12-20');
    assert.deepEqual([w().gastado, w().tenias, w().alcanza], [130000, 1000000, 437500]);
    // En las que siguen hay 9 días para lo que queda.
    assert.equal(w().despues, Math.floor(870000 / 9 * 7));
  });
  test('sube si te llega plata extra', () => {
    const antes = w().alcanza;
    V.recibir(s, V.agregarItem(s, 'entra', { nombre: 'Un turno', valor: 160000 }), { monto: 160000 });
    assert.equal(w().alcanza, antes + 70000);
  });
  test('en la última semana, o si ya no queda libre, no hay nada que repartir', () => {
    assert.equal(w('2026-12-28').alcanza, null);
    gasto(1200000, '2026-12-20');
    assert.equal(w().despues, null);
  });
});

describe('semáforos', () => {
  // El mes va del 30 nov al 29 dic: 30 días. El 20 dic faltan 10, un tercio del mes.
  const color = (gastado, hoy = '2026-12-20', tope = 100000) => M.semaforo(gastado, tope, M.mesDe(s), hoy).color;
  test('verde si te queda lo que deberías tener a estas alturas', () => {
    assert.deepEqual([0, 50000, 70000, 75000].map((v) => color(v)), ['verde', 'verde', 'verde', 'verde']);
    assert.deepEqual(M.semaforo(70000, 100000, M.mesDe(s)), { color: 'verde', tope: 100000, gastado: 70000, queda: 30000, dias: 30, faltan: 10 });
  });
  test('amarillo si a este paso no te alcanza, y rojo si te pasaste', () => {
    assert.deepEqual([76000, 99000, 100000, 100001].map((v) => color(v)), ['amarillo', 'amarillo', 'amarillo', 'rojo']);
  });
  test('siempre que sale amarillo, al mismo paso se acaba antes de fin de mes', () => {
    for (let d = 0; d < 30; d++) {
      const hoy = sumarDias('2026-11-30', d);
      for (let v = 0; v <= 100000; v += 2500) if (color(v, hoy) === 'amarillo') assert.ok(v / d >= 100000 / 30 || d === 0, hoy + ' ' + v);
    }
  });
  test('el primer día un gasto normal no lo prende, y al final alcanza con lo del día', () => {
    assert.equal(color(20000, '2026-11-30'), 'verde');
    assert.equal(color(40000, '2026-11-30'), 'amarillo');
    assert.equal(color(97000, '2026-12-29'), 'verde');
    assert.equal(color(99000, '2026-12-29'), 'amarillo');
  });
  test('cuando el mes ya terminó solo hay verde o rojo', () => {
    assert.deepEqual([color(100000, '2027-01-05'), color(100001, '2027-01-05')], ['verde', 'rojo']);
  });
  test('sin nada libre está en rojo', () => assert.equal(color(0, '2026-12-20', 0), 'rojo'));
  test('el del mes mira lo gastado de tu libre', () => {
    V.gastar(s, { valor: 100000, categoria: 'Comida' });
    const l = M.semaforoDelMes(M.mesDe(s));
    assert.deepEqual([l.gastado, l.tope, l.queda], [100000, tot(s).libreMes, tot(s).libre]);
  });
  test('cuenta lo gastado con el disponible, con bolsillos y con la tarjeta', () => {
    V.meter(s, it(s, 'mot'), 100000);
    V.ponerTope(s, 'Moto', 150000);
    V.gastar(s, { valor: 20000, categoria: 'Moto' });
    V.gastar(s, { valor: 30000, categoria: 'Moto', con: 'b:Moto' });
    V.gastar(s, { valor: 40000, categoria: 'Moto', con: 'd:tc' });
    V.gastar(s, { valor: 99000, categoria: 'Comida' });
    assert.deepEqual(M.semaforosDe(s).map((x) => [x.categoria, x.gastado, x.queda]), [['Moto', 90000, 60000]]);
  });
  test('primero salen los que necesitan atención', () => {
    ['Comida', 'Ropa', 'Salidas', 'Casa'].forEach((c, i) => { V.ponerTope(s, c, 100000); V.gastar(s, { valor: [10000, 120000, 90000, 20000][i], categoria: c }); });
    assert.deepEqual(M.semaforosDe(s).map((x) => x.categoria + ' ' + x.color), ['Ropa rojo', 'Salidas amarillo', 'Casa verde', 'Comida verde']);
  });
  test('el tope se cambia, se quita y sigue en el mes nuevo', () => {
    V.ponerTope(s, 'Comida', 200000);
    V.ponerTope(s, 'Ropa', 50000);
    V.ponerTope(s, 'Comida', 180000);
    V.ponerTope(s, 'Ropa', 0);
    V.gastar(s, { valor: 60000, categoria: 'Comida' });
    assert.equal(M.gastadoAntes(s, 'Comida'), null);
    V.empezarMes(s, { banco: tot(s).cuenta, inicio: '2026-12-30', fin: '2027-01-29' });
    assert.deepEqual(s.topes, { Comida: 180000 });
    assert.equal(M.semaforosDe(s)[0].gastado, 0);
    assert.deepEqual([M.gastadoAntes(s, 'Comida'), M.gastadoAntes(s, 'Ropa')], [60000, 0]);
    // El mes cerrado se queda con los topes que tenía.
    V.ponerTope(s, 'Comida', 10000);
    const viejo = s.meses[0];
    assert.deepEqual(M.semaforosDe(s, viejo, '2026-12-30', viejo.cierre.topes).map((x) => [x.tope, x.color]), [[180000, 'verde']]);
  });
  test('un respaldo sin topes, o con topes dañados, se abre bien', () => {
    delete s.topes;
    assert.deepEqual(M.normalizar(s).topes, {});
    s.topes = { Comida: '150000', Ropa: -5, Casa: 'x', Moto: 0 };
    assert.deepEqual(M.normalizar(s).topes, { Comida: 150000 });
    s.topes = [1, 2];
    assert.deepEqual(M.normalizar(s).topes, {});
  });
});

describe('fechas', () => {
  test('el ciclo va hasta el día antes del próximo pago', () => {
    assert.equal(finDeCiclo('2026-11-30'), '2026-12-29');
    assert.equal(finDeCiclo('2026-12-30'), '2027-01-29');
    assert.equal(finDeCiclo('2027-01-30'), '2027-02-27');
    assert.equal(finDeCiclo('2027-02-28', 30), '2027-03-29');
  });
  test('si el pago llega antes, el mes nuevo termina cuando siempre', () => {
    assert.equal(finDeCiclo('2026-12-24', 30), '2027-01-29');
    assert.equal(finDeCiclo('2027-01-02', 30), '2027-01-29');
  });
  test('día siguiente y anterior de cada mes', () => {
    assert.equal(siguienteDia(2, '2026-12-16'), '2027-01-02');
    assert.equal(siguienteDia(31, '2027-02-01'), '2027-02-28');
    assert.equal(anteriorDia(15, '2026-12-15'), '2026-12-15');
    assert.equal(anteriorDia(15, '2026-12-14'), '2026-11-15');
  });
  test('lee la plata como la escribas', () => { assert.equal(aNumero('$ 1.250.000'), 1250000); });
});

describe('disponible y libre', () => {
  test('pagar baja el disponible y no cambia el libre', () => {
    const antes = tot(s);
    V.pagar(s, it(s, 'arr'), { monto: 600000 });
    const t = tot(s);
    assert.equal(t.cuenta, antes.cuenta - 600000);
    assert.equal(t.libre, antes.libre);
    assert.ok(it(s, 'arr').hecho);
  });
  test('un gasto baja los dos', () => {
    const antes = tot(s);
    V.gastar(s, { valor: 30000, categoria: 'Comida' });
    assert.equal(tot(s).cuenta, antes.cuenta - 30000);
    assert.equal(tot(s).libre, antes.libre - 30000);
  });
  test('si costó menos de lo que esperabas, la diferencia queda libre', () => {
    const antes = tot(s).libre;
    V.pagar(s, it(s, 'arr'), { monto: 580000, completo: true });
    assert.equal(tot(s).libre, antes + 20000);
    assert.ok(it(s, 'arr').hecho);
  });
  test('si costó más, sale de tu libre', () => {
    const antes = tot(s).libre;
    V.pagar(s, it(s, 'arr'), { monto: 610000 });
    assert.equal(tot(s).libre, antes - 10000);
    assert.ok(it(s, 'arr').hecho);
  });
});

describe('bolsillos', () => {
  test('guardar en un bolsillo saca del disponible y no toca el libre', () => {
    const antes = tot(s);
    V.meter(s, it(s, 'mot'), 150000);
    const t = tot(s);
    assert.equal(t.cuenta, antes.cuenta - 150000);
    assert.equal(t.bolsillos, 150000);
    assert.equal(t.libre, antes.libre);
    assert.equal(M.bolsillosDe(M.mesDe(s))[0].nombre, 'Moto');
    assert.equal(M.porSepararDe(it(s, 'mot')), 50000);
  });
  test('sacar por partes deja lo que queda', () => {
    V.meter(s, it(s, 'mot'), 200000);
    V.pagar(s, it(s, 'mot'), { monto: 70000, fuente: 'bolsillo', nota: 'Aceite' });
    V.pagar(s, it(s, 'mot'), { monto: 36000, fuente: 'bolsillo', nota: 'Gasolina' });
    assert.equal(M.enBolsilloDe(it(s, 'mot')), 94000);
    assert.equal(it(s, 'mot').hecho, false);
  });
  test('pagar usa primero el bolsillo y lo demás sale del disponible', () => {
    V.meter(s, it(s, 'arr'), 400000);
    const antes = tot(s).cuenta;
    V.pagar(s, it(s, 'arr'), { monto: 600000 });
    assert.equal(tot(s).cuenta, antes - 200000);
    assert.equal(tot(s).bolsillos, 0);
  });
  test('desmarcar devuelve la plata al bolsillo de donde salió', () => {
    V.meter(s, it(s, 'arr'), 400000);
    const antes = tot(s);
    V.pagar(s, it(s, 'arr'), { monto: 600000 });
    V.desmarcar(it(s, 'arr'));
    assert.equal(tot(s).cuenta, antes.cuenta);
    assert.equal(tot(s).bolsillos, 400000);
  });
  test('pasar plata de un bolsillo a otro no cambia disponible ni libre', () => {
    V.meter(s, it(s, 'arr'), 300000);
    const antes = tot(s);
    V.meter(s, it(s, 'mot'), 1); // para que exista el bolsillo Moto
    V.pasarEntre(s, 'Arriendo', 'Moto', 100000);
    assert.equal(M.enBolsilloDe(it(s, 'arr')), 200000);
    assert.equal(M.enBolsilloDe(it(s, 'mot')), 100001);
    assert.equal(tot(s).cuenta, antes.cuenta - 1);
    assert.equal(tot(s).libre, antes.libre);
  });
  test('lo que sobra en un bolsillo queda apartado y no cuenta como libre', () => {
    const antes = tot(s);
    const r = V.meterEn(s, 'Viaje', 80000);
    assert.deepEqual(r, { cubierto: 0, apartado: 80000 });
    assert.equal(tot(s).libre, antes.libre - 80000);
    V.sacarDe(s, 'Viaje', 80000);
    assert.equal(tot(s).libre, antes.libre);
    assert.equal(M.bolsillosDe(M.mesDe(s)).length, 0);
  });
  test('plata prestada de un bolsillo: es un gasto y queda por reponer', () => {
    V.meter(s, it(s, 'arr'), 600000);
    const antes = tot(s);
    V.gastar(s, { valor: 30000, categoria: 'Comida', con: 'b:Arriendo', prestado: true });
    assert.equal(tot(s).cuenta, antes.cuenta);
    assert.equal(tot(s).libre, antes.libre - 30000);
    assert.equal(M.porSepararDe(it(s, 'arr')), 30000);
  });
  test('gasto con el bolsillo para lo que era no toca el libre', () => {
    V.meter(s, it(s, 'mot'), 200000);
    const antes = tot(s);
    V.gastar(s, { valor: 40000, categoria: 'Moto', nota: 'Tanqueada', con: 'b:Moto' });
    assert.equal(tot(s).libre, antes.libre);
    assert.equal(tot(s).bolsillos, 160000);
    assert.equal(M.gastosDe(s)[0].clase, 'bolsillo');
  });
});

describe('los bolsillos de la app son los del banco', () => {
  const bolsa = (n) => (M.bolsillosDe(M.mesDe(s)).find((b) => b.nombre === n) || { total: 0 }).total;
  test('si costó menos, lo que sobra sigue en el bolsillo', () => {
    V.meter(s, it(s, 'mot'), 200000);
    const antes = tot(s);
    V.pagar(s, it(s, 'mot'), { monto: 150000, completo: true });
    assert.equal(tot(s).cuenta, antes.cuenta);
    assert.equal(bolsa('Moto'), 50000);
    assert.equal(tot(s).libre, antes.libre); // sigue apartado: suma a tu libre cuando lo saques
    V.sacarDe(s, 'Moto', 50000);
    assert.equal(tot(s).libre, antes.libre + 50000);
  });
  test('si pagaste con otra plata, el bolsillo no se toca', () => {
    V.meter(s, it(s, 'arr'), 100000);
    const antes = tot(s);
    V.pagar(s, it(s, 'arr'), { monto: 600000, fuente: 'disponible' });
    assert.equal(tot(s).cuenta, antes.cuenta - 600000);
    assert.equal(bolsa('Arriendo'), 100000);
    V.desmarcar(it(s, 'arr'));
    V.sincronizar(s);
    assert.equal(tot(s).cuenta, antes.cuenta);
    assert.equal(bolsa('Arriendo'), 100000);
  });
  test('bajar el valor o quitar un pago no saca plata del bolsillo', () => {
    V.meter(s, it(s, 'mot'), 200000);
    const antes = tot(s).cuenta;
    V.editarItem(s, it(s, 'mot'), { valor: 120000 });
    assert.equal(tot(s).cuenta, antes);
    assert.equal(bolsa('Moto'), 200000);
    V.editarItem(s, it(s, 'mot'), { valor: 180000 });
    V.sincronizar(s); // lo apartado vuelve a cubrir el pago
    assert.equal(M.enBolsilloDe(it(s, 'mot')), 180000);
    V.quitarItem(s, 'mot');
    assert.equal(tot(s).cuenta, antes);
    assert.equal(bolsa('Moto'), 200000);
  });
  test('si la deuda baja, lo guardado para ella sigue en el bolsillo', () => {
    V.meter(s, it(s, 'tar'), 300000, 'Tarjeta');
    const antes = tot(s).cuenta;
    V.ajustarSaldo(s, M.deudaDe(s, 'tc'), 100000);
    assert.equal(tot(s).cuenta, antes);
    assert.equal(bolsa('Tarjeta'), 300000);
    V.ajustarSaldo(s, M.deudaDe(s, 'tc'), 500000);
    assert.equal(M.porSepararDe(it(s, 'tar')), 200000);
  });
  test('lo apartado cubre un pago nuevo del mismo bolsillo', () => {
    V.meterEn(s, 'Viaje', 80000);
    const antes = tot(s);
    V.agregarItem(s, 'sale', { nombre: 'Pasajes', valor: 300000, bolsilloNombre: 'Viaje' });
    V.sincronizar(s);
    assert.equal(bolsa('Viaje'), 80000);
    assert.equal(tot(s).cuenta, antes.cuenta);
    assert.equal(tot(s).libre, antes.libre - 220000);
  });
});

describe('entradas', () => {
  test('por partes y con una parte al bolsillo', () => {
    const antes = tot(s);
    V.recibir(s, it(s, 'tur'), { monto: 100000, destino: 'i:mot', guardar: 60000 });
    assert.equal(tot(s).cuenta, antes.cuenta + 40000);
    assert.equal(M.enBolsilloDe(it(s, 'mot')), 60000);
    assert.equal(M.porRecibirDe(it(s, 'tur')), 200000);
    assert.equal(tot(s).libre, antes.libre);
  });
  test('si llega más de lo esperado, sube el libre', () => {
    const antes = tot(s).libre;
    V.recibir(s, it(s, 'tur'), { monto: 350000 });
    assert.equal(tot(s).libre, antes + 50000);
    assert.ok(it(s, 'tur').hecho);
  });
  test('si no va a llegar más, baja el libre', () => {
    const antes = tot(s).libre;
    V.recibir(s, it(s, 'tur'), { monto: 250000, completo: true });
    assert.equal(tot(s).libre, antes - 50000);
  });
});

describe('tarjeta', () => {
  test('el pago «todo lo que debo» sigue el saldo', () => {
    assert.equal(it(s, 'tar').valor, 500000);
    V.gastar(s, { valor: 80000, categoria: 'Ropa', con: 'd:tc', fecha: '2026-12-20' });
    assert.equal(it(s, 'tar').valor, 580000);
    V.pagar(s, it(s, 'tar'), { monto: 200000 });
    V.sincronizar(s);
    assert.equal(M.restoDe(it(s, 'tar')), 380000);
    assert.equal(M.infoDeuda(s, M.deudaDe(s, 'tc')).saldo, 380000);
  });
  test('extracto: lo de antes del corte se paga primero y lo nuevo va al siguiente', () => {
    V.gastar(s, { valor: 90000, categoria: 'Ropa', con: 'd:tc', fecha: '2026-12-15' });
    V.gastar(s, { valor: 40000, categoria: 'Ropa', con: 'd:tc', fecha: '2026-12-16' });
    const e = M.infoDeuda(s, M.deudaDe(s, 'tc')).extracto;
    assert.equal(e.corte, '2026-12-15');
    assert.equal(e.porPagar, 590000);
    assert.equal(e.fechaPago, '2027-01-02');
    assert.equal(e.nuevas, 40000);
    assert.equal(e.fechaPagoNuevas, '2027-02-02');
    assert.equal(M.cuandoSePaga(M.deudaDe(s, 'tc'), '2026-12-16'), '2027-02-02');
  });
  test('lo que pagas después del corte baja el extracto', () => {
    V.pagar(s, it(s, 'tar'), { monto: 100000, fecha: '2026-12-18' });
    assert.equal(M.infoDeuda(s, M.deudaDe(s, 'tc')).extracto.porPagar, 400000);
  });
  test('una compra que te devuelven no infla tu libre', () => {
    s.meses[0].items = s.meses[0].items.filter((i) => i.id !== 'tar');
    const antes = tot(s).libre;
    V.gastar(s, { valor: 60000, categoria: 'Regalos', nota: 'Taza', con: 'd:tc', devuelve: { quien: 'Ana', valor: 20000 } });
    assert.equal(tot(s).libre, antes);
    assert.equal(tot(s).porRecibir, 320000);
    assert.equal(M.infoDeuda(s, M.deudaDe(s, 'tc')).saldo, 560000);
  });
  test('si borras la compra, ya no te la deben', () => {
    s.meses[0].items = s.meses[0].items.filter((i) => i.id !== 'tar');
    const antes = JSON.stringify([tot(s).libre, tot(s).porRecibir, M.mesDe(s).items.length]);
    V.gastar(s, { valor: 60000, categoria: 'Regalos', con: 'd:tc', devuelve: { quien: 'Ana', valor: 20000 } });
    V.gastar(s, { valor: 30000, categoria: 'Comida', con: 'd:tc', devuelve: { quien: 'Beto', valor: 30000 } });
    assert.equal(tot(s).porRecibir, 350000);
    V.borrarGasto(s, M.gastosDe(s).find((g) => g.categoria === 'Comida'));
    assert.equal(tot(s).porRecibir, 320000);
    assert.equal(M.mesDe(s).items.find((i) => i.acumula).valor, 20000);
    V.borrarGasto(s, M.gastosDe(s).find((g) => g.categoria === 'Regalos'));
    assert.equal(JSON.stringify([tot(s).libre, tot(s).porRecibir, M.mesDe(s).items.length]), antes);
  });
  test('suscripciones: avisa cuando toca y no repite', () => {
    const d = M.deudaDe(s, 'tc');
    d.cobros.push({ id: 'c1', nombre: 'Música', valor: 20000, dia: 18, desde: '2026-12-01', omitidos: [] });
    const [c] = M.cobrosPorConfirmar(s);
    assert.equal(c.fecha, '2026-12-18');
    V.cobrar(s, d, c.c, { fecha: c.fecha, valor: 21000 });
    assert.equal(M.cobrosPorConfirmar(s).length, 0);
    assert.equal(M.infoDeuda(s, d).saldo, 521000);
  });
});

describe('descuentos', () => {
  test('valor final = base − descuentos', () => {
    V.ponerDatos(s, it(s, 'arr'), { valor: 1000000, descuentos: [{ nombre: 'Gimnasio', valor: 55000 }, { nombre: 'Mercado', valor: 45000 }] });
    assert.equal(it(s, 'arr').valor, 900000);
    V.ponerDatos(s, it(s, 'arr'), { valor: 700000, descuentos: [] });
    assert.equal(it(s, 'arr').valor, 700000);
    assert.equal(it(s, 'arr').base, undefined);
  });
});

describe('corregir', () => {
  test('si bajas el valor a lo que ya pagaste, queda listo', () => {
    V.pagar(s, it(s, 'arr'), { monto: 400000, fecha: '2026-12-05' });
    V.editarItem(s, it(s, 'arr'), { valor: 400000 });
    assert.equal(it(s, 'arr').hecho, true);
    assert.equal(it(s, 'arr').fecha_hecho, '2026-12-05');
  });
  test('quitar una parte pagada la devuelve a donde estaba', () => {
    V.meter(s, it(s, 'arr'), 100000);
    const antes = tot(s);
    V.pagar(s, it(s, 'arr'), { monto: 250000 });
    [...it(s, 'arr').salidas].forEach((x) => V.quitarSalida(it(s, 'arr'), x.id));
    assert.deepEqual(tot(s), antes);
  });
});

describe('próximo mes', () => {
  test('el libre del plan es el mismo que queda al empezar el mes', () => {
    V.pagar(s, it(s, 'arr'), { monto: 600000 });
    V.meter(s, it(s, 'mot'), 200000);
    V.pagar(s, it(s, 'mot'), { monto: 50000, fuente: 'bolsillo' });
    V.meter(s, it(s, 'tar'), 120000);
    V.cambiarPlan(s, (p) => {
      p.valores.f3 = { valor: 110000 };
      p.extras.push({ id: 'x1', tipo: 'sale', nombre: 'Regalo', nota: '', valor: 70000 });
    });
    const plan = M.armarPlan(s);
    // 1.080.000 disponibles + 2.000.000 + 300.000 − 600.000 − 110.000 − 70.000 − (500.000 − 120.000) − 100.000
    assert.equal(plan.libre, 2120000);
    V.empezarMes(s, { banco: tot(s).cuenta, inicio: '2026-12-24', fin: plan.fin });
    const t = tot(s);
    assert.equal(t.libre, plan.libre);
    assert.equal(t.cuenta, 1080000);
    assert.equal(t.bolsillos, 270000);
    assert.equal(M.mesDe(s).fin, '2027-01-29');
    assert.equal(s.meses[0].fin, '2026-12-23');
    assert.equal(s.plan, null);
  });
  test('lo que ya pagaste de una deuda no se pierde al cambiar de mes', () => {
    V.pagar(s, it(s, 'tar'), { monto: 200000 });
    V.sincronizar(s);
    V.empezarMes(s, { banco: tot(s).cuenta, inicio: '2026-12-30', fin: '2027-01-29' });
    assert.equal(M.infoDeuda(s, M.deudaDe(s, 'tc')).saldo, 300000);
    const nuevo = M.mesDe(s).items.find((i) => i.deudaId === 'tc');
    assert.equal(nuevo.valor, 300000);
    assert.equal(nuevo.auto, 'saldo');
  });
  test('pagar, guardar o recibir lo que ya tenías pensado no cambia el plan', () => {
    const plan = M.armarPlan(s).libre;
    assert.equal(M.armarPlan(s).filas.find((f) => f.clave === 'p:arr').repetida, true);
    V.meter(s, it(s, 'arr'), 100000);
    assert.equal(M.armarPlan(s).libre, plan);
    V.pagar(s, it(s, 'arr'), { monto: 600000 });
    assert.equal(M.armarPlan(s).libre, plan);
    V.recibir(s, it(s, 'tur'), { monto: 300000 });
    assert.equal(M.armarPlan(s).libre, plan);
    V.pagar(s, it(s, 'tar'), { monto: 200000 });
    V.sincronizar(s);
    assert.equal(M.armarPlan(s).libre, plan);
  });
  test('si dejas por fuera un pago con bolsillo, su plata sigue apartada ahí', () => {
    V.meter(s, it(s, 'mot'), 200000);
    V.cambiarPlan(s, (p) => { p.pendientes.mot = false; });
    const plan = M.armarPlan(s);
    V.empezarMes(s, { banco: tot(s).cuenta, inicio: '2026-12-30', fin: '2027-01-29' });
    assert.equal(tot(s).libre, plan.libre);
    assert.equal(tot(s).bolsillos, 200000);
  });
  test('los bolsillos de una deuda siguen siendo los mismos del banco', () => {
    V.meter(s, it(s, 'tar'), 120000, 'Tarjeta');
    V.gastar(s, { valor: 90000, categoria: 'Mascotas', con: 'd:tc' });
    s.meses[0].items.push({ id: 'gat', tipo: 'sale', nombre: 'Alimento', valor: 80000, orden: 9, deudaId: 'tc', bolsillo: true, separado: 80000, bolsilloNombre: 'Gatos', salidas: [], llegadas: [] });
    V.sincronizar(s);
    const bolsas = () => Object.fromEntries(M.bolsillosDe(M.mesDe(s)).map((b) => [b.nombre, b.total]));
    const plan = M.armarPlan(s);
    assert.deepEqual(bolsas(), { Tarjeta: 120000, Gatos: 80000 });
    V.empezarMes(s, { banco: tot(s).cuenta, inicio: '2026-12-30', fin: '2027-01-29' });
    assert.deepEqual(bolsas(), { Tarjeta: 120000, Gatos: 80000 });
    assert.equal(tot(s).libre, plan.libre);
    assert.equal(M.infoDeuda(s, M.deudaDe(s, 'tc')).pendientes.reduce((t, i) => t + M.restoDe(i), 0), 590000);
  });
  test('la cuota de este mes y la del otro se cuentan aparte', () => {
    s.deudas.push({ id: 'cr', nombre: 'Crédito', clase: 'cuotas', saldoInicial: 900000, cuota: 100000, movs: [], cobros: [] });
    const antes = M.armarPlan(s).libre;
    const c = V.agregarItem(s, 'sale', { nombre: 'Cuota de diciembre', valor: 100000, destino: 'd:cr' });
    assert.equal(M.armarPlan(s).libre, antes - 100000);
    V.pagar(s, c, { monto: 100000 });
    assert.equal(M.armarPlan(s).libre, antes - 100000);
  });
  test('si el banco dice otra cosa al cerrar, la diferencia queda anotada', () => {
    const antes = M.armarPlan(s).libre;
    V.empezarMes(s, { banco: tot(s).cuenta - 45000, inicio: '2026-12-30', fin: '2027-01-29' });
    assert.equal(tot(s).libre, antes - 45000);
    assert.equal(s.meses[0].cierre.gastado, 45000);
  });
  test('al empezar se puede marcar de una vez el pago que llegó', () => {
    const plan = M.armarPlan(s);
    const queda = tot(s).cuenta;
    V.empezarMes(s, { banco: queda + 1950000, recibidos: [{ clave: 'f:f1', valor: 1950000 }], inicio: '2026-12-24', fin: '2027-01-29' });
    assert.equal(tot(s).cuenta, queda + 1950000);
    assert.equal(tot(s).libre, plan.libre - 50000); // llegaron 50.000 menos de lo esperado
    assert.equal(M.mesDe(s).items.find((i) => i.fijoId === 'f1').hecho, true);
  });
  test('también si lo que llegó era solo de ese mes', () => {
    V.cambiarPlan(s, (p) => { p.valores.f1 = { fuera: true }; p.extras.push({ id: 'x1', tipo: 'entra', nombre: 'Liquidación', nota: '', valor: 3000000 }); });
    const plan = M.armarPlan(s);
    V.empezarMes(s, { banco: tot(s).cuenta + 3000000, recibidos: [{ clave: 'x:x1', valor: 3000000 }], inicio: '2026-12-24', fin: '2027-01-29' });
    assert.equal(tot(s).libre, plan.libre);
    assert.equal(M.mesDe(s).items.find((i) => i.nombre === 'Liquidación').hecho, true);
  });
  test('si ya gastaste parte del pago nuevo, queda anotado en el mes nuevo', () => {
    const plan = M.armarPlan(s);
    const queda = tot(s).cuenta;
    V.empezarMes(s, { banco: 1900000, recibidos: [{ clave: 'f:f1', valor: 2000000 }], inicio: '2026-12-24', fin: '2027-01-29' });
    assert.equal(tot(s).cuenta, 1900000);
    assert.equal(tot(s).gastado, 100000);
    assert.equal(tot(s).libre, plan.libre - queda - 100000);
  });
  test('las deudas de cada clase se proponen distinto', () => {
    s.deudas.push({ id: 'cr', nombre: 'Crédito moto', clase: 'cuotas', saldoInicial: 900000, cuota: 100000, movs: [], cobros: [] }, { id: 'am', nombre: 'Un amigo', clase: 'otra', saldoInicial: 50000, cuota: 0, movs: [], cobros: [] });
    const modos = Object.fromEntries(M.armarPlan(s).filas.filter((f) => f.origen === 'deuda').map((f) => [f.ref.id, [f.modo, f.valor]]));
    assert.deepEqual(modos, { tc: ['todo', 500000], cr: ['otro', 100000], am: ['no', 0] });
  });
});

describe('cuadrar con el banco', () => {
  test('anota lo que falta en cada parte', () => {
    V.meter(s, it(s, 'mot'), 200000);
    const banco = { cuenta: tot(s).cuenta - 25000, bolsillos: { Moto: 164000 }, deudas: { tc: 512000 } };
    V.aplicarBanco(s, banco);
    assert.equal(tot(s).cuenta, banco.cuenta);
    assert.equal(tot(s).bolsillos, 164000);
    assert.equal(M.infoDeuda(s, M.deudaDe(s, 'tc')).saldo, 512000);
    assert.deepEqual(M.compararBanco(s, banco), []);
  });
  test('si lo del bolsillo volvió al disponible, no es un gasto', () => {
    V.meter(s, it(s, 'mot'), 200000);
    const libre = tot(s).libre;
    const banco = { cuenta: tot(s).cuenta + 50000, bolsillos: { Moto: 150000 } };
    V.aplicarBanco(s, banco, { Moto: true });
    assert.equal(tot(s).cuenta, banco.cuenta);
    assert.equal(tot(s).libre, libre);
  });
  test('la deuda queda como dice el banco aunque el bolsillo haya abonado', () => {
    V.meter(s, it(s, 'tar'), 100000, 'Tarjeta');
    V.aplicarBanco(s, { bolsillos: { Tarjeta: 70000 }, deudas: { tc: 500000 } });
    assert.equal(M.infoDeuda(s, M.deudaDe(s, 'tc')).saldo, 500000);
  });
  test('da pistas cuando la diferencia coincide con un pago', () => {
    assert.match(M.pistasDe(s, -600000)[0], /Arriendo/);
    assert.match(M.pistasDe(s, 300000)[0], /Turnos/);
  });
});

describe('metas', () => {
  test('lo guardado en un bolsillo para la meta cuenta', () => {
    const a = V.agregarItem(s, 'sale', { nombre: 'Ahorro', valor: 100000, destino: 'm:fondo' });
    assert.equal(M.infoMeta(s, s.metas[0]).ahorrado, 200000);
    V.meter(s, a, 60000);
    assert.equal(M.infoMeta(s, s.metas[0]).ahorrado, 260000);
  });
  test('sacar de la meta hacia el disponible', () => {
    const antes = tot(s);
    V.sacarDeMeta(s, s.metas[0], { valor: 50000, aDisponible: true });
    assert.equal(M.infoMeta(s, s.metas[0]).ahorrado, 150000);
    assert.equal(tot(s).cuenta, antes.cuenta + 50000);
  });
});

describe('respaldos', () => {
  test('lee su propio respaldo sin perder nada', () => {
    const vuelta = M.desdeRespaldo(JSON.parse(JSON.stringify(M.aRespaldo(s, 1))));
    assert.deepEqual(vuelta, s);
  });
  test('rechaza archivos que no son de la app', () => {
    assert.equal(M.desdeRespaldo({ app: 'otra' }), null);
    assert.equal(M.desdeRespaldo(null), null);
    assert.equal(M.desdeRespaldo({ app: 'mi-plata', v: 3, state: { meses: [] } }), null);
  });
  test('lee respaldos de la primera versión', () => {
    const v2 = {
      app: 'mi-plata', v: 2, state: {
        mes: { id: 'x', nombre: 'Noviembre', inicio: '2026-11-30', fin: '2026-12-29' },
        items: [{ id: 'e1', tipo: 'entra', nombre: 'Salario', valor: 100, hecho: true }, { id: 't1', tipo: 'sale', grupo: 'tarjeta', nombre: 'Tarjeta', valor: 40 }],
        tarjeta: { deuda: 40 }, fondo: { meta: 500, en_bolsillo: 20 }, gastos: [],
      },
    };
    const r = M.desdeRespaldo(v2);
    assert.equal(r.deudas[0].clase, 'tarjeta');
    assert.equal(r.metas[0].ahorradoInicial, 20);
    assert.equal(r.meses[0].items[1].deudaId, 'tarjeta');
  });
});
