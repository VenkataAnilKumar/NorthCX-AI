import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { TaskCollectionTabs } from './TaskCollectionTabs';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const labels = () => screen.getAllByRole('tab').map((tab) => tab.textContent);

describe('TaskCollectionTabs', () => {
  it('offers the task list and the scheduled tasks', () => {
    render(<TaskCollectionTabs value={'tasks'} onChange={vi.fn()} />);

    expect(labels()).toEqual(['tab.tasks', 'tab.scheduled']);
  });

  it('leads with "My tasks" and names the rest "All tasks" on a workspace page', () => {
    render(<TaskCollectionTabs showMine value={'mine'} onChange={vi.fn()} />);

    expect(labels()).toEqual(['taskList.mine.title', 'taskList.all', 'tab.scheduled']);
  });

  it('reports the list that was picked', () => {
    const onChange = vi.fn();
    render(<TaskCollectionTabs value={'tasks'} onChange={onChange} />);

    fireEvent.click(screen.getByRole('tab', { name: 'tab.scheduled' }));

    expect(onChange).toHaveBeenCalledWith('scheduled');
  });
});
