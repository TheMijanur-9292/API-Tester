import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3049,
    strictPort: true,
  },
  // Same port as dev: server.js only accepts requests from this origin
  preview: {
    port: 3049,
    strictPort: true,
  },
})
