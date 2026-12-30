import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { api } from './server/api.mjs'

export default defineConfig(() => ({
  base: './',
  server: {
    port: 3000,
    host: '0.0.0.0',
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.data/**', '**/*.sqlite*'] },
  },
  plugins: [
    react(),
    {
      name: 'control-lab-api',
      configureServer(server) {
        server.middlewares.use(api)
      },
      configurePreviewServer(server) {
        server.middlewares.use(api)
      },
    },
  ],
  build: { rollupOptions: { output: { manualChunks: { math: ['katex'], react: ['react', 'react-dom'] } } } },
}))
