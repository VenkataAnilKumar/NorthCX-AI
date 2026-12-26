import { COMPOSIO_APP_TYPES, RecommendedSkillType } from '@northcx/const';
import { createInstance } from 'i18next';
import { describe, expect, it } from 'vitest';

import setting from '@/locales/default/setting';

import {
  buildIntegrationItems,
  countConnectorTabItems,
  getVisibleSectionItems,
  isSectionExpandable,
  matchesConnectorKeyword,
  matchesIntegrationKeyword,
  partitionByInstalled,
  SECTION_PREVIEW_LIMIT,
} from './connectorSections';

describe('countConnectorTabItems', () => {
  it('counts an installed custom MCP connector when the other sources are empty', () => {
    expect(
      countConnectorTabItems({
        customConnectors: [{ identifier: 'private-mcp' }],
        integrations: [],
        marketplaceConnectors: [],
      }),
    ).toBe(1);
  });
});

describe('buildIntegrationItems', () => {
  it('lists connected apps first, then recommended ones', () => {
    const items = buildIntegrationItems({
      isActive: (id) => id === 'slack',
      recommendedSkills: [
        { id: 'northcx-calculator', type: RecommendedSkillType.Builtin },
        { id: 'notion', type: RecommendedSkillType.Composio },
      ],
    }).map((app) => app.identifier);

    expect(items.slice(0, 2)).toEqual(['slack', 'notion']);
    expect(items).toHaveLength(COMPOSIO_APP_TYPES.length);
    expect(items).not.toContain('northcx-calculator');
  });

  it('lists only connected apps when nothing is recommended', () => {
    expect(
      buildIntegrationItems({ isActive: (id) => id === 'slack', recommendedSkills: [] }).map(
        (app) => app.identifier,
      ),
    ).toEqual(['slack']);
  });
});

describe('matchesConnectorKeyword', () => {
  it('matches any field case-insensitively and ignores surrounding spaces', () => {
    expect(matchesConnectorKeyword('  GEN ', ['Image Generation', undefined])).toBe(true);
    expect(matchesConnectorKeyword('notion', ['GitHub', 'northcx-github', null])).toBe(false);
  });

  it('matches everything when the keyword is empty', () => {
    expect(matchesConnectorKeyword('', [])).toBe(true);
    expect(matchesConnectorKeyword(undefined, ['x'])).toBe(true);
  });
});

describe('matchesIntegrationKeyword', () => {
  it.each([
    ['free email service', ['gmail']],
    ['  GMAIL  ', ['gmail']],
    ['google-calendar', ['google-calendar']],
    ['no such connector', []],
  ])('searches descriptions and names: %s', async (keyword, ids) => {
    const i18n = createInstance();
    await i18n.init({ lng: 'en-US', resources: { 'en-US': { setting } } });

    const matches = COMPOSIO_APP_TYPES.filter((item) =>
      matchesIntegrationKeyword(item, keyword, i18n.getFixedT('en-US', 'setting')),
    );

    expect(matches.map((app) => app.identifier)).toEqual(ids);
  });

  it('keeps catalog descriptions searchable when translations are unavailable', async () => {
    const i18n = createInstance();
    await i18n.init({ lng: 'en-US', resources: {} });
    const t = i18n.getFixedT('en-US', 'setting');

    for (const app of COMPOSIO_APP_TYPES) {
      expect(matchesIntegrationKeyword(app, app.description, t)).toBe(true);
    }
  });
});

describe('partitionByInstalled', () => {
  it('keeps the order on both sides', () => {
    expect(partitionByInstalled([1, 2, 3, 4, 5], (n) => n % 2 === 1)).toEqual({
      available: [2, 4],
      installed: [1, 3, 5],
    });
  });
});

describe('getVisibleSectionItems', () => {
  const items = Array.from({ length: SECTION_PREVIEW_LIMIT + 3 }, (_, i) => i);

  it('previews the first rows of a long group and counts the rest', () => {
    const { hiddenCount, visible } = getVisibleSectionItems(items, false);
    expect(visible).toHaveLength(SECTION_PREVIEW_LIMIT);
    expect(hiddenCount).toBe(3);
  });

  it('shows everything when expanded or short', () => {
    expect(getVisibleSectionItems(items, true)).toEqual({ hiddenCount: 0, visible: items });
    expect(getVisibleSectionItems([1, 2], false)).toEqual({ hiddenCount: 0, visible: [1, 2] });
  });
});

describe('isSectionExpandable', () => {
  it('turns the heading into the toggle only when rows are hidden', () => {
    expect(isSectionExpandable({ expanded: false, hiddenCount: 3, searching: false })).toBe(true);
    expect(isSectionExpandable({ expanded: false, hiddenCount: 0, searching: false })).toBe(false);
  });

  it('keeps the toggle on an expanded group so it can fold back', () => {
    expect(isSectionExpandable({ expanded: true, hiddenCount: 0, searching: false })).toBe(true);
  });

  it('drops the toggle while searching, which already lists every hit', () => {
    expect(isSectionExpandable({ expanded: false, hiddenCount: 3, searching: true })).toBe(false);
    expect(isSectionExpandable({ expanded: true, hiddenCount: 0, searching: true })).toBe(false);
  });
});
