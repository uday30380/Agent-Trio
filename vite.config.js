import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('react-dom') || id.includes('react-router') || id.includes('scheduler') || /[\\/]react[\\/]/.test(id)) {
            return 'vendor-react';
          }
          if (id.includes('@firebase/firestore') || id.includes('firebase/firestore')) {
            return 'vendor-fb-db';
          }
          if (id.includes('@firebase/auth') || id.includes('firebase/auth')) {
            return 'vendor-fb-auth';
          }
          if (id.includes('@firebase/ai') || id.includes('firebase/ai')) {
            return 'vendor-fb-ai';
          }
          if (id.includes('firebase')) {
            return 'vendor-fb-core';
          }
          if (id.includes('three')) {
            return 'vendor-three';
          }
          if (id.includes('recharts') || id.includes('d3-')) {
            return 'vendor-charts';
          }
          if (id.includes('jspdf')) {
            return 'vendor-jspdf';
          }
          if (id.includes('html2canvas')) {
            return 'vendor-html2canvas';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['./src/testSetup.js'],
  },
});
