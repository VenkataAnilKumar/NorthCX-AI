import { LocalSystemApiName, LocalSystemIdentifier } from '@northcx/builtin-tool-local-system';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import ToolTitle from './ToolTitle';

// ToolTitle reads the plugin namespace through react-i18next; resolve the
// runCommand label to a fixed echo so assertions can match on it verbatim.
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => (key.startsWith('builtins.') ? (key.split('.').at(-1) ?? key) : key),
  }),
}));

describe('ToolTitle', () => {
  it.each([
    { title: '沙盒交付链路问题' },
    { description: '修复沙盒权限问题', title: '沙盒交付链路问题' },
    { query: '沙盒权限' },
    { path: '/docs/沙盒说明.md' },
  ])('keeps the action label for CJK resource arguments: %j', (args) => {
    render(<ToolTitle apiName={'create_issue'} args={args} identifier={'linear'} />);

    expect(screen.getByText('create_issue')).toBeInTheDocument();
  });

  describe('model-written description rendering', () => {
    it('renders a CJK description standalone — no action label, no code font', () => {
      render(
        <ToolTitle
          apiName={LocalSystemApiName.runCommand}
          args={{ command: 'docker ps', description: '查看当前运行中的 Docker 容器' }}
          identifier={LocalSystemIdentifier}
        />,
      );

      expect(screen.getByText('查看当前运行中的 Docker 容器')).toBeInTheDocument();
      // The action label must be dropped next to a standalone description.
      expect(screen.queryByText('runCommand')).toBeNull();
    });

    it('keeps the "<label> <keyword>" shape for a latin command keyword', () => {
      render(
        <ToolTitle
          apiName={LocalSystemApiName.runCommand}
          args={{ command: 'docker ps' }}
          identifier={LocalSystemIdentifier}
        />,
      );

      expect(screen.getByText('runCommand')).toBeInTheDocument();
      expect(screen.getByText('docker ps')).toBeInTheDocument();
    });

    it('keeps the label for a latin model description (reads as a spec, not a step)', () => {
      render(
        <ToolTitle
          apiName={LocalSystemApiName.runCommand}
          args={{ command: 'ls -la', description: 'docker-compose.yaml' }}
          identifier={LocalSystemIdentifier}
        />,
      );

      expect(screen.getByText('runCommand')).toBeInTheDocument();
      expect(screen.getByText('docker-compose.yaml')).toBeInTheDocument();
    });
  });

  describe('undescribed shell commands', () => {
    // The mocked `t` echoes the last key segment: `builtins.shellCommand.read` → `read`.
    it.each([
      ['sed -n 1,80p src/a.ts 2>&1 | head -40', 'read', 'a.ts'],
      ['rg -n "TODO" src', 'search', 'TODO in src'],
      ["bunx vitest run --silent='passed-only' src/foo.test.ts", 'runTests', 'foo.test.ts'],
      ['/bin/zsh -lc "cat docs/a.md"', 'read', 'a.md'],
    ])('titles `%s` by what it does', (command, label, subject) => {
      render(<ToolTitle apiName={'Bash'} args={{ command }} identifier={'claude-code'} />);

      expect(screen.getByText(label)).toBeInTheDocument();
      expect(screen.getByText(subject)).toBeInTheDocument();
      expect(screen.queryByText('Bash')).toBeNull();
    });

    it('names an inline script by its language, without its code', () => {
      const { container } = render(
        <ToolTitle
          apiName={'Bash'}
          args={{ command: "cd /repo && python3 - <<'EOF'\nprint(1)\nEOF" }}
          identifier={'claude-code'}
        />,
      );

      expect(screen.getByText('python')).toBeInTheDocument();
      expect(container.textContent).not.toContain('EOF');
    });

    it('keeps "<label> <command line>" for a command no action describes', () => {
      render(
        <ToolTitle
          apiName={'Bash'}
          args={{ command: 'cd /repo && bun run build' }}
          identifier={'claude-code'}
        />,
      );

      expect(screen.getByText('Bash')).toBeInTheDocument();
      expect(screen.getByText('bun run build')).toBeInTheDocument();
    });

    it('leaves a described command on its description', () => {
      render(
        <ToolTitle
          apiName={LocalSystemApiName.runCommand}
          args={{ command: 'sed -n 1,80p src/a.ts', description: '查看文件开头' }}
          identifier={LocalSystemIdentifier}
        />,
      );

      expect(screen.getByText('查看文件开头')).toBeInTheDocument();
      expect(screen.queryByText('read')).toBeNull();
    });
  });
});
