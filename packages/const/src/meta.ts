import { BRANDING_INBOX_TITLE, BRANDING_LOGO_URL } from '@northcx/business-const';
import type { MetaData } from '@northcx/types';

export const DEFAULT_AVATAR = '/avatars/agent-default.png';
export const DEFAULT_USER_AVATAR = '😀';
export const DEFAULT_SUPERVISOR_AVATAR = '🎙️';
export const DEFAULT_SUPERVISOR_ID = 'supervisor';
export const DEFAULT_BACKGROUND_COLOR = undefined;
export const DEFAULT_AGENT_META: MetaData = {};
export const DEFAULT_INBOX_TITLE = BRANDING_INBOX_TITLE;
export const DEFAULT_INBOX_AVATAR = BRANDING_LOGO_URL || '/avatars/northcx-ai.png';
export const DEFAULT_USER_AVATAR_URL = BRANDING_LOGO_URL || '/app-icons/icon-192x192.png';

/**
 * Avatars for the remaining built-in agents.
 *
 * They show the brand mark, like DEFAULT_INBOX_AVATAR. The tiles in `/avatars/*.png`
 * are used when no BRANDING_LOGO_URL is set.
 */
export const DEFAULT_AGENT_BUILDER_AVATAR = BRANDING_LOGO_URL || '/avatars/agent-builder.png';
export const DEFAULT_PAGE_AGENT_AVATAR = BRANDING_LOGO_URL || '/avatars/doc-copilot.png';
