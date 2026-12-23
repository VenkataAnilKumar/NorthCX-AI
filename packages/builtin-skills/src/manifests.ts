import type { BuiltinSkillManifest } from '@northcx/types';

import { AgentBrowserManifest } from './agent-browser/manifest';
import { ArtifactsManifest } from './artifacts/manifest';
import { NorthCXManifest } from './northcx/manifest';

export { AgentBrowserIdentifier } from './agent-browser/manifest';
export { ArtifactsIdentifier } from './artifacts/manifest';
export { NorthCXIdentifier } from './northcx/manifest';
// `skill-curation` is agent-scoped (Skill Curator only), so it has no public manifest here.
export { SkillCurationIdentifier } from './skill-curation/manifest';

export const builtinSkillManifests: BuiltinSkillManifest[] = [
  AgentBrowserManifest,
  ArtifactsManifest,
  NorthCXManifest,
];
