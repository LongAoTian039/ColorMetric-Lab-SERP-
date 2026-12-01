import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig, loadEnv } from 'vite';

const frontendDir = fileURLToPath(new URL('.', import.meta.url));
const deploymentDir = fileURLToPath(new URL('../deployment/', import.meta.url));

export default defineConfig(({ mode }) => {
  const local = loadEnv(mode, frontendDir, 'NDFX_');
  const defaults = loadEnv(mode, deploymentDir, 'NDFX_');
  const target = new URL(local.NDFX_BACKEND_URL || defaults.NDFX_BACKEND_URL || 'http://localhost:6006');
  const context = target.pathname.replace(/\/$/, '');
  return {
    plugins: [vue()],
    server: {
      port: 3100,
      proxy: {
        '/api': {
          target: target.origin,
          changeOrigin: true,
          rewrite: (path) => context + path.replace(/^\/api(?=\/|$)/, ''),
        },
      },
    },
  };
});
