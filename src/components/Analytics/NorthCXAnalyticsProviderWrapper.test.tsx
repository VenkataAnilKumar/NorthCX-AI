import type { PostHogProviderAnalyticsConfig } from '@lobehub/analytics';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SPAServerConfig } from '@/types/spaServerConfig';

import { NorthCXAnalyticsProviderWrapper } from './NorthCXAnalyticsProviderWrapper';

const providerMock = vi.hoisted(() => ({
  props: undefined as
    | {
        children: ReactNode;
        postHogConfig: PostHogProviderAnalyticsConfig;
      }
    | undefined,
}));

vi.mock('@/components/Analytics/NorthCXAnalyticsProvider', () => ({
  NorthCXAnalyticsProvider: (props: {
    children: ReactNode;
    postHogConfig: PostHogProviderAnalyticsConfig;
  }) => {
    providerMock.props = props;
    return props.children;
  },
}));

const serverConfig = {
  analyticsConfig: {
    posthog: {
      debug: true,
      host: 'https://posthog.example.com',
      key: 'ph-key',
    },
  },
} as SPAServerConfig;

beforeEach(() => {
  providerMock.props = undefined;
  window.__SERVER_CONFIG__ = serverConfig;
});

afterEach(() => {
  cleanup();
  window.__SERVER_CONFIG__ = undefined;
});

describe('NorthCXAnalyticsProviderWrapper', () => {
  it('enables PostHog history-change pageview capture for the SPA provider', () => {
    render(
      <NorthCXAnalyticsProviderWrapper>
        <div>Analytics child</div>
      </NorthCXAnalyticsProviderWrapper>,
    );

    expect(screen.getByText('Analytics child')).toBeInTheDocument();
    expect(providerMock.props?.postHogConfig).toMatchObject({
      capture_pageview: 'history_change',
      debug: true,
      enabled: true,
      host: 'https://posthog.example.com',
      key: 'ph-key',
      person_profiles: 'identified_only',
    });
  });
});
