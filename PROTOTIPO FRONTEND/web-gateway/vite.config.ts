import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig(({ mode }) => {
  const { API_LOCAL_PORT = '8082' } = loadEnv(mode, process.cwd(), 'API_LOCAL_');
  const proxy = { '/api/v1': 'http://127.0.0.1:' + Number(API_LOCAL_PORT) };
  return {
    plugins: [react()],
    server: {
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/odooSnapshot.json'] },
      proxy,
    },
    preview: { proxy },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            query: ['@tanstack/react-query', 'axios', 'zustand'],
            recharts: ['recharts'],
            maplibre: ['maplibre-gl'],
            deckgl: ['@deck.gl/core', '@deck.gl/layers', '@deck.gl/aggregation-layers', '@deck.gl/mapbox'],
          },
        },
      },
    },
  };
});
