import { describe, expect, it } from 'vitest';

import { normalizeGithubShellToolResult } from '../githubToolResult';

/**
 * Pins the quoting edge cases of the hand-rolled shell tokenizer behind the
 * `runCommand` normalization path (see the tokenizer comment in
 * githubToolResult.ts for why it is hand-rolled).
 */
const runCommand = (command: string, output = '') =>
  normalizeGithubShellToolResult({
    data: { command, exitCode: 0, output },
    toolName: 'runCommand',
  });

describe('normalizeGithubShellToolResult (quoting)', () => {
  it('keeps spaces and double quotes inside single-quoted values', () => {
    const operation = runCommand(
      `gh issue create --repo northcx/northcx --title 'Fix: "quoted" bug report'`,
      'https://github.com/northcx/northcx/issues/123',
    );

    expect(operation?.params).toMatchObject({
      identifier: 'northcx/northcx#123',
      resourceId: 'northcx/northcx#123',
      changeType: 'created',
      title: 'Fix: "quoted" bug report',
      url: 'https://github.com/northcx/northcx/issues/123',
    });
  });

  it('unescapes \\" inside double quotes and keeps $ literal', () => {
    const operation = runCommand(
      `gh issue create --repo northcx/northcx --title "hello" --body "He said \\"hi\\" for $5"`,
      'https://github.com/northcx/northcx/issues/7',
    );

    expect(operation?.params.description).toBe('He said "hi" for $5');
    // The full `--body` value is also emitted as `content`, and both fields are
    // named in `patchFields`.
    expect(operation?.params.content).toBe('He said "hi" for $5');
    expect(operation?.params.patchFields).toEqual(
      expect.arrayContaining(['content', 'description']),
    );
  });

  it('emits the full --body as content while capping the description preview', () => {
    const body = 'C'.repeat(300);
    const operation = runCommand(
      `gh issue create --repo northcx/northcx --title 'Long body' --body '${body}'`,
      'https://github.com/northcx/northcx/issues/8',
    );

    // `content` keeps the full untruncated body; `description` is the ≤120 preview.
    expect(operation?.params.content).toBe(body);
    expect(operation?.params.description).toBe(`${'C'.repeat(120)}...`);
    expect(operation?.params.patchFields).toContain('content');
  });

  it('honors backslash escapes outside quotes', () => {
    const operation = runCommand(`gh issue edit 42 --repo northcx/northcx --title Fix\\ the\\ bug`);

    expect(operation?.params).toMatchObject({
      identifier: 'northcx/northcx#42',
      changeType: 'updated',
      title: 'Fix the bug',
    });
  });

  it('treats backslash-newline as a line continuation', () => {
    const operation = runCommand(
      `gh issue create \\\n  --repo northcx/northcx \\\n  --title 'Multiline invocation'`,
      'https://github.com/northcx/northcx/issues/9',
    );

    expect(operation?.params.title).toBe('Multiline invocation');
  });

  it('supports --flag=value with quoted values', () => {
    const operation = runCommand(
      `gh issue edit 15 --repo northcx/northcx --title='Inline equals title'`,
    );

    expect(operation?.params.title).toBe('Inline equals title');
  });

  it('does not misread a value-flag argument as the edit target', () => {
    const operation = runCommand(
      `gh issue edit 952 --repo northcx/northcx --milestone 'v2 launch'`,
    );

    expect(operation?.params.identifier).toBe('northcx/northcx#952');
    // Milestone is consumed as the flag value, not snapshotted as a title.
    expect(operation?.params.title).toBeUndefined();
  });

  it('skips registration on an unterminated single quote', () => {
    expect(runCommand(`gh issue create --repo northcx/northcx --title 'broken`)).toBeNull();
  });

  it('skips registration on an unterminated double quote', () => {
    expect(runCommand(`gh issue create --repo northcx/northcx --title "broken`)).toBeNull();
  });

  it('uses the last gh create/edit segment of a chained command', () => {
    const operation = runCommand(
      `git push origin HEAD && gh pr create --base main --title 'New PR'`,
      'https://github.com/northcx/northcx/pull/88',
    );

    expect(operation?.params).toMatchObject({
      identifier: 'northcx/northcx#88',
      resourceType: 'github_pull_request',
      changeType: 'created',
      title: 'New PR',
    });
  });

  it('splits segments on semicolons and parses the last gh segment', () => {
    const operation = runCommand(
      `gh issue edit 1 --add-label bug; gh pr edit 7 --repo northcx/northcx --title 'Second'`,
    );

    expect(operation?.params).toMatchObject({
      identifier: 'northcx/northcx#7',
      changeType: 'updated',
      title: 'Second',
    });
  });
});

