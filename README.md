# Mi plata

[![Pruebas](https://github.com/juan-roserodev/mi-plata/actions/workflows/pruebas.yml/badge.svg)](https://github.com/juan-roserodev/mi-plata/actions/workflows/pruebas.yml)

App web para organizar la plata del mes: lo que entra, lo que pagas, lo que gastas, tus bolsillos, tus deudas y tus metas de ahorro. Se instala en el celular como una app (PWA) y funciona sin internet.

**Úsala aquí:** https://juan-roserodev.github.io/mi-plata/ (hay un ejemplo con datos inventados para mirarla sin llenar nada)

![Cuatro pantallas de Mi plata: Inicio, Gastos, Bolsillos y Tarjeta](docs/pantallas.png)

## Qué hace

- **La plata se ve como plata.** Lo que queda libre es una billetera con billetes: gastas y salen, te llega plata y entran. Si falta para cubrir el mes, los billetes salen punteados.
- **Un inicio que cabe en la pantalla:** cuánto queda libre, lo gastado en la semana, los botones para anotar y el mes en cuatro números. El detalle está en cada sección.
- **Tu semana:** qué días gastaste, en qué y por qué, y para cuánto te alcanza por semana. Es una referencia, no un límite: no se mueve con cada gasto y sube si llega plata extra.
- **Semáforos.** Uno para todo el mes y uno por cada categoría con tope: verde, vas bien; amarillo, a este paso no te alcanza para todo el mes; rojo, te pasaste. También avisa mientras anotas un gasto.
- **Disponible y libre, siempre a la vista.** *Disponible* es lo que hay en la cuenta. *Libre* es lo que queda después de recibir lo que falta y pagar todo. Se tocan y muestran la cuenta línea por línea.
- **Anotar en dos toques:** gasté, pagué, me llegó o moví un bolsillo. Todo se puede deshacer.
- **Gastos** con categorías, motivos rápidos y con qué se pagó (disponible, un bolsillo o la tarjeta). Cada gasto es un billete: el color dice de qué tamaño fue. Si alguien va a devolver esa plata, queda anotada como entrada.
- **Pagos y entradas** completos o por partes, con descuentos («1.000.000 menos el gimnasio») y pagos que siguen el saldo de una deuda.
- **Bolsillos** como los del banco: meter, sacar, pasar de uno a otro y abrir uno nuevo.
- **Tarjeta de crédito** con extracto según el día de corte, compras que quedan para el siguiente, fecha de pago y suscripciones que se cobran solas.
- **Próximo mes:** cuánto va a quedar libre antes de que llegue el pago. Se ajusta sin tocar el mes actual y se carga con un toque.
- **Cuadrar con el banco:** se escribe lo que dice el banco y la app explica y anota la diferencia.
- **Metas, fechas e historial** de los meses anteriores.
- **Copias:** en un archivo (se puede enviar por WhatsApp o Drive) y automática en la nube con la cuenta de Google.

## Cómo está hecha

- HTML, CSS y JavaScript con módulos ES. Sin frameworks y sin paso de compilación: lo que está en el repositorio es lo que se publica.
- PWA: `manifest.webmanifest` y un service worker (`sw.js`) que guarda la app completa para abrirla sin internet y la actualiza en segundo plano.
- Los datos viven en el `localStorage` del dispositivo. La nube es opcional: Firebase Authentication y Cloud Firestore, y la librería solo se descarga si se usa.
- Pensada primero para celular, con modo claro y oscuro automático.

## Estructura

```
index.html             Encabezado, pestañas y contenedores
css/estilos.css        Estilos: billetes, cuero, jean y los colores en variables CSS
js/app.js              Arranque, navegación y la billetera
js/billetes.js         La plata dibujada: la pila, los fajos y los bolsillos de jean
js/semaforos.js        Los semáforos y lo que dice cada color
js/modelo.js           Las cuentas: solo leen el estado
js/movimientos.js      Los cambios: pagar, gastar, mover bolsillos, empezar mes…
js/estado.js           Guardar, cargar y deshacer
js/nube.js             Copia automática y sincronización entre dispositivos
js/vistas/             Las pantallas
js/hojas/              Los formularios que suben desde abajo
js/dom.js              Plantillas HTML seguras y campos
firestore.rules        Cada cuenta solo puede leer y escribir lo suyo
pruebas/               Pruebas de las cuentas y de los archivos
sw.js                  Service worker
```

## Correrla en tu PC

Cualquier servidor estático sirve:

```bash
python -m http.server 8080
```

y abres http://localhost:8080

Las pruebas necesitan Node 20 o más reciente y no instalan nada:

```bash
npm test
```

GitHub Actions las corre en cada cambio.

## Publicar una versión nueva

Sube el número de `VERSION` en `sw.js` y en `js/app.js` (tienen que ser iguales; `npm test` lo revisa). Quien ya tenga la app instalada la recibe sola la próxima vez que la abra.

Si cambias el ícono, ponle otro nombre al archivo: Chrome solo nota que cambió si la dirección es distinta.

## Activar la nube

1. Crea un proyecto en la [consola de Firebase](https://console.firebase.google.com) y registra una app web.
2. En **Authentication**, activa el proveedor de Google y agrega el dominio donde publicas la app en *Authorized domains*.
3. En **Firestore Database**, crea la base de datos y pega las reglas de `firestore.rules`.
4. Copia la configuración de la app web en `js/config.js` y publica una versión nueva.

Los valores de `js/config.js` son públicos por diseño; lo que protege los datos son las reglas.

## Licencias de terceros

- Letra [Archivo](https://github.com/Omnibus-Type/Archivo) (SIL Open Font License, en `fonts/OFL.txt`), recortada a los pesos que usa la app.
- Íconos de [Lucide](https://lucide.dev) (ISC).
- [Firebase JS SDK](https://github.com/firebase/firebase-js-sdk) (Apache 2.0), empaquetado en `js/vendor/firebase.js`.
