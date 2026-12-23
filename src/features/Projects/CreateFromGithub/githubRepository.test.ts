import { describe, expect, it } from 'vitest';

import { parseGithubRepository } from './githubRepository';

describe('parseGithubRepository', () => {
  const expected = {
    fullName: 'northcx/workspace',
    name: 'workspace',
    url: 'https://github.com/northcx/workspace',
  };

  it.each([
    'https://github.com/northcx/workspace',
    'https://github.com/northcx/workspace.git',
    'https://github.com/northcx/workspace/',
    '  https://github.com/northcx/workspace  ',
    'git@github.com:northcx/workspace.git',
    'northcx/workspace',
  ])('reads %s', (value) => {
    expect(parseGithubRepository(value)).toEqual(expected);
  });

  it.each([
    '',
    'northcx',
    'http://github.com/northcx/workspace',
    'https://gitlab.com/northcx/workspace',
    'https://token@github.com/northcx/workspace',
    'https://github.com/northcx/workspace/tree/main',
    'https://github.com/northcx/workspace?tab=readme',
    'https://github.com/northcx',
    'not a url',
  ])('rejects %s', (value) => {
    expect(parseGithubRepository(value)).toBeNull();
  });
});
