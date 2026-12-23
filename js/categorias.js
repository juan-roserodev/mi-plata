/* Mi plata — en qué se gasta. Cada categoría trae su ícono y motivos para no tener que escribir. */
export const CATEGORIAS = [
  { nombre: 'Comida', icono: 'comida', motivos: ['Almuerzo', 'Desayuno', 'Cena', 'Gaseosa', 'Mercado'] },
  { nombre: 'Domicilios', icono: 'domicilio', motivos: ['Pizza', 'Hamburguesa', 'Salchipapa', 'Pollo'] },
  { nombre: 'Mecato', icono: 'mecato', motivos: ['Helado', 'Dulces', 'Papas', 'Tienda'] },
  { nombre: 'Salidas', icono: 'salida', motivos: ['Cine', 'Restaurante', 'Paseo', 'Con mi pareja'] },
  { nombre: 'Transporte', icono: 'transporte', motivos: ['Bus', 'Taxi o app', 'Parqueadero', 'Peaje'] },
  { nombre: 'Moto', icono: 'moto', motivos: ['Gasolina', 'Lavada', 'Aceite', 'Taller', 'Repuesto'] },
  { nombre: 'Ropa', icono: 'ropa', motivos: ['Camisa', 'Pantalón', 'Zapatos', 'Accesorios'] },
  { nombre: 'Regalos', icono: 'regalo', motivos: ['Navidad', 'Cumpleaños', 'Detalle'] },
  { nombre: 'Casa', icono: 'casa', motivos: ['Aseo', 'Servicios', 'Arreglo'] },
  { nombre: 'Mascotas', icono: 'mascota', motivos: ['Alimento', 'Arena', 'Veterinario'] },
  { nombre: 'Salud', icono: 'salud', motivos: ['Droguería', 'Cita médica', 'Gimnasio'] },
  { nombre: 'Peluquería', icono: 'peluqueria', motivos: ['Corte', 'Barba'] },
  { nombre: 'Diversión', icono: 'entretenimiento', motivos: ['Videojuego', 'Película', 'Libro', 'Suscripción'] },
  { nombre: 'Estudio', icono: 'estudio', motivos: ['Curso', 'Copias', 'Útiles'] },
  { nombre: 'Imprevistos', icono: 'imprevisto', motivos: ['Emergencia', 'Reparación', 'Multa'] },
  { nombre: 'Otro', icono: 'otro', motivos: [] },
];
const EXTRA = { Suscripciones: 'suscripcion', Tarjeta: 'tarjeta' };
export const iconoCategoria = (nombre) => (CATEGORIAS.find((c) => c.nombre === nombre) || {}).icono || EXTRA[nombre] || 'otro';