/**
 * The persisted url reaches shell.openExternal on desktop, and gh stdout is
 * member-controlled free text, so only http(s) URLs may be stored.
 */
describe('normalizeGithubShellToolResult (url scheme allowlist)', () => {
  const editWithStdoutUrl = (url: string) =>
    // `gh issue edit 5` supplies repo+number identity; the stdout URL is the
    // attacker-controlled value under test.
    runCommand(`gh issue edit 5 --repo northcx/northcx`, url);

  it.each([
    ['javascript:alert(1)', 'javascript'],
    ['data:text/html,x', 'data'],
    ['file:///etc/passwd', 'file'],
  ])('drops the persisted url for a %s scheme', (url) => {
    // A non-github scheme never matches the entity-URL regex, so the ref falls
    // back to the command's edit target (number 5) and carries no url.
    const operation = editWithStdoutUrl(url);

    expect(operation?.params.identifier).toBe('northcx/northcx#5');
    expect(operation?.params.url).toBeUndefined();
  });

  it('keeps a plain https github url', () => {
    const operation = runCommand(
      `gh issue create --repo northcx/northcx --title 'ok'`,
      'https://github.com/northcx/northcx/issues/321',
    );

    expect(operation?.params.url).toBe('https://github.com/northcx/northcx/issues/321');
  });
});

/**
 * Heterogeneous / device shell surface (codex `command_execution`, claude-code
 * `Bash`, northcx-local-system `runCommand`): same gh-CLI parsing, but no
 * toolName gate — the caller has already scoped the record to a shell tool.
 */
