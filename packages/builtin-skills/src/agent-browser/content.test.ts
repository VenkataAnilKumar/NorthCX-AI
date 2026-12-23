import { describe, expect, it } from 'vitest';

import { AGENT_BROWSER_PINNED_VERSION, systemPrompt } from './content';

/** A device may not have agent-browser, so the instructions must not promise it is there. */
describe('agent-browser skill content', () => {
  it('does not claim agent-browser or Chrome is pre-installed', () => {
    expect(systemPrompt).not.toMatch(/pre-installed/i);
    expect(systemPrompt).not.toMatch(/no setup needed/i);
  });

  it('tells the model to check for the CLI and fall back to a pinned npx run', () => {
    expect(systemPrompt).toContain('command -v agent-browser');
    expect(systemPrompt).toContain(`npx -y agent-browser@${AGENT_BROWSER_PINNED_VERSION}`);
  });

  // Windows commands usually run in PowerShell, where a bare `where` is the
  // Where-Object alias and finds nothing even when the binary is installed.
  it('probes Windows with where.exe, which works in both cmd and PowerShell', () => {
    expect(systemPrompt).toContain('where.exe agent-browser');
    expect(systemPrompt).not.toMatch(/^where agent-browser/m);
  });

  it('gives a Chrome launch command for each desktop platform', () => {
    expect(systemPrompt).toContain('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
    expect(systemPrompt).toContain('google-chrome');
    expect(systemPrompt).toMatch(/chrome\.exe/);
  });
});
