import react from '@vitejs/plugin-react';
import tailwindcss from 'tailwindcss';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const autoprefixer = createRequire(import.meta.url)('autoprefixer');

export default defineConfig({
  root,
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  plugins: [react()],
  css: {
    postcss: {
      plugins: [
        tailwindcss({
          config: fileURLToPath(new URL('./tailwind.account.config.cjs', import.meta.url)),
        }),
        autoprefixer(),
      ],
    },
  },
  build: {
    outDir: 'dist/account',
    emptyOutDir: true,
    target: 'es2020',
    cssCodeSplit: false,
    sourcemap: false,
    lib: {
      entry: fileURLToPath(new URL('./src/account/main.tsx', import.meta.url)),
      name: 'PortalAccountReact',
      formats: ['iife'],
      fileName: () => 'bundle.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        entryFileNames: 'bundle.js',
        assetFileNames: 'bundle.[ext]',
      },
    },
  },
});
