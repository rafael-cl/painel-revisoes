/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// No GitHub Pages o site fica em https://usuario.github.io/<repositorio>/.
// O workflow de deploy define BASE_PATH com o nome do repositório.
// Localmente o app roda na raiz.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [preact()],
  test: {
    include: ['src/**/*.test.ts'],
  },
});
