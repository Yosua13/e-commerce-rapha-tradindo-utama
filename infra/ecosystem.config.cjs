/**
 * PM2 Cluster Configuration (2 Workers on 2 vCPU VPS)
 * Total Backend Memory Budget: ~140 MB (2 x 70 MB)
 */
module.exports = {
  apps: [
    {
      name: 'rapha-fastify-worker-1',
      script: 'src/backend/server.ts',
      interpreter: 'node',
      interpreter_args: '--max-old-space-size=80 --import tsx',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '90M',
      env: {
        NODE_ENV: 'production',
        API_PORT: 4001,
      },
    },
    {
      name: 'rapha-fastify-worker-2',
      script: 'src/backend/server.ts',
      interpreter: 'node',
      interpreter_args: '--max-old-space-size=80 --import tsx',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '90M',
      env: {
        NODE_ENV: 'production',
        API_PORT: 4002,
      },
    },
  ],
};

