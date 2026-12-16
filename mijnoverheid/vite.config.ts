import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // brand/ staat een map hoger, in de root van de repo.
  server: { port: 5180, fs: { allow: ['..'] } },
});
