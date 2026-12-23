/* Mi plata — configuración de la nube (Firebase).
   Estos valores son públicos: viajan al navegador de cualquiera que abra la app. Lo que protege los
   datos son las reglas de firestore.rules: cada cuenta de Google solo puede leer y escribir lo suyo.
   Con null, la app funciona igual pero guarda únicamente en el dispositivo. */
export const FIREBASE = {
  apiKey: 'AIzaSyCiTtZhG7M1M1JuZAZmMtcX2X23bsjRvpI',
  authDomain: 'mi-plata-f9f78.firebaseapp.com',
  projectId: 'mi-plata-f9f78',
  appId: '1:346846009140:web:733ddc0c0ed847db0eb761',
};
