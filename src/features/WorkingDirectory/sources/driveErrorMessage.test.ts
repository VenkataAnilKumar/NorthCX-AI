import { describe, expect, it } from 'vitest';

import { describeDriveError } from './driveErrorMessage';

const t = (key: string) => `<${key}>`;
const describeIt = (error: unknown) => describeDriveError(error, t, 'fallback');

describe('describeDriveError', () => {
  it.each([
    ['PATH_NOT_FOUND', 'workingDirectory.drive.notFound'],
    ['PATH_HOLDS_HIDDEN', 'workingDirectory.drive.holdsHidden'],
    ['INSTANCE_IN_USE', 'workingDirectory.drive.folderInUse'],
    ['ENVIRONMENT_IN_USE', 'workingDirectory.drive.folderInUse'],
  ])('turns the refusal %s into its sentence rather than the code', (code, key) => {
    expect(describeIt(new Error(code))).toBe(`<${key}>`);
  });

  it('turns a path validation issue list into the localized line instead of raw JSON', () => {
    const issues = JSON.stringify([
      {
        code: 'custom',
        message: 'Path must be a relative path inside the workspace',
        path: ['path'],
      },
    ]);
    expect(describeIt(new Error(issues))).toBe('<workingDirectory.drive.invalidPath>');
  });

  it('joins other validation issues into one readable message', () => {
    const issues = JSON.stringify([
      { code: 'too_big', message: 'The name is too long', path: ['name'] },
      { code: 'custom', message: 'The name has a slash', path: ['name'] },
    ]);
    expect(describeIt(new Error(issues))).toBe('The name is too long; The name has a slash');
  });

  it('drops a database query dump rather than showing SQL and row values', () => {
    const dump = new Error(
      'Failed query: insert into "files" ("id", "name") values ' +
        '(default, $1) returning "id", "name" params: 7e3e4ab0,Notes',
    );
    expect(describeIt(dump)).toBe('fallback');
  });

  it('drops a message that dragged a stack trace along', () => {
    const stack = new Error('something broke\n    at Object.<anonymous> (/app/server.js:1:1)');
    expect(describeIt(stack)).toBe('fallback');
  });

  it('falls back rather than printing a code it has no sentence for', () => {
    expect(describeIt({ message: 'WORKSPACE_NOT_CONFIGURED' })).toBe('fallback');
  });

  it('keeps an ordinary message and falls back when there is none', () => {
    expect(describeIt(new Error('could not delete'))).toBe('could not delete');
    expect(describeIt({})).toBe('fallback');
    expect(describeIt(new Error('[not json'))).toBe('[not json');
  });
});
