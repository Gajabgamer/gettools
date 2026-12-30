/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import tsconfigPaths from 'vite-tsconfig-paths';
import packageJson from './package.json';
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';

const commitHash = execSync('git rev-parse --short HEAD').toString().trim();

// https://vitejs.dev/config https://vitest.dev/config
export default defineConfig({
  plugins: [
    react(),
    tsconfigPaths(),
    {
      name: 'local-code-editor',
      apply: 'build',
      writeBundle({ dir }) {
        const dest = join(dir || 'dist', 'assets/code-editor');
        for (const file of ['LICENSE', 'ThirdPartyNotices.txt']) {
          cpSync(join('node_modules/monaco-editor', file), join(dest, file), {
            recursive: true
          });
        }
      }
    }
  ],
  define: {
    'process.env': {},
    __APP_VERSION__: JSON.stringify(packageJson.version),
    __COMMIT_HASH__: JSON.stringify(commitHash)
  },
  optimizeDeps: {
    exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util']
  },
  build: {
    rollupOptions: {
      input: { main: 'index.html', owner: 'owner.html', desk: 'desk-app.html' },
      output: {
        assetFileNames: (asset) =>
          asset.name === 'eng.traineddata.gz'
            ? 'assets/tables-ocr/eng.traineddata.gz'
            : 'assets/[name]-[hash][extname]',
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-mui': [
            '@mui/material',
            '@mui/icons-material',
            '@emotion/react',
            '@emotion/styled'
          ],
          'vendor-i18n': ['i18next', 'react-i18next', 'i18next-http-backend']
        }
      }
    }
  },
  test: {
    globals: true,
    environment: 'happy-dom',
    setupFiles: '.vitest/setup',
    include: ['**/*.test.{ts,tsx}']
  },
  worker: { format: 'es' }
});
