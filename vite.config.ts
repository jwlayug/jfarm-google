import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    base: '/',
    plugins: [react()],

    build: {
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            icons: ['lucide-react'],
            markdown: ['react-markdown', 'remark-gfm'],
            calendar: ['react-big-calendar', 'date-fns'],
            firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
            recharts: ['recharts'],
            html2canvas: ['html2canvas'],
            jspdf: ['jspdf'],
            genai: ['@google/genai', '@google/generative-ai'],
            word: ['docx', 'file-saver'],
            excel: ['exceljs']
          },
        },
      },
      emptyOutDir: true,
    },
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      }
    }
  };
});
