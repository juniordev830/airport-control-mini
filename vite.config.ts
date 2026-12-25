import { defineConfig } from 'vite';

// The arcade drawing and input features do not use the Matter physics engine.
// Use Phaser's official prebuilt arcade variant; types still come from Phaser.
export default defineConfig({
  resolve: { alias: { phaser: 'phaser/dist/phaser-arcade-physics.js' } },
});
