import { type BuiltinSkill } from '@northcx/types';

import { systemPrompt } from './content';
import { toResourceMeta } from './helpers';
import { NorthCXIdentifier, NorthCXManifest } from './manifest';
import agent from './references/agent';
import agentGroup from './references/agent-group';
import { artifact } from './references/artifact';
import automation from './references/automation';
import config from './references/config';
import connector from './references/connector';
import device from './references/device';
import doc from './references/doc';
import emoji from './references/emoji';
import file from './references/file';
import generate from './references/generate';
import goal from './references/goal';
import kb from './references/kb';
import memory from './references/memory';
import message from './references/message';
import model from './references/model';
import plugin from './references/plugin';
import project from './references/project';
import provider from './references/provider';
import quota from './references/quota';
import search from './references/search';
import skill from './references/skill';
import task from './references/task.md';
import topic from './references/topic';
import trace from './references/trace';
import webhook from './references/webhook';
import work from './references/work';
import workspace from './references/workspace';

export { NorthCXIdentifier };

export const NorthCXSkill: BuiltinSkill = {
  ...NorthCXManifest,
  content: systemPrompt,
  resources: toResourceMeta({
    'references/agent': agent,
    'references/agent-group': agentGroup,
    'references/artifact': artifact,
    'references/automation': automation,
    'references/config': config,
    'references/connector': connector,
    'references/device': device,
    'references/doc': doc,
    'references/emoji': emoji,
    'references/file': file,
    'references/generate': generate,
    'references/goal': goal,
    'references/kb': kb,
    'references/memory': memory,
    'references/message': message,
    'references/model': model,
    'references/plugin': plugin,
    'references/project': project,
    'references/provider': provider,
    'references/quota': quota,
    'references/search': search,
    'references/skill': skill,
    'references/task': task,
    'references/topic': topic,
    'references/trace': trace,
    'references/webhook': webhook,
    'references/work': work,
    'references/workspace': workspace,
  }),
};
