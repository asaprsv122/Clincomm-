import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // base: './' is critical for:
  //   - Electron (loads via file:// protocol)
  //   - Standalone index.html on USB drive (same reason)
  // It makes asset URLs relative instead of absolute.
  base: './',
  build: {
    outDir: 'dist',
    sourcemap: false,
    // Chunk large deps separately so browsers cache them
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'recharts': ['recharts'],
          'lucide': ['lucide-react'],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true, // allow access from other devices on LAN for testing
  },
});
