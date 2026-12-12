import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    allowedHosts: [
      'casachicweb.onrender.com',
      '.onrender.com'
    ]
  },
  preview: {
    host: true,
    allowedHosts: [
      'casachicweb.onrender.com',
      '.onrender.com'
    ]
  }
}
)