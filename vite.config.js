import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  optimizeDeps: { include: ['exceljs'] },
  server: {
    host: '127.0.0.1',
    proxy: { '/api.php': 'http://127.0.0.1:8096' },
    fs: {
      deny: ['**/backend/**', '**/.env*', '**/.git/**', '**/*.sql', '**/*.sql.gz', '**/dist/*.php'],
    },
  },
});
