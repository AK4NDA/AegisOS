import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiOrigin = env.VITE_DEV_API_ORIGIN || 'http://localhost:8000'

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/v1': {
          target: apiOrigin,
          changeOrigin: true,
        },
      },
    },
  }
})
