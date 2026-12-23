import { BRANDING_INBOX_TITLE, BRANDING_LOGO_URL } from '@lobechat/business-const';
import type { MetaData } from '@lobechat/types';

export const DEFAULT_AVATAR = '/avatars/agent-default.png';
export const DEFAULT_USER_AVATAR = '😀';
export const DEFAULT_SUPERVISOR_AVATAR = '🎙️';
export const DEFAULT_SUPERVISOR_ID = 'supervisor';
export const DEFAULT_BACKGROUND_COLOR = undefined;
export const DEFAULT_AGENT_META: MetaData = {};
export const DEFAULT_INBOX_TITLE = BRANDING_INBOX_TITLE;

/**
 * The assistant's name as a built-in prompt spells it.
 *
 * Upstream prompts call the default assistant by shorter forms than the UI
 * title ("Lobe", "LobeAI"). Under the default title those stay exactly as they
 * are; a deployment that renamed the assistant gets its own title everywhere,
 * so the model never introduces itself by the upstream name.
 */
export const promptAssistantName = (upstreamForm: string): string =>
  (BRANDING_INBOX_TITLE as string) === 'Lobe AI' ? upstreamForm : BRANDING_INBOX_TITLE;
export const DEFAULT_INBOX_AVATAR = BRANDING_LOGO_URL || '/avatars/lobe-ai.png';
export const DEFAULT_USER_AVATAR_URL = BRANDING_LOGO_URL || '/app-icons/icon-192x192.png';

/**
 * Avatars for the remaining built-in agents.
 *
 * They show the brand mark, like DEFAULT_INBOX_AVATAR. The tiles in `/avatars/*.png`
 * are used when no BRANDING_LOGO_URL is set.
 */
export const DEFAULT_AGENT_BUILDER_AVATAR = BRANDING_LOGO_URL || '/avatars/agent-builder.png';
export const DEFAULT_PAGE_AGENT_AVATAR = BRANDING_LOGO_URL || '/avatars/doc-copilot.png';
