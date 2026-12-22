// Quita el fondo de las fotos que todavía no tienen su png. Lo llama recortes.py.
// uso: node quita-fondo.mjs carpeta   (lee carpeta/fotos/*.jpg y escribe carpeta/png/*.png)
import { removeBackground } from '@imgly/background-removal-node';
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2], fotos = path.join(dir, 'fotos'), png = path.join(dir, 'png');
fs.mkdirSync(png, { recursive: true });
for (const f of fs.readdirSync(fotos).filter(f => f.endsWith('.jpg'))) {
  const sale = path.join(png, f.replace('.jpg', '.png'));
  if (fs.existsSync(sale)) continue;
  try {
    const foto = new Blob([fs.readFileSync(path.join(fotos, f))], { type: 'image/jpeg' });
    const listo = await removeBackground(foto, { model: 'medium', output: { format: 'image/png' } });
    fs.writeFileSync(sale, Buffer.from(await listo.arrayBuffer()));
    console.log('sin fondo', f);
  } catch (error) { console.log('FALLA', f, error.message); }
}
