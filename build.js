import { copyFileSync } from 'node:fs';
for (const file of ['api.php', 'db.php', 'backups.php', 'auth.php'])
  copyFileSync('backend/' + file, 'dist/' + file);
