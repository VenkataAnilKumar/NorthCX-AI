import { type NorthCXSessions } from '@/types/session';

export interface SessionState {
  activeAgentId?: string;
  /**
   * @title Current active session
   * @description The session currently being edited or viewed
   */
  activeId: string;
  /**
   * whether all agents drawer is open
   */
  allAgentsDrawerOpen: boolean;
  defaultSessions: NorthCXSessions;
  /**
   * @title Whether the agent panel is pinned
   * @description Controls the agent panel pinning state in the UI layout
   */
  isAgentPinned: boolean;
  isSearching: boolean;
  pinnedSessions: NorthCXSessions;
  /**
   * @title Session ID being renamed
   * @description Used to control the display state of the session rename modal
   */
  sessionRenamingId: string | null;
  /**
   * it means defaultSessions
   */
  sessions: NorthCXSessions;
  sessionSearchKeywords?: string;
  /**
   * @title Session ID being updated
   * @description Used to display loading state when session is being updated
   */
  sessionUpdatingId: string | null;
}

export const initialSessionState: SessionState = {
  activeId: 'inbox',
  allAgentsDrawerOpen: false,
  defaultSessions: [],
  isAgentPinned: false,
  isSearching: false,
  pinnedSessions: [],
  sessionRenamingId: null,
  sessionUpdatingId: null,
  sessions: [],
};
