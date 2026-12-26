import type {
  GithubWorkResourceType,
  ShellToolResultWorkInput,
  WorkDisplayField,
  WorkVersionMetadata,
} from '@northcx/types';
import { parseShellCommandSegments } from '@northcx/utils/shellCommandParsing';

import { WORK_DESCRIPTION_PREVIEW_LENGTH } from './internal';
import {
  type ExternalToolWorkOperation,
  sanitizeExternalUrl,
  stringValue,
} from './toolResultParsing';

/** GitHub entity vocabulary internal to this normalizer. */
type GithubWorkEntityType = 'issue' | 'pull_request';

/**
 * Builds a `patch` helper bound to a `patchFields` set: it records that a field
 * is present in the partial snapshot and returns the value only when present
 * (so absent fields stay `undefined` and don't overwrite the current snapshot).
 */
const makePatch =
  (patchFields: Set<WorkDisplayField>) =>
  <T>(field: WorkDisplayField, present: boolean, value: T): T | undefined => {
    if (present) patchFields.add(field);
    return present ? value : undefined;
  };

/** The card-preview `description` column stores capped text; the full body goes to `content`. */
const previewText = (value: unknown): string | null => {
  const text = stringValue(value);
  if (!text) return null;

  return text.length > WORK_DESCRIPTION_PREVIEW_LENGTH
    ? `${text.slice(0, WORK_DESCRIPTION_PREVIEW_LENGTH)}...`
    : text;
};

const ownerRepoFromUrl = (url: string | null): string | null => {
  if (!url) return null;

  try {
    const [owner, repo] = new URL(url).pathname.split('/').filter(Boolean);
    return owner && repo ? `${owner}/${repo}` : null;
  } catch {
    return null;
  }
};

