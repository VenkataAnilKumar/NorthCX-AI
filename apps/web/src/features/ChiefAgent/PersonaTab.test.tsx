import { existsSync } from 'node:fs';
import path from 'node:path';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CHIEF_AGENT_ARTWORKS } from './artwork';
import { createAgentPersonaTab } from './PersonaTab';

describe('createAgentPersonaTab', () => {
  const tab = createAgentPersonaTab('Ready-made tiles');
  const orders = CHIEF_AGENT_ARTWORKS.find((item) => item.id === 'orders')!;

  it.each(CHIEF_AGENT_ARTWORKS)('ships the $id picture with the app', ({ avatar }) => {
    expect(
      existsSync(path.resolve(import.meta.dirname, '../../../../../public', avatar.slice(1))),
    ).toBe(true);
  });

  it('offers every tile and picks one as its picture path', () => {
    const change = vi.fn();
    render(<>{tab.render(change, '')}</>);

    expect(screen.getAllByRole('radio')).toHaveLength(8);

    fireEvent.click(screen.getByRole('radio', { name: /orders/i }));
    expect(change).toHaveBeenCalledWith('/avatars/agents/orders.png');
  });

  it('marks the tile the agent wears now', () => {
    render(<>{tab.render(vi.fn(), orders.avatar)}</>);

    expect(screen.getByRole('radio', { name: /orders/i })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: /refunds/i })).toHaveAttribute(
      'aria-checked',
      'false',
    );
  });

  it('claims only its own pictures, so other avatars open on their own tab', () => {
    expect(tab.renderValue?.(orders.avatar, 24)).toBeTruthy();
    expect(tab.renderValue?.('agent-avatar:rocket:cyan', 24)).toBeUndefined();
    expect(tab.renderValue?.('https://example.com/upload.png', 24)).toBeUndefined();
  });
});
