import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: '/',
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    cssTarget: 'chrome90',
  },
  server: {
    port: 5173,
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
})
