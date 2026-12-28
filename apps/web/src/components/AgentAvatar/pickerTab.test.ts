import { describe, expect, it } from 'vitest';

import { agentAvatarPickerDefault } from './pickerTab';
import { getAgentTileTraits } from './tile';

describe('agentAvatarPickerDefault', () => {
  it('opens on the tile the agent picked', () => {
    expect(agentAvatarPickerDefault('agent-avatar:rocket:cyan', 'agt_1')).toEqual({
      color: 'cyan',
      shape: 'rocket',
    });
  });

  // Opening the picker on an empty selection would hide which tile the agent wears now.
  it('opens on the tile its id generates when none was picked', () => {
    const drawn = getAgentTileTraits('agt_1');

    expect(agentAvatarPickerDefault(undefined, 'agt_1')).toEqual(drawn);
    expect(agentAvatarPickerDefault('🤖', 'agt_1')).toEqual(drawn);
  });

  it('has nothing to open on without a pick or an id', () => {
    expect(agentAvatarPickerDefault(undefined)).toBeUndefined();
  });
});
