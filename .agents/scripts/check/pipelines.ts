import type { PipelineEntry } from './types';

const OXLINT = ['-c', 'config/oxlint.config.mts', '--ignore-path', 'config/.oxlintignore'];
const PRETTIER = ['--ignore-path', '.gitignore', '--ignore-path', 'config/.prettierignore'];
const REMARK = [
  '-r',
  'config/remark.config.mjs',
  '--ignore-path',
  'config/.remarkignore',
  '--ignore-path-resolve-from',
  'cwd',
];

/**
 * This repo's extension → tool pipeline, mirroring the lint-staged config in
 * `package.json`. A drift test in `check.test.ts` keeps them in sync.
 * Superprojects that mount this repo import this table for the mount and
 * provide their own table for their root.
 */
export const northcxPipelines: PipelineEntry[] = [
  {
    exts: ['.md'],
    tools: [
      ['remark', ...REMARK, '--silent', '--silently-ignore', '--output', '--'],
      ['prettier', ...PRETTIER, '--write'],
    ],
  },
  { exts: ['.json'], tools: [['prettier', ...PRETTIER, '--write']] },
  {
    exts: ['.mjs', '.cjs'],
    tools: [
      ['oxlint', ...OXLINT, '--fix', '--no-error-on-unmatched-pattern'],
      ['prettier', ...PRETTIER, '--write'],
    ],
  },
  {
    exts: ['.js', '.jsx'],
    tools: [
      ['oxlint', ...OXLINT, '--fix', '--no-error-on-unmatched-pattern'],
      ['prettier', ...PRETTIER, '--write'],
    ],
  },
  {
    // .mts/.cts are outside lint-staged's globs but belong to the same pipeline
    exts: ['.ts', '.tsx', '.mts', '.cts'],
    tools: [
      ['oxlint', ...OXLINT, '--fix', '--no-error-on-unmatched-pattern'],
      ['prettier', ...PRETTIER, '--write'],
    ],
  },
  {
    exts: ['.css', '.less'],
    tools: [
      ['stylelint', '--fix'],
      ['prettier', ...PRETTIER, '--write'],
    ],
  },
];
