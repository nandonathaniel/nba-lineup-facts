import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Base './' works seamlessly on both Vercel root domains and GitHub Pages subpaths
export default defineConfig({
  plugins: [react()],
  base: './',
})
