import type { TaskTemplateConnectorReference } from '@northcx/const';
import { describe, expect, it } from 'vitest';

import { findNextUnconnectedSpec, getProviderMeta } from './providerMeta';

describe('getProviderMeta', () => {
  it('resolves northcx source via NORTHCX_SKILL_PROVIDERS', () => {
    const meta = getProviderMeta({ identifier: 'github', source: 'northcx' });
    expect(meta).toMatchObject({ identifier: 'github', label: 'GitHub', source: 'northcx' });
    expect(meta?.icon).toBeDefined();
  });

  it('resolves notion as a northcx source provider', () => {
    const meta = getProviderMeta({ identifier: 'notion', source: 'northcx' });
    expect(meta).toMatchObject({ identifier: 'notion', label: 'Notion', source: 'northcx' });
    expect(meta?.icon).toBeDefined();
  });

  it('resolves posthog as a northcx source provider', () => {
    const meta = getProviderMeta({ identifier: 'posthog', source: 'northcx' });
    expect(meta).toMatchObject({ identifier: 'posthog', label: 'PostHog', source: 'northcx' });
    expect(meta?.icon).toBeDefined();
  });

  it('resolves composio source via COMPOSIO_APP_TYPES', () => {
    const meta = getProviderMeta({ identifier: 'gmail', source: 'composio' });
    expect(meta).toMatchObject({ identifier: 'gmail', label: 'Gmail', source: 'composio' });
    expect(meta?.icon).toBeDefined();
  });

  it('returns undefined for unknown provider', () => {
    expect(getProviderMeta({ identifier: 'nonexistent-x', source: 'northcx' })).toBeUndefined();
    expect(getProviderMeta({ identifier: 'nonexistent-x', source: 'composio' })).toBeUndefined();
  });

  it('does not cross namespaces (northcx id under composio source returns undefined)', () => {
    // 'posthog' is a northcx provider id, not a composio identifier.
    expect(getProviderMeta({ identifier: 'posthog', source: 'composio' })).toBeUndefined();
  });
});

describe('findNextUnconnectedSpec', () => {
  const allConnected = () => true;
  const noneConnected = () => false;

  it('returns undefined when specs is undefined or empty', () => {
    expect(findNextUnconnectedSpec(undefined, noneConnected)).toBeUndefined();
    expect(findNextUnconnectedSpec([], noneConnected)).toBeUndefined();
  });

  it('returns undefined when all specs are connected', () => {
    const specs: TaskTemplateConnectorReference[] = [
      { identifier: 'github', source: 'northcx' },
      { identifier: 'notion', source: 'northcx' },
    ];
    expect(findNextUnconnectedSpec(specs, allConnected)).toBeUndefined();
  });

  it('returns the first spec when none are connected', () => {
    const specs: TaskTemplateConnectorReference[] = [
      { identifier: 'github', source: 'northcx' },
      { identifier: 'notion', source: 'northcx' },
    ];
    const result = findNextUnconnectedSpec(specs, noneConnected);
    expect(result?.identifier).toBe('github');
    expect(result?.label).toBe('GitHub');
  });

  it('skips already-connected specs and returns the next missing one in order', () => {
    const specs: TaskTemplateConnectorReference[] = [
      { identifier: 'github', source: 'northcx' },
      { identifier: 'linear', source: 'northcx' },
      { identifier: 'notion', source: 'northcx' },
    ];
    const isConnected = (s: TaskTemplateConnectorReference) =>
      s.identifier === 'github' || s.identifier === 'linear';
    const result = findNextUnconnectedSpec(specs, isConnected);
    expect(result?.identifier).toBe('notion');
    expect(result?.source).toBe('northcx');
  });

  it('skips specs with unknown providers (no meta) and continues searching', () => {
    const specs: TaskTemplateConnectorReference[] = [
      { identifier: 'nonexistent-x', source: 'northcx' },
      { identifier: 'notion', source: 'northcx' },
    ];
    const result = findNextUnconnectedSpec(specs, noneConnected);
    expect(result?.identifier).toBe('notion');
  });
});
