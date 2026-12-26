// @vitest-environment node
import { buildGroupAgentContext } from '../groupContext';

describe('buildGroupAgentContext', () => {
  it('names every member by name and role, and marks the responding one', () => {
    const group = buildGroupAgentContext('agt_2', { title: 'Team' }, [
      { agentId: 'agt_1', name: null, role: 'supervisor', title: 'Lead' },
      { agentId: 'agt_2', name: 'Nasa', role: 'participant', title: 'Shadow Arvin' },
    ]);

    expect(group?.members).toEqual([
      { id: 'agt_1', name: 'Lead', role: 'supervisor' },
      { id: 'agt_2', name: 'Nasa (Shadow Arvin)', role: 'participant' },
    ]);
    expect(group?.currentAgentName).toBe('Nasa (Shadow Arvin)');
  });
});
