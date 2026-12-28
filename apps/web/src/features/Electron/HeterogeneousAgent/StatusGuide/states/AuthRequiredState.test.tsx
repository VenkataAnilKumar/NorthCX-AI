/**
 * @vitest-environment happy-dom
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { HETEROGENEOUS_AGENT_GUIDE_CONFIG } from '../config';
import AuthRequiredState from './AuthRequiredState';

vi.mock('@northcx/const', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  isDesktop: false,
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: { name?: string }) => (params?.name ? `${key}:${params.name}` : key),
  }),
}));

describe('AuthRequiredState on the web', () => {
  it.each(['claude-code', 'codex'] as const)(
    'tells the person to sign in to %s on the computer it runs on',
    (type) => {
      const config = HETEROGENEOUS_AGENT_GUIDE_CONFIG[type];
      render(<AuthRequiredState config={config} variant="inline" />);
      expect(screen.getByText('cliAuthGuide.runCommandOnComputer')).toBeTruthy();
      expect(screen.getByText('cliAuthGuide.afterLoginOnComputer')).toBeTruthy();
    },
  );
});
