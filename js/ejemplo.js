/* Mi plata — un mes de ejemplo, para probar la app sin escribir nada. Los datos son inventados. */
import { diaDe, finDeCiclo, hoyISO, nombreDeMes, sumarDias } from './util.js';

export function estadoEjemplo() {
  const hoy = hoyISO();
  const hace = (n) => sumarDias(hoy, -n);
  const inicio = hace(13);
  const item = (id, tipo, nombre, valor, mas = {}) => ({ id, tipo, nombre, valor, nota: '', ...mas });
  const pagado = (dias) => ({ hecho: true, fecha_hecho: hace(dias) });
  return {
    v: 3, ejemplo: true, mesActual: 'e1', diaCiclo: diaDe(inicio),
    meses: [{
      id: 'e1', nombre: nombreDeMes(inicio), inicio, fin: finDeCiclo(inicio), cerrado: false,
      items: [
        item('e-sal', 'entra', 'Salario', 2600000, { orden: 1, fijoId: 'ef1', ...pagado(13) }),
        item('e-hno', 'entra', 'Mi hermana: su parte del regalo', 45000, { orden: 2 }),
        item('e-tur', 'entra', 'Turnos del fin de semana', 180000, { orden: 3, llegadas: [{ id: 'l1', fecha: hace(4), valor: 80000 }] }),
        item('e-arr', 'sale', 'Arriendo', 750000, { orden: 1, fijoId: 'ef2', ...pagado(12) }),
        item('e-int', 'sale', 'Internet y celular', 110000, { orden: 2, fijoId: 'ef3', ...pagado(9) }),
        item('e-mam', 'sale', 'Para mi mamá', 340000, { orden: 3, fijoId: 'ef4', base: 400000, descuentos: [{ id: 'd1', nombre: 'Gimnasio', valor: 60000 }] }),
        item('e-mot', 'sale', 'Moto', 160000, { orden: 4, fijoId: 'ef5', bolsillo: true, separado: 160000, bolsilloNombre: 'Moto', salidas: [{ id: 's1', fecha: hace(8), valor: 32000, nota: 'Tanqueada', deBolsillo: true, categoria: 'Moto' }] }),
        item('e-tc', 'sale', 'Tarjeta de crédito', 420000, { orden: 5, deudaId: 'e-d1', auto: 'saldo', bolsillo: true, separado: 200000, bolsilloNombre: 'Tarjeta' }),
        item('e-aho', 'sale', 'Ahorro del mes', 150000, { orden: 6, fijoId: 'ef6', metaId: 'e-m1' }),
      ],
      gastos: [
        { id: 'g1', fecha: hoy, categoria: 'Comida', nota: 'Almuerzo', valor: 18000, creado: 9 },
        { id: 'g2', fecha: hace(1), categoria: 'Transporte', nota: 'Bus', valor: 6400, creado: 8 },
        { id: 'g3', fecha: hace(2), categoria: 'Domicilios', nota: 'Pizza', valor: 42000, creado: 7 },
        { id: 'g4', fecha: hace(4), categoria: 'Mecato', nota: 'Helado', valor: 9500, creado: 6 },
        { id: 'g5', fecha: hace(6), categoria: 'Salidas', nota: 'Cine', valor: 38000, creado: 5 },
        { id: 'g6', fecha: hace(9), categoria: 'Comida', nota: 'Mercado', valor: 87000, creado: 4 },
      ],
    }],
    fijos: [
      item('ef1', 'entra', 'Salario', 2600000, { orden: 1 }),
      item('ef2', 'sale', 'Arriendo', 750000, { orden: 2 }),
      item('ef3', 'sale', 'Internet y celular', 110000, { orden: 3 }),
      item('ef4', 'sale', 'Para mi mamá', 340000, { orden: 4, base: 400000, descuentos: [{ id: 'd1', nombre: 'Gimnasio', valor: 60000 }] }),
      item('ef5', 'sale', 'Moto', 160000, { orden: 5 }),
      item('ef6', 'sale', 'Ahorro del mes', 150000, { orden: 6, metaId: 'e-m1' }),
    ],
    deudas: [{
      id: 'e-d1', nombre: 'Tarjeta de crédito', clase: 'tarjeta', saldoInicial: 260000, fechaInicial: hace(40), corte: diaDe(hace(5)), diaPago: diaDe(sumarDias(hoy, 9)), cuota: 0, tasa: 0,
      movs: [
        { id: 'm1', fecha: hace(8), tipo: 'cargo', valor: 60000, nota: 'Gimnasio', categoria: 'Suscripciones', creado: 1 },
        { id: 'm2', fecha: hace(2), tipo: 'cargo', valor: 100000, nota: 'Zapatos', categoria: 'Ropa', creado: 2 },
      ],
      cobros: [{ id: 'c1', nombre: 'Gimnasio', valor: 60000, dia: diaDe(hace(8)), desde: hoy, omitidos: [] }],
    }],
    metas: [{ id: 'e-m1', nombre: 'Fondo de emergencia', meta: 3000000, ahorradoInicial: 900000, porRecibir: 0, movs: [] }],
    fechas: [{ id: 'f1', fecha: sumarDias(hoy, 12), que: 'Matrícula del curso', valor: 120000 }],
    topes: { Comida: 170000, Domicilios: 40000, Salidas: 120000, Mecato: 40000, Ropa: 200000 },
  };
}
