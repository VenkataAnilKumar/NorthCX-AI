import type { ISandboxService, SandboxExportFileResult } from '@northcx/builtin-tool-cloud-sandbox';
import type { NorthCXDatabase } from '@northcx/database';
import type { AgentShareVisitorContext } from '@northcx/types';

import type { FileService } from '@/server/services/file';

export interface SandboxServiceOptions {
  /**
   * Who is using a temporary sandbox: the agent's run (`agent`, the default),
   * whose files are what the Files panel shows, or someone reading what it left
   * (`viewer` — a preview, the panel's own listing). A viewer's call that finds
   * the session recreated means the agent's files are gone; an agent's call
   * that does means the agent is working in the new one.
   */
  activity?: 'agent' | 'viewer';
  /** Set for Agent Share visitor runs; image previews get the same `metadata.agentShare` provenance as other visitor file writes. */
  agentShareVisitor?: Pick<AgentShareVisitorContext, 'shareId' | 'visitorUserId'>;
  fileService?: FileService;
  /** Used to look up topic/session files when bootstrapping the sandbox. */
  serverDB?: NorthCXDatabase;
  topicId: string;
  userId: string;
}

export interface SandboxProviderCapabilities {
  backgroundCommands: boolean;
  // A status check must not consume output the agent has not read yet.
  commandOutputPeek?: boolean;
  exportFile: boolean;
  files: boolean;
  languages: string[];
  persistentSession: boolean;
  shell: boolean;
  skillScripts: boolean;
}

export interface SandboxProvider extends Pick<ISandboxService, 'callTool'> {
  readonly capabilities: SandboxProviderCapabilities;

  exportFileToUploadUrl: (
    request: SandboxProviderFileExportRequest,
  ) => Promise<SandboxProviderFileExportResult>;
}

export interface SandboxService extends ISandboxService {
  readonly capabilities: SandboxProviderCapabilities;
}

export interface SandboxFileExporter {
  exportAndUploadFile: (
    path: string,
    filename: string,
    options?: { storageName?: string },
  ) => Promise<SandboxExportFileResult>;
}

export interface SandboxProviderFileExportRequest {
  filename: string;
  path: string;
  uploadHeaders?: Record<string, string>;
  uploadUrl: string;
}

export interface SandboxProviderFileExportResult {
  error?: SandboxExportFileResult['error'];
  mimeType?: string;
  result?: Record<string, unknown>;
  size?: number;
  success: boolean;
}

export interface SandboxCommandResult {
  /** Undefined while the command is still running. */
  exitCode?: number;
  output: string;
  /** The provider recreated the workspace before executing this command. */
  sessionExpiredAndRecreated?: boolean;
  /** Handle for polling a still-running command with `getCommandOutput`. */
  shellId?: string;
  stderr?: string;
  success: boolean;
}
