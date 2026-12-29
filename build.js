import { copyFileSync } from 'node:fs';
for (const file of ['api.php', 'db.php']) copyFileSync('backend/' + file, 'dist/' + file);
