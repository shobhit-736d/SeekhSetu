import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Build-time guard: fail build if private secret prefixes are accidentally exposed to Vite client bundle
const FORBIDDEN_VITE_ENV_KEYS = [
  'VITE_GEMINI_API_KEY',
  'VITE_JWT_SECRET',
  'VITE_SESSION_SECRET',
  'VITE_MONGODB_URI',
  'VITE_EMAIL_PASS',
  'VITE_BREVO_API_KEY',
  'VITE_RESEND_API_KEY'
];

function secretLeakGuardPlugin() {
  return {
    name: 'seekhsetu-secret-leak-guard',
    configResolved() {
      for (const key of FORBIDDEN_VITE_ENV_KEYS) {
        if (process.env[key]) {
          throw new Error(
            `SECURITY GUARD: Private secret '${key}' must never use the VITE_ prefix or enter the client bundle.`
          );
        }
      }
    }
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), secretLeakGuardPlugin()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true
      }
    }
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/framer-motion/')) {
            return 'vendor-motion';
          }
          if (id.includes('node_modules/recharts/')) {
            return 'vendor-charts';
          }
          if (id.includes('node_modules/jspdf/') || id.includes('node_modules/html2canvas/')) {
            return 'vendor-pdf';
          }
        }
      }
    }
  }
});
