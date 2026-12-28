import type { KnipConfig } from 'knip';

const config: KnipConfig = {
  entry: ['apps/web/src/spa/entry.*.tsx'],
  ignore: [
    // Test files
    'apps/web/src/**/__tests__/**',
    'apps/web/src/**/*.test.ts{x,}',
    'apps/web/src/**/*.spec.ts{x,}',
    // Other directories
    'packages/**',
    'tests/**',
    'scripts/**',
    // Config files
    '*.config.{js,ts,mjs,cjs}',
  ],
  ignoreDependencies: [],
  ignoreExportsUsedInFile: true,
  project: ['apps/web/src/**/*.ts{x,}'],
};

export default config;
