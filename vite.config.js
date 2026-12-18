import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { siteMetadata } from './vite-seo.js'

export default defineConfig({
  plugins: [react(), tailwindcss(), siteMetadata()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react-vendor', test: /node_modules[\\/](react|react-dom|scheduler|react-router|@remix-run)[\\/]/, priority: 20 },
            { name: 'supabase-vendor', test: /node_modules[\\/](@supabase|@tanstack)[\\/]/, priority: 15 },
            { name: 'vendor', test: /node_modules[\\/]/, minSize: 30000, maxSize: 250000, priority: 10 },
          ],
        },
      },
    },
  },
})
