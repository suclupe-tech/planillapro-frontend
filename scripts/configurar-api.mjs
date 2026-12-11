// Usado por Render al compilar: escribe en environment.ts la URL del backend tomada de API_URL.
// Sin API_URL no cambia nada (sigue apuntando a localhost).
import { readFileSync, writeFileSync } from 'node:fs';

const apiUrl = process.env.API_URL;
const archivo = 'src/environments/environment.ts';

if (!apiUrl) {
  console.log('API_URL no definida: se mantiene', archivo);
  process.exit(0);
}
if (!/^https?:\/\/[^\s'"]+\/api$/.test(apiUrl)) {
  console.error(`API_URL debe ser algo como https://planillapro-api.onrender.com/api (recibido: ${apiUrl})`);
  process.exit(1);
}

const original = readFileSync(archivo, 'utf8');
const nuevo = original.replace(/apiUrl:\s*'[^']*'/, `apiUrl: '${apiUrl}'`);
writeFileSync(archivo, nuevo);
console.log('apiUrl =', apiUrl);
