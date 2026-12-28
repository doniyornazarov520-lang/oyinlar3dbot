import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ base: './', plugins: [react()], build: { rollupOptions: { input: ['index.html', 'bunker.html'] }, chunkSizeWarningLimit: 1500 } });
