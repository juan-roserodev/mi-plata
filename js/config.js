/* Mi plata — configuración de la nube (Firebase).
   Estos valores son públicos: viajan al navegador de cualquiera que abra la app. Lo que protege los
   datos son las reglas de firestore.rules: cada cuenta de Google solo puede leer y escribir lo suyo.
   Con null, la app funciona igual pero guarda únicamente en el dispositivo. */
export const FIREBASE = null;
