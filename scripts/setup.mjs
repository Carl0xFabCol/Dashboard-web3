// Prepara el entorno: crea .env a partir de .env.example si no existe.
import { existsSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = join(root, '.env');
if (existsSync(env)) {
  console.log('✔ .env ya existe, no se toca.');
} else {
  copyFileSync(join(root, '.env.example'), env);
  console.log('✔ Creado .env desde .env.example. Edítalo para añadir tus claves.');
}
const [major] = process.versions.node.split('.').map(Number);
if (major < 20) {
  console.error(`✖ Necesitas Node.js 20 o superior (tienes ${process.versions.node}).`);
  process.exit(1);
}