const isOwnerRepo = (value: string | null): value is string =>
  !!value && /^[^/\s]+\/[^/\s#]+$/.test(value);

/** PR branches as version metadata; `undefined` when neither is known. */
const branchMetadata = (
  head: string | null,
  base: string | null,
): WorkVersionMetadata | undefined => {
  if (!head && !base) return undefined;

  return { ...(head && { headBranch: head }), ...(base && { baseBranch: base }) };
};

/**
 * A PR version registered from a command that named the PR. Version metadata
 * merges over the previous version's, so without its own marker it would
 * inherit `pullRequestLink: 'push'` from an earlier push link.
 */
const pullRequestCommandMetadata = (
  head: string | null,
  base: string | null,
): WorkVersionMetadata => ({ ...branchMetadata(head, base), pullRequestLink: 'command' });

const githubResourceType = (entityType: GithubWorkEntityType): GithubWorkResourceType =>
  entityType === 'issue' ? 'github_issue' : 'github_pull_request';

// ---------------------------------------------------------------------------
// gh CLI (`runCommand`) parsing
// ---------------------------------------------------------------------------

/**
 * gh flags that consume a value. Needed even for flags we don't extract, so
 * their values are not misread as positional targets (`gh issue edit 952`).
 */
const GH_VALUE_FLAGS = new Set([
  '--add-assignee',
  '--author-email',
  '--match-head-commit',
  '--subject',
  '-A',
  '--add-label',
  '--add-project',
  '--add-reviewer',
  '--assignee',
  '--base',
  '--body',
  '--body-file',
  '--head',
  '--label',
  '--milestone',
  '--project',
  '--recover',
  '--remove-assignee',
  '--remove-label',
  '--remove-project',
  '--remove-reviewer',
  '--repo',
  '--reviewer',
  '--template',
  '--title',
  '-a',
  '-B',
  '-b',
  '-F',
  '-H',
  '-l',
  '-m',
  '-p',
  '-R',
  '-r',
  '-T',
  '-t',
]);

/**
 * `gh pr merge` switches that share a short name with a value flag of
 * create/edit (`-m` milestone, `-r` reviewer): on merge they pick the method and
 * take no value, so the pull request number after them must not be swallowed.
 */
const GH_MERGE_SWITCHES = new Set(['-m', '-r']);

interface GithubEntityRef {
  entityType: GithubWorkEntityType;
  number: number;
  repo: string;
  url: string;
}

const GITHUB_ENTITY_URL_RE = /https?:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/(issues|pull)\/(\d+)/gi;

/**
 * `owner/repo#123` mentions. `gh pr merge` / `gh pr ready` print no URL, only a
 * `✓ Merged pull request owner/repo#123 (title)` line — and only to a terminal,
 * so this is a best effort on top of the command's own target.
 */
const GITHUB_ENTITY_REF_RE = /(?:^|[\s(])([\w.-]+)\/([\w.-]+)#(\d+)\b/g;

const parseGithubEntityRefs = (
  text: string | null,
  entityType: GithubWorkEntityType,
): Omit<GithubEntityRef, 'url'>[] => {
  if (!text) return [];

  return Array.from(text.matchAll(GITHUB_ENTITY_REF_RE), (match) => ({
    entityType,
    number: Number(match[3]),
    repo: `${match[1]}/${match[2]}`,
  }));
};

const parseGithubEntityUrls = (text: string | null): GithubEntityRef[] => {
  if (!text) return [];

  return Array.from(text.matchAll(GITHUB_ENTITY_URL_RE), (match) => ({
    entityType: (match[3] === 'issues' ? 'issue' : 'pull_request') as GithubWorkEntityType,
    number: Number(match[4]),
    repo: `${match[1]}/${match[2]}`,
    url: match[0],
  }));
};

/**
 * Pull request lifecycle commands, recognized only when the caller opts in
 * ({@link GithubShellNormalizeOptions.pullRequestLifecycle}). `gh pr view` /
 * `diff` / `checkout` / `review` stay out on purpose: reading or reviewing
 * someone else's pull request must not tie it to the conversation.
 */
type GhLifecycleAction = 'merge' | 'ready';

interface ParsedGhCommand {
  action: 'create' | 'edit' | GhLifecycleAction;
  /** `gh pr merge --auto` only queues the merge; `--disable-auto` cancels it. */
  autoMerge: boolean;
  /** `--base`: set on `gh pr create`, or changed by `gh pr edit`. */
  base: string | null;
  body: string | null;
  draft: boolean;
  entityType: GithubWorkEntityType;
  /** `--head`, `gh pr create` only; without it gh uses the checked-out branch, which the command text does not name. */
  head: string | null;
  repo: string | null;
  targetNumber: number | null;
  targetRef: GithubEntityRef | null;
  title: string | null;
  /** `gh pr ready --undo` turns the pull request back into a draft. */
  undo: boolean;
}

const isLifecycleAction = (action: string): action is GhLifecycleAction =>
  action === 'merge' || action === 'ready';

const parseGhSegment = (segment: string[], lifecycle: boolean): ParsedGhCommand | null => {
  if (segment[0] !== 'gh') return null;

  const noun = segment[1];
  const action = segment[2];
  if (noun !== 'issue' && noun !== 'pr') return null;
  const isLifecycle = lifecycle && noun === 'pr' && isLifecycleAction(action);
  if (action !== 'create' && action !== 'edit' && !isLifecycle) return null;

  let autoMerge = false;
  let undo = false;
  let base: string | null = null;
  let body: string | null = null;
  let draft = false;
  let head: string | null = null;
  let repoFlag: string | null = null;
  let title: string | null = null;
  const positionals: string[] = [];

  for (let i = 3; i < segment.length; i++) {
    let token = segment[i];
    let value: string | null = null;

    if (token.startsWith('--') && token.includes('=')) {
      const eq = token.indexOf('=');
      value = token.slice(eq + 1);
      token = token.slice(0, eq);
    }

    if (!token.startsWith('-')) {
      positionals.push(token);
      continue;
    }

    const takesValue = GH_VALUE_FLAGS.has(token) && !(isLifecycle && GH_MERGE_SWITCHES.has(token));
    if (value === null && takesValue) {
      value = segment[i + 1] ?? null;
      i++;
    }

    switch (token) {
      // On `gh pr merge`, -t / -b name the merge COMMIT, not the pull request.
      case '-t':
      case '--title': {
        if (!isLifecycle) title = value;
        break;
      }
      case '-b':
      case '--body': {
        if (!isLifecycle) body = value;
        break;
      }
      case '--auto':
      case '--disable-auto': {
        autoMerge = true;
        break;
      }
      case '--undo': {
        undo = true;
        break;
      }
      case '-R':
      case '--repo': {
        repoFlag = value;
        break;
      }
      case '-d':
      case '--draft': {
        draft = true;
        break;
      }
      case '-B':
      case '--base': {
        base = value;
        break;
      }
      case '-H':
      case '--head': {
        head = value;
        break;
      }
      default: {
        // Other value flags had their value consumed above; other boolean
        // flags (--web, --fill, ...) carry nothing we snapshot.
        break;
      }
    }
  }

  const repo = isOwnerRepo(repoFlag) ? repoFlag : ownerRepoFromUrl(repoFlag);

  // Edit target: `gh issue edit 952` or `gh pr edit <url>`.
  let targetNumber: number | null = null;
  let targetRef: GithubEntityRef | null = null;
  for (const positional of positionals) {
    const ref = parseGithubEntityUrls(positional)[0];
    if (ref) targetRef = ref;
    else if (/^\d+$/.test(positional)) targetNumber = Number(positional);
  }

  // Issues have no branches; drop any stray `-B` / `-H` values.
  const isPullRequest = noun === 'pr';

  return {
    action: action as ParsedGhCommand['action'],
    autoMerge,
    base: isPullRequest ? base : null,
    body,
    draft,
    entityType: isPullRequest ? 'pull_request' : 'issue',
    head: isPullRequest ? head : null,
    repo,
    targetNumber,
    targetRef,
    title,
    undo,
  };
};

/** Options for the shell-surface gh normalizer; both are off for the github skill. */
export interface GithubShellNormalizeOptions {
  /**
   * Also register `gh pr ready <n>` / `gh pr merge <n>`: touching a pull request by number ties it to the conversation.
   */
  pullRequestLifecycle?: boolean;
  /**
   * Pull requests (`owner/repo#n`) already linked to the conversation. A
   * lifecycle command that names only a number — gh resolves the repository
   * from the working directory, which the command text does not carry — is
   * matched against these; an ambiguous or unknown number registers nothing.
   */
  topicPullRequests?: string[];
}

/**
 * gh's confirmation that the merge itself happened (`✓ Merged pull request …`,
 * `Squashed and merged`, `Rebased and merged`, `… was already merged`). A
 * repository with a merge queue only queues the PR, and gh prints nothing at
 * all to a non-terminal — neither is proof it merged.
 */
const MERGE_CONFIRMED_RE = /\b(?:merged pull request|was already merged)\b/i;

/** What a lifecycle command leaves the pull request in; null when it does not say. */
const lifecycleStatus = (parsed: ParsedGhCommand, output: string | null): string | null => {
  if (parsed.action === 'merge') {
    return !parsed.autoMerge && output && MERGE_CONFIRMED_RE.test(output) ? 'merged' : null;
  }
  if (parsed.action === 'ready') return parsed.undo ? 'draft' : 'open';
  return null;
};

const resolveRepoFromTopic = (number: number, topicPullRequests: string[] = []) => {
  const repos = topicPullRequests
    .filter((identifier) => identifier.endsWith(`#${number}`))
    .map((identifier) => identifier.slice(0, identifier.lastIndexOf('#')));
  return repos.length === 1 ? repos[0] : null;
};

/**
 * Turn a shell command record (codex `command_execution`, claude-code `Bash`,
 * northcx-local-system `runCommand`) that ran `gh issue|pr create/edit` into a
 * Work. Read-only queries, comments and branch or repo operations are left out
 * on purpose. The identity is `owner/repo#number`: `gh` never prints a node_id.
 *
 * There is no toolName gate: the caller has already scoped the record to a
 * shell tool, and `toolName` carries the real provenance name.
 */
export const normalizeGithubShellToolResult = (
  params: ShellToolResultWorkInput,
  options: GithubShellNormalizeOptions = {},
): ExternalToolWorkOperation | null => {
  const { command, exitCode } = params.data;
  if (exitCode) return null;

  const segments = parseShellCommandSegments(command);
  if (!segments) return null;

  // A chained command (`git push && gh pr create ...`) reports one combined
  // stdout; the trailing URL belongs to the last gh create/edit segment.
  const parsed = segments
    .map((segment) => parseGhSegment(segment, !!options.pullRequestLifecycle))
    .findLast((segment): segment is ParsedGhCommand => !!segment);
  if (!parsed) return null;

  const isLifecycle = isLifecycleAction(parsed.action);
  // Only a NUMBERED lifecycle command counts: without one gh acts on whatever
  // branch is checked out, which says nothing about which pull request it was.
  if (isLifecycle && parsed.targetNumber === null && !parsed.targetRef) return null;

  // stdout is the source of truth for identity: `gh issue/pr create|edit`
  // prints the entity URL as its result line. Fall back to the edit target
  // in the command when stdout carries no URL.
  const output = params.data.output ?? null;
  const targetRepo =
    parsed.repo ??
    (isLifecycle && parsed.targetNumber !== null
      ? (parseGithubEntityRefs(output, parsed.entityType).find(
          (ref) => ref.number === parsed.targetNumber,
        )?.repo ?? resolveRepoFromTopic(parsed.targetNumber, options.topicPullRequests))
      : null);
  const commandRef =
    parsed.targetRef ??
    (parsed.targetNumber !== null && targetRepo
      ? {
          entityType: parsed.entityType,
          number: parsed.targetNumber,
          repo: targetRepo,
          url: null,
        }
      : null);
  // A lifecycle command prints no URL of its own, so any URL in a chained
  // command's output belongs to another segment: trust only the target.
  const ref = isLifecycle ? commandRef : (parseGithubEntityUrls(output).at(-1) ?? commandRef);
  if (!ref) return null;

  const status = isLifecycle
    ? lifecycleStatus(parsed, output)
    : parsed.action === 'create'
      ? parsed.draft
        ? 'draft'
        : 'open'
      : null;

  const identifier = `${ref.repo}#${ref.number}`;

  // Allowlist http(s) only: the url is parsed from member-controlled `gh`
  // stdout and reaches shell.openExternal on desktop.
  const safeUrl = sanitizeExternalUrl(ref.url);

  const patchFields = new Set<WorkDisplayField>(['identifier']);
  const patch = makePatch(patchFields);

  return {
    params: {
      agentId: params.agentId ?? null,
      changeType: parsed.action === 'create' ? 'created' : 'updated',
      // The FULL `--body` value (layer 3); the card preview is the capped `description`.
      content: patch('content', parsed.body !== null, parsed.body),
      cumulativeCost: params.cumulativeCost ?? null,
      cumulativeUsage: params.cumulativeUsage ?? null,
      description: patch('description', parsed.body !== null, previewText(parsed.body)),
      identifier,
      resourceId: identifier,
      resourceType: githubResourceType(ref.entityType),
      messageId: params.messageId ?? null,
      metadata:
        ref.entityType === 'pull_request'
          ? pullRequestCommandMetadata(parsed.head, parsed.base)
          : undefined,
      rootOperationId: params.rootOperationId ?? null,
      // gh only exposes --draft on create; an edit carries no status signal,
      // while merge / ready say what they left the pull request in.
      status: patch('status', status !== null, status),
      threadId: params.threadId ?? null,
      title: patch('title', parsed.title !== null, stringValue(parsed.title)),
      toolCallId: params.toolCallId ?? null,
      toolName: params.toolName,
      topicId: params.topicId ?? null,
      url: patch('url', !!safeUrl, safeUrl),
      // Evaluated last: every patch() call above must run before the set is
      // materialized (object literal properties evaluate in order).
      patchFields: Array.from(patchFields),
    },
    type: 'register',
  };
};
