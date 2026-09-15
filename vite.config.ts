import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          about: path.resolve(__dirname, 'pages/about.html'),
          allCategories: path.resolve(__dirname, 'pages/all-categories.html'),
          contact: path.resolve(__dirname, 'pages/contact.html'),
          gallery: path.resolve(__dirname, 'pages/gallery.html'),
          invoice: path.resolve(__dirname, 'pages/invoice.html'),
          portfolio: path.resolve(__dirname, 'pages/portfolio.html'),
          products: path.resolve(__dirname, 'pages/products.html'),
          quotation: path.resolve(__dirname, 'pages/quotation.html'),
          services: path.resolve(__dirname, 'pages/services.html'),
        },
      },
    },
  };
});
