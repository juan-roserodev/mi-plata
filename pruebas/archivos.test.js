/* Revisa que la app quede completa sin internet y que no falte ningún archivo ni ícono. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (a) => readFileSync(join(raiz, a), 'utf8');
const dentro = (d) => readdirSync(join(raiz, d), { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? dentro(join(d, x.name)) : [relative(raiz, join(raiz, d, x.name)).replaceAll('\\', '/')]));
const js = dentro('js').filter((a) => !a.startsWith('js/vendor/'));
const sw = leer('sw.js');
const guardados = [...sw.slice(sw.indexOf('const ARCHIVOS'), sw.indexOf('];')).matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]);

test('sw.js guarda todos los archivos de la app, y ninguno de más', () => {
  const esperados = ['index.html', 'manifest.webmanifest', ...js, ...dentro('css'), ...dentro('fonts').filter((a) => a.endsWith('.woff2')), ...dentro('icons')];
  assert.deepEqual([...guardados].sort(), esperados.sort());
});
test('sw.js y app.js dicen la misma versión', () => {
  const version = (a) => leer(a).match(/const VERSION = '([^']+)'/)[1];
  assert.equal(version('sw.js'), version('js/app.js'));
});
test('todos los import apuntan a un archivo que existe', () => {
  js.forEach((a) => [...leer(a).matchAll(/(?:from|import\()\s*'(\.[^']+)'/g)].forEach(([, ruta]) => {
    assert.ok(existsSync(join(raiz, dirname(a), ruta)), a + ' importa ' + ruta);
  }));
});
test('todos los íconos que se usan existen', () => {
  const hay = new Set([...leer('js/iconos.js').matchAll(/^\s+'?([\w-]+)'?:/gm)].map((m) => m[1]));
  js.filter((a) => a !== 'js/iconos.js').forEach((a) => [...leer(a).matchAll(/icono(?:: |\()'([\w-]+)'/g)].forEach(([, n]) => assert.ok(hay.has(n), a + ' usa el ícono «' + n + '»')));
});
