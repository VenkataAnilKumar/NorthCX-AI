'use client';

import { createRunCommandInspector } from '@northcx/shared-tool-ui/inspectors';

import { ClaudeCodeApiName } from '../../types';

export const BashInspector = createRunCommandInspector(ClaudeCodeApiName.Bash);

BashInspector.displayName = 'ClaudeCodeBashInspector';
