/* Mi plata — instalarla como app en el celular o el PC. */
import { aviso } from './avisos.js';

let invitacion = null;
const pintar = () => document.dispatchEvent(new CustomEvent('pintar'));
export const instalada = () => matchMedia('(display-mode: standalone)').matches || !!navigator.standalone;
export const instalable = () => !!invitacion && !instalada();

export function prepararInstalacion() {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invitacion = e; pintar(); });
  window.addEventListener('appinstalled', () => { invitacion = null; aviso('Mi plata quedó instalada', 'Búscala entre tus apps.'); pintar(); });
}
export async function instalar() {
  if (!invitacion) return;
  invitacion.prompt();
  try { await invitacion.userChoice; } catch (e) { /* cerró la ventana */ }
  invitacion = null;
  pintar();
}
