import { copyFileSync } from 'node:fs';
for (const file of ['api.php', 'db.php', 'backups.php', 'auth.php', 'barcodes.php', 'recycle.php'])
  copyFileSync('backend/' + file, 'dist/' + file);
