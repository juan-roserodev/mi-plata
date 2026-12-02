# Mi plata

App web para organizar la plata del mes: lo que entra, lo que pagas, lo que gastas, tus deudas y tus metas de ahorro. Se instala en el celular como una app (PWA), funciona sin internet y los datos se quedan solo en tu dispositivo.

**Úsala aquí:** https://juan-roserodev.github.io/mi-plata/

## Qué hace

- **Siempre a la vista** cuánto tienes **en tu cuenta** y cuánto tienes **libre para gastar**. Los dos cambian al instante cuando marcas algo, con un aviso que dice qué pasó y la opción de deshacer.
- **Pagos y entradas del mes:** tocas «Pagué» o «Me llegó» y todo se recalcula. Puedes cambiar valores, agregar o quitar.
- **Gastos** del libre por categoría, con cuánto puedes gastar por semana para que te alcance.
- **Deudas** con cuota, día de pago e interés. Bajan solas cuando marcas un pago que abona a ellas, y puedes registrar compras nuevas.
- **Metas de ahorro** con lo ahorrado, lo que te van a dar y lo que falta.
- **Mes nuevo:** carga tus pagos fijos, pasa lo que quedó pendiente y guarda el mes anterior en el **historial**.
- **¿Cuadra con tu banco?:** comparas con el saldo de tu app del banco y te dice qué puede faltar por marcar.
- **Respaldo:** descargas tus datos en un archivo y los cargas en otro dispositivo.

## Cómo está hecha

- HTML, CSS y JavaScript, sin frameworks ni dependencias.
- PWA: `manifest.webmanifest` y un service worker (`sw.js`) para instalarla y usarla sin internet.
- Los datos se guardan en el `localStorage` del navegador. No hay servidor ni cuentas: nada sale del dispositivo.
- Diseño pensado primero para celular, con modo claro y oscuro automático.

## Estructura

```
index.html             Pantallas de la app
css/estilos.css        Estilos y colores (variables CSS, modo oscuro)
js/app.js              Lógica: datos, cálculos, acciones y pantalla
sw.js                  Service worker (funciona sin internet)
manifest.webmanifest   Nombre, íconos y colores para instalarla
icons/                 Íconos de la app
```

## Correrla en tu PC

Cualquier servidor estático sirve. Por ejemplo:

```bash
python -m http.server 8080
```

y abres http://localhost:8080
