import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

const sodiumCjs = path.resolve(
  __dirname,
  'node_modules/libsodium-wrappers-sumo/dist/modules-sumo/libsodium-wrappers.js',
)

export default defineConfig({
  plugins: [react()],
  define: {
    global: 'globalThis',
  },
  resolve: {
    alias: { 'libsodium-wrappers-sumo': sodiumCjs },
  },
  server: {
    host: true,
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/ws': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        ws: true,
      },
    },
  },
  test: {
    environment: 'node',
    globals: true,
    alias: { 'libsodium-wrappers-sumo': sodiumCjs },
  },
})
