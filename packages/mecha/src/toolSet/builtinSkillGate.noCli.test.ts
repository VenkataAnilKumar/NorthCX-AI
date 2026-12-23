import { ArtifactsIdentifier, LobeHubIdentifier } from '@northcx/builtin-skills/manifests';
import { expect, it } from 'vitest';

import { isBuiltinSkillEnabled } from './builtinSkillGate';

it('does not offer the command-line skill when there is no command-line tool', () => {
  const environment = { canExecuteOnDevice: true };

  expect(isBuiltinSkillEnabled(LobeHubIdentifier, environment)).toBe(false);
  expect(isBuiltinSkillEnabled(ArtifactsIdentifier, environment)).toBe(true);
});
