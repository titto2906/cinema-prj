import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev: trình duyệt gọi /api/... -> Vite proxy sang backend (mặc định http://localhost:8000).
// Prod: Nginx trong container frontend làm đúng việc đó (xem nginx.conf.template).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': { target: process.env.VITE_PROXY_TARGET || 'http://localhost:8000', changeOrigin: true },
    },
  },
})
