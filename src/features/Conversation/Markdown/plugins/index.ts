import Credential from './Credential';
import FileLink from './FileLink';
import GoalTurn from './GoalTurn';
import ImageSearchRef from './ImageSearchRef';
import Link from './Link';
import LocalFile from './LocalFile';
import LocalFileLink from './LocalFileLink';
import McpEvent from './McpEvent';
import Mention from './Mention';
import NorthCXA2ui from './NorthCXA2ui';
import NorthCXAgents from './NorthCXAgents';
import NorthCXArtifact from './NorthCXArtifact';
import NorthCXThinking from './NorthCXThinking';
import ReferDocument from './ReferDocument';
import ReferTopic from './ReferTopic';
import ScmEvent from './ScmEvent';
import Skill from './Skill';
import Task from './Task';
import Thinking from './Thinking';
import Tool from './Tool';
import { type MarkdownElement } from './type';
import UserFeedback from './UserFeedback';
import WebhookEvent from './WebhookEvent';

export type { MarkdownElement } from './type';

export const markdownElements: MarkdownElement[] = [
  Thinking,
  NorthCXArtifact,
  NorthCXA2ui,
  NorthCXThinking,
  LocalFile,
  Mention,
  ReferTopic,
  ReferDocument,
  Skill,
  Tool,
  Credential,
  Task,
  ScmEvent,
  McpEvent,
  WebhookEvent,
  GoalTurn,
  UserFeedback,
  ImageSearchRef,
  NorthCXAgents,
  LocalFileLink,
  FileLink,
  Link,
];
