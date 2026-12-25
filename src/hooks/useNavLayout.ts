import {
  BellRingIcon,
  BookOpenIcon,
  ChartColumnIcon,
  ClipboardCheckIcon,
  CoinsIcon,
  ContactIcon,
  FlaskConicalIcon,
  HeadsetIcon,
  HomeIcon,
  InboxIcon,
  MessagesSquareIcon,
  PlugIcon,
  ScaleIcon,
  ScrollTextIcon,
  SearchIcon,
  UsersIcon,
  WorkflowIcon,
} from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { getRouteById } from '@/config/routes';
import { getMarketplaceEntryPath, MARKETPLACE_SEGMENT } from '@/features/Marketplace/paths';
import { useCan } from '@/northcx/shared/data';
import { useGlobalStore } from '@/store/global';
import { SidebarTabKey } from '@/store/global/initialState';
import { featureFlagsSelectors, useServerConfigStore } from '@/store/serverConfig';
import { useUserStore } from '@/store/user';
import { labPreferSelectors } from '@/store/user/selectors';

export interface NavItem {
  /** First path segment that marks this item active, when it differs from `key`. */
  activeTab?: string;
  additionalActiveTabs?: string[];
  /** Heading of the sidebar group the item belongs to. */
  group?: 'Build' | 'Improve' | 'Manage' | 'Work';
  hidden?: boolean;
  icon: any;
  isNew?: boolean;
  key: string;
  onClick?: () => void;
  title: string;
  url?: string;
}

export interface NavLayout {
  bottomMenuItems: NavItem[];
  footer: {
    hideGitHub: boolean;
    layout: 'expanded' | 'compact';
    showEvalEntry: boolean;
    showSettingsEntry: boolean;
  };
  topNavItems: NavItem[];
  userPanel: {
    showDataImporter: boolean;
    showMemory: boolean;
  };
}

export const useNavLayout = (): NavLayout => {
  const { t } = useTranslation(['common', 'chat']);
  const toggleCommandMenu = useGlobalStore((s) => s.toggleCommandMenu);
  const { showMarket, hideGitHub } = useServerConfigStore(featureFlagsSelectors);
  const enableProjects = useUserStore(labPreferSelectors.enableProjects);
  const canManageKeys = useCan('keys:manage');
  const canReadAudit = useCan('audit:read');
  const canReadFigures = useCan('insights:read');

  const topNavItems = useMemo(
    () =>
      [
        {
          icon: SearchIcon,
          key: 'search',
          onClick: () => toggleCommandMenu(true),
          title: t('tab.search'),
        },
        {
          icon: HomeIcon,
          key: SidebarTabKey.Home,
          title: t('tab.home'),
          url: '/',
        },
        {
          group: 'Work',
          icon: InboxIcon,
          key: SidebarTabKey.Inbox,
          title: 'Inbox',
          url: '/inbox',
        },
        {
          group: 'Work',
          icon: MessagesSquareIcon,
          key: SidebarTabKey.Conversations,
          title: 'Conversations',
          url: '/conversations',
        },
        {
          group: 'Work',
          icon: ContactIcon,
          key: SidebarTabKey.Customers,
          title: 'Customers',
          url: '/customers',
        },
        {
          group: 'Work',
          icon: getRouteById('tasks')!.icon,
          additionalActiveTabs: ['goals', 'goal', 'task'],
          key: SidebarTabKey.Tasks,
          title: t('tab.goalsAndTasks', { ns: 'chat' }),
          url: '/tasks',
        },
        {
          group: 'Build',
          icon: HeadsetIcon,
          key: SidebarTabKey.CustomerAgents,
          title: 'Agents',
          url: '/customer-agents',
        },
        {
          group: 'Build',
          icon: BookOpenIcon,
          key: SidebarTabKey.Knowledge,
          title: 'Knowledge',
          url: '/knowledge',
        },
        {
          group: 'Build',
          icon: FlaskConicalIcon,
          key: SidebarTabKey.Simulations,
          title: 'Simulations',
          url: '/simulations',
        },
        {
          group: 'Build',
          icon: WorkflowIcon,
          key: SidebarTabKey.Automations,
          title: 'Automations',
          url: '/automations',
        },
        {
          group: 'Build',
          icon: ScaleIcon,
          key: SidebarTabKey.Policies,
          title: 'Policies',
          url: '/policies',
        },
        {
          group: 'Improve',
          icon: ClipboardCheckIcon,
          key: SidebarTabKey.Quality,
          title: 'Quality',
          url: '/quality',
        },
        {
          group: 'Improve',
          icon: ChartColumnIcon,
          key: SidebarTabKey.Analytics,
          title: 'Analytics',
          url: '/analytics',
        },
        {
          group: 'Improve',
          hidden: !canReadFigures,
          icon: BellRingIcon,
          key: SidebarTabKey.Alerts,
          title: 'Alerts',
          url: '/alerts',
        },
        {
          group: 'Manage',
          hidden: !canManageKeys,
          icon: UsersIcon,
          key: SidebarTabKey.People,
          title: 'People and keys',
          url: '/people',
        },
        {
          group: 'Manage',
          hidden: !canManageKeys,
          icon: PlugIcon,
          key: SidebarTabKey.Connections,
          title: 'Connections',
          url: '/connections',
        },
        {
          group: 'Manage',
          hidden: !canReadFigures,
          icon: CoinsIcon,
          key: SidebarTabKey.Costs,
          title: 'AI costs',
          url: '/costs',
        },
        {
          group: 'Manage',
          hidden: !canReadAudit,
          icon: ScrollTextIcon,
          key: SidebarTabKey.AuditLog,
          title: 'Audit log',
          url: '/audit-log',
        },
        {
          // Keyed `project` to match the sidebar layout id; the page is `/projects`.
          activeTab: 'projects',
          hidden: !enableProjects,
          icon: getRouteById('project')!.icon,
          key: 'project',
          title: t('tab.projects'),
          url: '/projects',
        },
        {
          icon: getRouteById('resource')!.icon,
          key: SidebarTabKey.Resource,
          title: t('tab.resource'),
          url: '/resource',
        },
      ] as NavItem[],
    [t, toggleCommandMenu, enableProjects, canManageKeys, canReadAudit, canReadFigures],
  );

  const bottomMenuItems = useMemo(
    () =>
      [
        // With the market off, installed tools and connectors open from Settings.
        {
          activeTab: MARKETPLACE_SEGMENT,
          hidden: !showMarket,
          icon: getRouteById('community')!.icon,
          key: SidebarTabKey.Community,
          title: t('tab.marketplace'),
          url: getMarketplaceEntryPath(showMarket),
        },
      ] as NavItem[],
    [t, showMarket],
  );

  const footer = useMemo(
    () => ({
      hideGitHub: !!hideGitHub,
      layout: 'compact' as const,
      showEvalEntry: false,
      showSettingsEntry: true,
    }),
    [hideGitHub],
  );

  const userPanel = useMemo(
    () => ({
      showDataImporter: false,
      // Memory is reached through Settings; keep the user dropdown focused on
      // account / settings.
      showMemory: false,
    }),
    [],
  );

  return { bottomMenuItems, footer, topNavItems, userPanel };
};
