// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { findStalePlainCssImporters, importsPlainCss, readPlainCssImporters } from '.';

describe('plainCssImporters.json', () => {
  it('lists only files that still import a plain stylesheet', () => {
    // Run: bun run stylex:prune
    expect(findStalePlainCssImporters()).toEqual([]);
  });

  it('stays sorted so removals diff as single lines', () => {
    const files = readPlainCssImporters();
    expect(files).toEqual([...files].sort());
  });

  it('tells plain stylesheets apart from CSS modules and package stylesheets', () => {
    expect(importsPlainCss("import './a.css';")).toBe(true);
    expect(importsPlainCss("import '@/styles/stylex.css';")).toBe(true);
    expect(importsPlainCss("import styles from './a.module.css';")).toBe(false);
    expect(importsPlainCss("import '@lobehub/ui/style.css';")).toBe(false);
  });
});
