import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // In dev, forward /api to the local API (cd api && npm run dev).
    // In production both live on the same domain via the DO app spec.
    proxy: { '/api': 'http://localhost:3000' },
  },
})
