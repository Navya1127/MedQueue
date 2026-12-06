import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');

  if (command === 'build') {
    const apiUrl = env.VITE_API_URL?.trim();
    if (!apiUrl) {
      throw new Error('VITE_API_URL must be configured before building the client.');
    }

    let parsedApiUrl;
    try {
      parsedApiUrl = new URL(apiUrl);
    } catch {
      throw new Error('VITE_API_URL must be a valid HTTPS API base URL ending in /api.');
    }

    const apiPath = parsedApiUrl.pathname.replace(/\/+$/, '');
    if (
      parsedApiUrl.protocol !== 'https:'
      || !parsedApiUrl.hostname
      || parsedApiUrl.username
      || parsedApiUrl.password
      || parsedApiUrl.search
      || parsedApiUrl.hash
      || !apiPath.endsWith('/api')
    ) {
      throw new Error('VITE_API_URL must be a valid HTTPS API base URL ending in /api.');
    }
  }

  return {
    plugins: [react()],
    server: {
      host: '0.0.0.0',
      port: 5173,
    },
    preview: {
      host: '0.0.0.0',
      port: 4173,
    },
  };
});
