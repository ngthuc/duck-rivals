import { defineConfig } from 'tsup';

// Gộp lib_game-core (TypeScript nguồn) vào bundle; `ws` giữ là dependency runtime.
export default defineConfig({
  entry: ['src/main.ts'],
  format: ['esm'],
  target: 'node20',
  clean: true,
  noExternal: ['@duck-rivals/lib-game-core'],
});
