import { defineConfig } from 'vitest/config';

import { stylexPluginForVitest } from '../../config/vite/stylex';

export default defineConfig({
  plugins: [stylexPluginForVitest()],
  test: {
    environment: 'happy-dom',
  },
});
