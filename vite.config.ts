import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import unifiedApiHandler from './api/index';

/**
 * Vite Unified Full-Stack Plugin:
 * Mounts the Fastify Modular Monolith (`/api/v1/*`) directly inside Vite's Dev & Preview Server
 * so `npm run dev` and `npm run preview` run BOTH Frontend and Backend in a single command!
 */
function fastifySingleCommandPlugin(): Plugin {
  const attachApiMiddleware = (middlewares: any) => {
    middlewares.use(async (req: any, res: any, next: any) => {
      if (!req.url || !req.url.startsWith('/api/')) {
        return next();
      }
      try {
        await unifiedApiHandler(req, res);
      } catch (err) {
        next(err);
      }
    });
  };

  return {
    name: 'rapha-fastify-single-command',
    configureServer(server) {
      attachApiMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachApiMiddleware(server.middlewares);
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), fastifySingleCommandPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      target: 'es2022',
      cssMinify: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
              return 'vendor-react';
            }
            if (id.includes('node_modules/lucide-react')) {
              return 'vendor-icons';
            }
            if (id.includes('/src/components/admin/')) {
              return 'module-admin';
            }
          },
        },
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
