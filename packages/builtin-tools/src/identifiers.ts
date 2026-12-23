import { A2uiManifest } from '@northcx/builtin-tool-a2ui';
import { AcceptanceEvidenceManifest } from '@northcx/builtin-tool-acceptance-evidence';
import { NorthCXActivatorManifest } from '@northcx/builtin-tool-activator';
import { AgentBuilderManifest } from '@northcx/builtin-tool-agent-builder';
import { AgentDocumentsManifest } from '@northcx/builtin-tool-agent-documents';
import { AgentManagementManifest } from '@northcx/builtin-tool-agent-management';
import {
  agentSignalFeedbackIntentManifest,
  agentSignalReflectionManifest,
  agentSignalReviewManifest,
  agentSignalSkillCuratorManifest,
  agentSignalSkillManagementManifest,
} from '@northcx/builtin-tool-agent-signal';
import { ArtboardManifest } from '@northcx/builtin-tool-artboard';
import { AttachmentsManifest } from '@northcx/builtin-tool-attachments';
import { AuvManifest } from '@northcx/builtin-tool-auv';
import { BrowserManifest } from '@northcx/builtin-tool-browser';
import { CalculatorManifest } from '@northcx/builtin-tool-calculator/manifest';
import { CanvasManifest } from '@northcx/builtin-tool-canvas';
import { CloudSandboxManifest } from '@northcx/builtin-tool-cloud-sandbox';
import { CredsManifest } from '@northcx/builtin-tool-creds';
import { DashboardManifest } from '@northcx/builtin-tool-dashboard';
import {
  GoalManifest,
  GoalReportManifest,
  GoalSupervisorManifest,
} from '@northcx/builtin-tool-goal';
import { GroupAgentBuilderManifest } from '@northcx/builtin-tool-group-agent-builder';
import { GroupManagementManifest } from '@northcx/builtin-tool-group-management';
import { ImageGenerationManifest } from '@northcx/builtin-tool-image-generation';
import { KnowledgeBaseManifest } from '@northcx/builtin-tool-knowledge-base';
import { LocalSystemManifest } from '@northcx/builtin-tool-local-system';
import { McpEventsManifest } from '@northcx/builtin-tool-mcp-events';
import { MemoryManifest } from '@northcx/builtin-tool-memory';
import { NorthCXAgentManifest } from '@northcx/builtin-tool-northcx-agent';
import { NotebookManifest } from '@northcx/builtin-tool-notebook';
import { PageAgentManifest } from '@northcx/builtin-tool-page-agent';
import { ProjectManifest } from '@northcx/builtin-tool-project';
import { selfFeedbackIntentManifest } from '@northcx/builtin-tool-self-iteration';
import { SkillStoreManifest } from '@northcx/builtin-tool-skill-store';
import { SkillsManifest } from '@northcx/builtin-tool-skills';
import { UserInteractionManifest } from '@northcx/builtin-tool-user-interaction';
import { VerifyToolManifest } from '@northcx/builtin-tool-verify';
import { VideoGenerationManifest } from '@northcx/builtin-tool-video-generation';
import { WebBrowsingManifest } from '@northcx/builtin-tool-web-browsing';
import { WebhookDeliveryManifest, WebhookManifest } from '@northcx/builtin-tool-webhook';
import { WorkManifest } from '@northcx/builtin-tool-work';
import { businessBuiltinTools } from '@northcx/business-builtin-tools';

export const builtinToolIdentifiers: string[] = [
  McpEventsManifest.identifier,
  WebhookManifest.identifier,
  WebhookDeliveryManifest.identifier,
  WorkManifest.identifier,
  ...businessBuiltinTools.map((tool) => tool.identifier),
  A2uiManifest.identifier,
  AcceptanceEvidenceManifest.identifier,
  AgentBuilderManifest.identifier,
  AgentDocumentsManifest.identifier,
  AgentManagementManifest.identifier,
  ArtboardManifest.identifier,
  ProjectManifest.identifier,
  AttachmentsManifest.identifier,
  AuvManifest.identifier,
  CalculatorManifest.identifier,
  CanvasManifest.identifier,
  CloudSandboxManifest.identifier,
  CredsManifest.identifier,
  DashboardManifest.identifier,
  GroupAgentBuilderManifest.identifier,
  GroupManagementManifest.identifier,
  GoalManifest.identifier,
  GoalSupervisorManifest.identifier,
  GoalReportManifest.identifier,
  ImageGenerationManifest.identifier,
  VideoGenerationManifest.identifier,
  KnowledgeBaseManifest.identifier,
  BrowserManifest.identifier,
  LocalSystemManifest.identifier,
  MemoryManifest.identifier,
  NotebookManifest.identifier,
  PageAgentManifest.identifier,
  selfFeedbackIntentManifest.identifier,
  agentSignalReviewManifest.identifier,
  agentSignalReflectionManifest.identifier,
  agentSignalFeedbackIntentManifest.identifier,
  agentSignalSkillManagementManifest.identifier,
  agentSignalSkillCuratorManifest.identifier,
  SkillsManifest.identifier,
  SkillStoreManifest.identifier,
  NorthCXActivatorManifest.identifier,
  WebBrowsingManifest.identifier,
  UserInteractionManifest.identifier,
  NorthCXAgentManifest.identifier,
  VerifyToolManifest.identifier,
];
