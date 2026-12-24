// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { findLegacyImports, findStaleLegacyFiles } from '.';

describe('legacyFiles.json', () => {
  it('lists only files that still import emotion styles', () => {
    // A migrated or deleted file is still listed. Run: bun run stylex:prune
    expect(findStaleLegacyFiles()).toEqual([]);
  });

  it('finds the style imports that new code must not use, by their original names', () => {
    expect(
      findLegacyImports("import {\n  createStaticStyles as make,\n  css,\n} from '@lobehub/ui';"),
    ).toEqual(['createStaticStyles', 'css']);
    expect(findLegacyImports("import { css } from 'other-lib';")).toEqual([]);
    expect(findLegacyImports("import { cx, Flexbox } from '@lobehub/ui';")).toEqual([]);
  });
});
