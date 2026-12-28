// Strona główna i ekran bota na żywo (/live) to Kaelia Investments (web/invest). Dawna aplikacja zostaje jako workspace.html:
// vercel.json kieruje na nią /app, /login i resztę ścieżek, a API i /embed działają bez zmian.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dist = path.join(web, 'dist');
fs.renameSync(path.join(dist, 'index.html'), path.join(dist, 'workspace.html'));
fs.cpSync(path.join(web, 'invest'), dist, { recursive: true });
