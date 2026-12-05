import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    modulePreload: false,
    // Extension pages load from disk, so one large file costs nothing.
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      input: { panel: 'panel.html', setup: 'setup.html', background: 'src/background.js' },
      output: {
        entryFileNames: (chunk) => (chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js')
      }
    }
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './test/setup.js',
    include: ['test/**/*.test.{js,jsx}']
  }
});
