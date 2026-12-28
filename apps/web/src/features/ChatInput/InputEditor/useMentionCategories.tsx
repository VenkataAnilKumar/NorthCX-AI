import { Icon } from '@lobehub/ui';
import { SkillsIcon } from '@lobehub/ui/icons';
import { agentDisplayName } from '@northcx/types';
import isEqual from 'fast-deep-equal';
import { Bot, Lock, MessageSquareText, Users, Wrench } from 'lucide-react';
import { memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import Avatar from '@/components/Avatar';
import type { SidebarAgentItem } from '@/database/repositories/home';
import { agentOwnedSkillActions } from '@/store/agentOwnedSkill';
import { useChatStore } from '@/store/chat';
import { topicSelectors } from '@/store/chat/selectors';
import { useGlobalStore } from '@/store/global';
import { systemStatusSelectors } from '@/store/global/selectors';
import { useHomeStore } from '@/store/home';
import { homeAgentListSelectors } from '@/store/home/selectors';
import { useToolStore } from '@/store/tool';

import { useAgentId } from '../hooks/useAgentId';
import { useChatInputStore } from '../store';
import { useAgentSkillChoices } from './ActionTag/agentSkillChoices';
import { useInstalledSkillsAndTools } from './ActionTag/useInstalledSkillsAndTools';
import MentionItemIcon from './MentionItemIcon';
import { mentionLabel } from './mentionLabel';
import type { MentionCategory } from './MentionMenu/types';

const MAX_TOPIC_LABEL = 50;
type MenuOptionWithMetadata = { key: string; metadata?: Record<string, unknown> };

/**
 * Starts the syncs behind the mention menu's sources without rendering
 * anything. Render it next to the editor that calls `useMentionCategories`.
 *
 * The syncs live in this leaf on purpose: every sync hook re-renders its caller
 * on each fetch-lifecycle flip (hydrated, validating, settled), and the editor
 * is the most expensive component of the composer. `useMentionCategories`
 * reads the synced rows from the stores, so only real data changes reach it.
 *
 * The syncs stay off until `enabled`: the editor turns it on when the mention
 * menu first opens, so a conversation that never uses `@` fetches none of
 * these lists.
 */
export const useMentionSourceSync = (enabled: boolean) => {
  // The installed-skill list is otherwise only fetched by skill settings pages.
  const useFetchAgentSkills = useToolStore((s) => s.useFetchAgentSkills);
  useFetchAgentSkills(enabled);

  // The agent's own skills (registry skills and legacy document bundles), the
  // same per-agent replicas the `/` menu and the sidebar's skills tab read.
  // Group chats mention members instead, so they fetch neither list.
  const agentId = useAgentId();
  const isGroupChat = useChatInputStore((s) => !!s.mentionItems);
  const ownSkillsAgentId = enabled && !isGroupChat ? agentId : undefined;
  useToolStore((s) => s.useFetchAgentDocumentSkills)(ownSkillsAgentId);
  agentOwnedSkillActions.useFetchSkillList(ownSkillsAgentId);
};

export const MentionSourceSync = memo<{ enabled: boolean }>(({ enabled }) => {
  useMentionSourceSync(enabled);
  return null;
});

MentionSourceSync.displayName = 'MentionSourceSync';

export const useMentionCategories = (): MentionCategory[] => {
  const { t } = useTranslation('chat');
  const currentAgentId = useAgentId();
  const pinnedAgents = useHomeStore(homeAgentListSelectors.pinnedAgents, isEqual);
  const workspaceGroups = useHomeStore(homeAgentListSelectors.agentGroups, isEqual);
  const workspaceUngrouped = useHomeStore(homeAgentListSelectors.ungroupedAgents, isEqual);
  const privateGroups = useHomeStore(homeAgentListSelectors.privateAgentGroups, isEqual);
  const privatePinned = useHomeStore(homeAgentListSelectors.privatePinnedAgents, isEqual);
  const privateUngrouped = useHomeStore(homeAgentListSelectors.privateUngroupedAgents, isEqual);

  const topicPageSize = useGlobalStore(systemStatusSelectors.topicPageSize);
  const topicsSelector = useMemo(
    () => topicSelectors.displayTopicsForSidebar(topicPageSize),
    [topicPageSize],
  );
  const topics = useChatStore(topicsSelector);
  const activeTopicId = useChatStore((s) => s.activeTopicId);

  const externalMentionItems = useChatInputStore((s) => s.mentionItems);
  const isGroupChat = !!externalMentionItems;

  const enabledSkills = useInstalledSkillsAndTools();
  // Group chats mention members, not this agent's own skills.
  const agentSkills = useAgentSkillChoices(isGroupChat ? undefined : currentAgentId);

  return useMemo(() => {
    const categories: MentionCategory[] = [];

    const toItem = (agent: SidebarAgentItem) => {
      const name = agent.name?.trim();
      const title = agent.title?.trim();
      const description = agent.description?.trim();
      const displayName = agentDisplayName(agent, 'Untitled Agent');
      // The headline slot holds the personal name; the role only moves to the
      // secondary slot when a name occupies the headline — otherwise the role IS
      // the headline and repeating it would read "架构工程师 · 架构工程师".
      const secondary = [name ? title : undefined, description].filter(Boolean).join(' · ');

      return {
        icon: (
          <Avatar
            avatar={typeof agent.avatar === 'string' ? agent.avatar : undefined}
            background={agent.backgroundColor ?? undefined}
            size={24}
          />
        ),
        key: `agent-${agent.id}`,
        label: mentionLabel(displayName, secondary),
        metadata: {
          id: agent.id,
          // The rendered label is a ReactNode; keep the plain-text identity here
          // for the inserted chip (`mentionOnSelect`) and for Fuse search.
          label: displayName,
          searchText: [name, title, description].filter(Boolean).join(' '),
          timestamp: agent.updatedAt ? new Date(agent.updatedAt).getTime() : 0,
          type: 'agent' as const,
        },
      };
    };

    const dedupeAgents = (list: SidebarAgentItem[]): SidebarAgentItem[] => {
      const seen = new Set<string>();
      const out: SidebarAgentItem[] = [];
      for (const a of list) {
        if (a.type !== 'agent') continue;
        if (a.id === currentAgentId || seen.has(a.id)) continue;
        seen.add(a.id);
        out.push(a);
      }
      return out;
    };

    // --- Agents (non-group only). Split private vs workspace so the picker
    // mirrors the sidebar's bucketing instead of mixing other members'
    // workspace agents with the caller's own private ones. ---
    if (!isGroupChat) {
      // Compute the caller-owned private id set from the raw home-store
      // selectors BEFORE dedupe: dedupeAgents drops `currentAgentId` from the
      // candidate lists (so the picker never suggests self-mention), but the
      // gate needs to see the current agent to recognize it as private. Using
      // the dedupe result would make `isCurrentContextPrivate` always false
      // even inside the caller's own private agent — the bug this fixes.
      const privateAgentIds = new Set<string>();
      for (const g of privateGroups) for (const a of g.items) privateAgentIds.add(a.id);
      for (const a of privatePinned) privateAgentIds.add(a.id);
      for (const a of privateUngrouped) privateAgentIds.add(a.id);

      const workspaceCandidates = dedupeAgents([
        ...pinnedAgents,
        ...workspaceGroups.flatMap((g) => g.items),
        ...workspaceUngrouped,
      ]);
      const privateCandidates = dedupeAgents([
        ...privatePinned,
        ...privateGroups.flatMap((g) => g.items),
        ...privateUngrouped,
      ]);

      // Ownership-and-visibility gate for the private bucket. Once a mention
      // fires it becomes a `callAgent` tool-call in the current topic, and
      // topic/message rows are workspace-scoped without visibility — so the
      // sub-agent's assistant output would land in a topic that every
      // workspace member can read. Only expose private agents when the parent
      // context is itself a caller-owned private agent; then the topic is
      // effectively invisible to the rest of the workspace and the private
      // invariant holds.
      const isCurrentContextPrivate = !!currentAgentId && privateAgentIds.has(currentAgentId);
      // Every candidate stays searchable; the menu caps what it renders
      // (`limitMentionGroups`), private sections first.
      const privateItems = isCurrentContextPrivate ? privateCandidates.map(toItem) : [];
      const workspaceItems = workspaceCandidates.map(toItem);

      if (privateItems.length > 0) {
        categories.push({
          id: 'agent-private',
          icon: <Icon icon={Lock} />,
          items: privateItems,
          label: t('mention.category.privateAgents'),
        });
      }

      if (workspaceItems.length > 0) {
        // Keep the legacy `id: 'agent'` so downstream consumers that key off the
        // category id (e.g. analytics, selection routing) keep working when the
        // user has no private agents.
        const id = privateItems.length > 0 ? 'agent-workspace' : 'agent';
        const label =
          privateItems.length > 0
            ? t('mention.category.workspaceAgents')
            : t('mention.category.agents');
        categories.push({
          id,
          icon: <Icon icon={Bot} />,
          items: workspaceItems,
          label,
        });
      }
    }

    // --- Members (group chat only) ---
    if (isGroupChat && Array.isArray(externalMentionItems)) {
      const items = externalMentionItems
        .filter((item): item is MenuOptionWithMetadata => 'key' in item && !!item.key)
        .map((item) => ({
          ...item,
          metadata: Object.assign({ timestamp: 0, type: 'member' as const }, item.metadata),
        }));

      if (items.length > 0) {
        categories.push({
          id: 'member',
          icon: <Icon icon={Users} />,
          items,
          label: t('mention.category.members'),
        });
      }
    }

    // --- Topics ---
    if (topics && topics.length > 0) {
      const items = topics
        .filter((t) => t.id !== activeTopicId)
        .map((topic) => {
          const title = topic.title || t('topic.defaultTitle');
          const label =
            title.length > MAX_TOPIC_LABEL ? `${title.slice(0, MAX_TOPIC_LABEL)}...` : title;
          return {
            icon: <Icon icon={MessageSquareText} />,
            key: `topic-${topic.id}`,
            label,
            metadata: {
              topicId: topic.id,
              topicTitle: topic.title,
              timestamp: topic.updatedAt || 0,
              type: 'topic' as const,
            },
          };
        });

      if (items.length > 0) {
        categories.push({
          id: 'topic',
          icon: <Icon icon={MessageSquareText} />,
          items,
          label: t('mention.category.topics'),
        });
      }
    }

    // --- Skills ---
    // The agent's own skills first (registry and legacy document bundles, one
    // per `agent-skills:<name>` identifier), then the installed ones.
    const agentSkillItems = agentSkills.map((skill) => ({
      icon: <MentionItemIcon category={'skill'} label={skill.label} />,
      key: `agent-skill-${skill.identifier}`,
      label: skill.label,
      metadata: {
        actionCategory: 'agentSkill' as const,
        actionType: skill.identifier,
        description: skill.description,
        timestamp: 0,
        type: 'skill' as const,
      },
    }));
    const skillItems = enabledSkills.filter((s) => s.category === 'skill');
    if (agentSkillItems.length > 0 || skillItems.length > 0) {
      categories.push({
        id: 'skill',
        icon: <Icon icon={SkillsIcon} />,
        items: [
          ...agentSkillItems,
          ...skillItems.map((item) => ({
            icon: <MentionItemIcon avatar={item.icon} category={'skill'} label={item.label} />,
            key: `skill-${item.type}`,
            label: item.label,
            metadata: {
              actionCategory: item.category,
              actionType: item.type,
              description: item.description,
              timestamp: 0,
              type: 'skill' as const,
            },
          })),
        ],
        label: t('mention.category.skills'),
      });
    }

    // --- Tools ---
    const toolItems = enabledSkills.filter((s) => s.category === 'tool');
    if (toolItems.length > 0) {
      categories.push({
        id: 'tool',
        icon: <Icon icon={Wrench} />,
        items: toolItems.map((item) => ({
          icon: <MentionItemIcon avatar={item.icon} category={'tool'} label={item.label} />,
          key: `tool-${item.type}`,
          label: item.label,
          metadata: {
            actionCategory: item.category,
            actionType: item.type,
            description: item.description,
            timestamp: 0,
            type: 'tool' as const,
          },
        })),
        label: t('mention.category.tools'),
      });
    }

    return categories;
  }, [
    pinnedAgents,
    workspaceGroups,
    workspaceUngrouped,
    privateGroups,
    privatePinned,
    privateUngrouped,
    currentAgentId,
    topics,
    activeTopicId,
    isGroupChat,
    externalMentionItems,
    enabledSkills,
    agentSkills,
    t,
  ]);
};
