import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        // keep react + supabase in their own chunks for better caching
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules[/\\](?:react|react-dom|react-router|react-router-dom|scheduler)[/\\]/,
              priority: 20,
            },
            {
              name: 'supabase',
              test: /node_modules[/\\]@supabase[/\\]/,
              priority: 20,
            },
          ],
        },
      },
    },
    target: 'es2020',
    cssCodeSplit: true,
  },
})