describe('normalizeGithubShellToolResult', () => {
  it('registers a codex-style gh pr create from command + stdout', () => {
    const operation = normalizeGithubShellToolResult({
      data: {
        command: `git push -u origin fix/tray && gh pr create --title 'Fix tray' --body 'Details'`,
        exitCode: 0,
        output: 'https://github.com/northcx/northcx/pull/17654\n',
      },
      toolName: 'command_execution',
    });

    expect(operation?.params).toMatchObject({
      changeType: 'created',
      identifier: 'northcx/northcx#17654',
      resourceId: 'northcx/northcx#17654',
      resourceType: 'github_pull_request',
      title: 'Fix tray',
      toolName: 'command_execution',
      url: 'https://github.com/northcx/northcx/pull/17654',
    });
  });

  it('resolves a claude-code Bash edit target without an exit code', () => {
    // claude-code persists no exitCode; failures are excluded upstream via the
    // plugin error, so a missing exit code must not reject the record.
    const operation = normalizeGithubShellToolResult({
      data: {
        command: `gh issue edit 952 --repo northcx/northcx --title 'Better title'`,
        output: 'https://github.com/northcx/northcx/issues/952',
      },
      toolName: 'Bash',
    });

    expect(operation?.params).toMatchObject({
      changeType: 'updated',
      identifier: 'northcx/northcx#952',
      resourceType: 'github_issue',
      title: 'Better title',
    });
  });

  it('unwraps the codex login-shell wrapper before parsing', () => {
    // Codex spawns every command as `/bin/zsh -lc '<payload>'` and the adapter
    // records that argv verbatim (`adapters/codex/adapter.test.ts` fixtures).
    const operation = normalizeGithubShellToolResult({
      data: {
        command: `/bin/zsh -lc 'git push -u origin fix/tray && gh pr create --title "Fix tray"'`,
        exitCode: 0,
        output: 'https://github.com/northcx/northcx/pull/17654\n',
      },
      toolName: 'command_execution',
    });

    expect(operation?.params).toMatchObject({
      changeType: 'created',
      identifier: 'northcx/northcx#17654',
      resourceType: 'github_pull_request',
      title: 'Fix tray',
      url: 'https://github.com/northcx/northcx/pull/17654',
    });
  });

  it('keeps outer segments chained after a -c wrapper', () => {
    // The -c payload replaces only its own segment; `&& gh pr create ...`
    // lives at the OUTER level and must still parse.
    const operation = normalizeGithubShellToolResult({
      data: {
        command: `bash -c 'git push' && gh pr create --repo northcx/northcx --title 'Outer chain'`,
        exitCode: 0,
        output: 'https://github.com/northcx/northcx/pull/91',
      },
      toolName: 'command_execution',
    });

    expect(operation?.params).toMatchObject({
      changeType: 'created',
      identifier: 'northcx/northcx#91',
      title: 'Outer chain',
    });
  });

  it('keeps a non--c shell invocation as an ordinary command chain', () => {
    // `bash ./prepare.sh` runs a script, not a `-c` wrapper — the later gh
    // segment must still parse from the original token stream.
    const operation = normalizeGithubShellToolResult({
      data: {
        command: `bash ./prepare.sh && gh pr create --repo northcx/northcx --title 'After script'`,
        exitCode: 0,
        output: 'https://github.com/northcx/northcx/pull/90',
      },
      toolName: 'command_execution',
    });

    expect(operation?.params).toMatchObject({
      changeType: 'created',
      identifier: 'northcx/northcx#90',
      title: 'After script',
    });
  });

  it('registers gh pr create that follows a heredoc body with an apostrophe', () => {
    // Claude Code writes the PR body with a heredoc in the same Bash call; the
    // body is file content, so its `panel's` must not read as an open quote.
    const operation = normalizeGithubShellToolResult({
      data: {
        command: [
          "cd /repo && cat > /tmp/pr-body.md <<'EOF'",
          "Rename in the panel's menu now opens a dialog.",
          'EOF',
          'gh pr create --base canary --title "Fix rename" --body-file /tmp/pr-body.md',
        ].join('\n'),
        output: 'https://github.com/northcx/northcx/pull/20360\n',
      },
      toolName: 'Bash',
    });

    expect(operation?.params).toMatchObject({
      changeType: 'created',
      identifier: 'northcx/northcx#20360',
      resourceType: 'github_pull_request',
      title: 'Fix rename',
    });
  });

  it('treats an unquoted newline as a command separator', () => {
    const operation = normalizeGithubShellToolResult({
      data: {
        command: 'git push -u origin fix/x\ngh pr create --title "Fix x" --body "Details"',
        output: 'https://github.com/northcx/northcx/pull/20361\n',
      },
      toolName: 'Bash',
    });

    expect(operation?.params).toMatchObject({
      identifier: 'northcx/northcx#20361',
      title: 'Fix x',
    });
  });

  it('keeps a newline inside a quoted body as part of the argument', () => {
    const operation = normalizeGithubShellToolResult({
      data: {
        command: 'gh pr create --title "Fix y" --body "line one\nline two"',
        output: 'https://github.com/northcx/northcx/pull/20362\n',
      },
      toolName: 'Bash',
    });

    expect(operation?.params).toMatchObject({
      identifier: 'northcx/northcx#20362',
      title: 'Fix y',
    });
  });

  it('strips a heredoc body inside a codex login-shell wrapper', () => {
    const payload = [
      "cat > /tmp/b.md <<'EOF'",
      "It's ready",
      'EOF',
      'gh pr create --title "Fix z" --body-file /tmp/b.md',
    ].join('\n');
    const operation = normalizeGithubShellToolResult({
      data: {
        command: `/bin/zsh -lc '${payload.replaceAll("'", `'\\''`)}'`,
        exitCode: 0,
        output: 'https://github.com/northcx/northcx/pull/20363\n',
      },
      toolName: 'command_execution',
    });

    expect(operation?.params).toMatchObject({
      identifier: 'northcx/northcx#20363',
      title: 'Fix z',
    });
  });

  it('keeps a heredoc example inside a quoted body verbatim', () => {
    // A `<<` inside quotes is literal text, not a redirection — the body
    // snapshot must still mirror what was sent to GitHub.
    const body = ['Repro:', 'cat <<EOF', 'hello', 'EOF', 'Done.'].join('\n');
    const operation = normalizeGithubShellToolResult({
      data: {
        command: `gh pr create --title "Fix w" --body "${body}"`,
        output: 'https://github.com/northcx/northcx/pull/20365\n',
      },
      toolName: 'Bash',
    });

    expect(operation?.params).toMatchObject({
      identifier: 'northcx/northcx#20365',
      title: 'Fix w',
    });
    expect(operation?.params.content).toBe(body);
  });

  it('leaves a quoted `<<` without a delimiter line untouched', () => {
    const operation = normalizeGithubShellToolResult({
      data: {
        command: 'gh pr create --title "Shift a << b" --body "Details"',
        output: 'https://github.com/northcx/northcx/pull/20364\n',
      },
      toolName: 'Bash',
    });

    expect(operation?.params).toMatchObject({
      identifier: 'northcx/northcx#20364',
      title: 'Shift a << b',
    });
  });

  it('skips failed commands and non-gh shell output', () => {
    expect(
      normalizeGithubShellToolResult({
        data: { command: `gh pr create --title 'x'`, exitCode: 1, output: 'error' },
        toolName: 'command_execution',
      }),
    ).toBeNull();

    expect(
      normalizeGithubShellToolResult({
        data: { command: 'ls -la', exitCode: 0, output: 'README.md' },
        toolName: 'Bash',
      }),
    ).toBeNull();

    // A github URL merely PRINTED by a non-create/edit command must not register.
    expect(
      normalizeGithubShellToolResult({
        data: {
          command: 'gh pr view 17654',
          exitCode: 0,
          output: 'https://github.com/northcx/northcx/pull/17654',
        },
        toolName: 'command_execution',
      }),
    ).toBeNull();
  });
});

describe('normalizeGithubShellToolResult (gh CLI edge cases)', () => {
  it('ignores gh subcommands that are neither issue nor pr', () => {
    expect(
      normalizeGithubShellToolResult({
        data: { command: 'gh repo create northcx/x --public', exitCode: 0, output: '' },
        toolName: 'runCommand',
      }),
    ).toBeNull();
  });

  it('tolerates a value flag with no value at the end of the command', () => {
    const operation = normalizeGithubShellToolResult({
      data: {
        command: 'gh issue create --repo northcx/northcx --title',
        exitCode: 0,
        output: 'https://github.com/northcx/northcx/issues/88',
      },
      toolName: 'runCommand',
    });

    expect(operation?.params.identifier).toBe('northcx/northcx#88');
    expect(operation?.params.title).toBeUndefined();
  });

  it('parses the short -t/-b/-d flags on gh pr create', () => {
    const operation = normalizeGithubShellToolResult({
      data: {
        command: `gh pr create -R northcx/northcx -t 'Short flags' -b 'Body text' -d`,
        exitCode: 0,
        output: 'https://github.com/northcx/northcx/pull/99',
      },
      toolName: 'runCommand',
    });

    expect(operation?.params).toMatchObject({
      content: 'Body text',
      identifier: 'northcx/northcx#99',
      resourceType: 'github_pull_request',
      status: 'draft',
      title: 'Short flags',
    });
  });

  it('takes an entity URL positional as the edit target', () => {
    const operation = normalizeGithubShellToolResult({
      data: {
        command: `gh pr edit https://github.com/northcx/northcx/pull/9 --title 'Retitled'`,
        exitCode: 0,
        output: '',
      },
      toolName: 'runCommand',
    });

    expect(operation?.params).toMatchObject({
      changeType: 'updated',
      identifier: 'northcx/northcx#9',
      title: 'Retitled',
    });
  });

  it('captures the PR branches from --head / --base, long and short forms', () => {
    const long = runCommand(
      `gh pr create --repo northcx/northcx --head feat/work-branch --base=canary --title 'T' --body-file /tmp/body.md`,
      'https://github.com/northcx/northcx/pull/11',
    );
    expect(long?.params.metadata).toEqual({
      baseBranch: 'canary',
      headBranch: 'feat/work-branch',
      pullRequestLink: 'command',
    });

    const short = runCommand(
      `gh pr create -R northcx/northcx -H fork-owner:fix/x -B main -t 'T'`,
      'https://github.com/northcx/northcx/pull/12',
    );
    expect(short?.params.metadata).toEqual({
      baseBranch: 'main',
      headBranch: 'fork-owner:fix/x',
      pullRequestLink: 'command',
    });
  });

  it('records only the base a `gh pr edit --base` changes, and nothing without branch flags', () => {
    const retarget = runCommand(`gh pr edit 13 --repo northcx/northcx --base main`);
    expect(retarget?.params.metadata).toEqual({ baseBranch: 'main', pullRequestLink: 'command' });

    const retitle = runCommand(`gh pr edit 13 --repo northcx/northcx --title 'Retitled'`);
    // No branch flag: only the command marker, so the create-time branches survive the merge.
    expect(retitle?.params.metadata).toEqual({ pullRequestLink: 'command' });
  });

  it('never attaches branches to an issue', () => {
    const operation = runCommand(
      `gh issue create --repo northcx/northcx --title 'T' -H stray -B stray`,
      'https://github.com/northcx/northcx/issues/14',
    );

    expect(operation?.params.resourceType).toBe('github_issue');
    expect(operation?.params.metadata).toBeUndefined();
  });

  it('skips a create command that leaves no resolvable identity', () => {
    expect(
      normalizeGithubShellToolResult({
        data: { command: `gh issue create --title 'No repo'`, exitCode: 0, output: 'no url here' },
        toolName: 'runCommand',
      }),
    ).toBeNull();
  });
});

describe('normalizeGithubShellToolResult (pull-request lifecycle status)', () => {
  const lifecycle = (command: string, output: string) =>
    normalizeGithubShellToolResult(
      { data: { command, exitCode: 0, output }, toolName: 'Bash' },
      { pullRequestLifecycle: true },
    );

  it('reads a merge that landed from the command output', () => {
    const operation = lifecycle(
      'gh pr merge 42 --repo northcx/northcx --squash',
      '✓ Merged pull request northcx/northcx#42',
    );

    expect(operation?.params).toMatchObject({
      changeType: 'updated',
      identifier: 'northcx/northcx#42',
      status: 'merged',
    });
  });

  it('leaves the status alone for a merge only queued for auto-merge', () => {
    const operation = lifecycle(
      'gh pr merge 43 --repo northcx/northcx --auto --squash',
      '✓ Merged pull request northcx/northcx#43',
    );

    // Nothing merged yet: the queued auto-merge must not read as `merged`.
    expect(operation?.params.patchFields).not.toContain('status');
    expect(operation?.params.status).toBeUndefined();
  });
});
