import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// base relativa: o build funciona em qualquer hospedagem estática, inclusive em subpasta.
export default defineConfig({ base: './', plugins: [react()] });
