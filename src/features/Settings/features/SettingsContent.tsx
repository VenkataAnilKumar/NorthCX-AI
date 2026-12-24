'use client';

import { Text } from '@lobehub/ui';
import { Fragment, useEffect, useState } from 'react';

import { useCodingPlansTab } from '@/business/client/hooks/useCodingPlansTab';
import NavHeader from '@/features/NavHeader';
import SettingContainer from '@/features/Setting/SettingContainer';
import { useSettingsAnchorScroll } from '@/features/SettingsSearch/anchor';
import { useWorkspaceAwareNavigate } from '@/features/Workspace/useWorkspaceAwareNavigate';
import { SettingsTabs } from '@/store/global/initialState';
import { serverConfigSelectors, useServerConfigStore } from '@/store/serverConfig';

import { componentMap } from './componentMap';
import { getSettingsContainerMaxWidth, OWN_FRAME_TABS } from './ownFrameTabs';
import { SettingsPageActionsContext, SettingsPageActionsRow } from './SettingsPageActions';
import { useSettingsTabTitle } from './tabTitles';

const REDIRECT_MAP: Record<string, string> = {
  [SettingsTabs.Common]: SettingsTabs.Appearance,
  [SettingsTabs.ChatAppearance]: SettingsTabs.Conversation,
  [SettingsTabs.Agent]: SettingsTabs.ServiceModel,
  [SettingsTabs.TTS]: SettingsTabs.ServiceModel,
  [SettingsTabs.Image]: SettingsTabs.ServiceModel,
};

/** Plan and payment pages. They are blank where the deployment sells no plans. */
const BUSINESS_TABS = new Set<string>([
  SettingsTabs.Billing,
  SettingsTabs.CodingPlans,
  SettingsTabs.Credits,
  SettingsTabs.Plans,
  SettingsTabs.Referral,
  SettingsTabs.Usage,
]);

/** Where an address that has no page of its own goes; undefined when the tab has one. */
const redirectOf = (
  tab: string | undefined,
  { hasPlans }: { hasPlans: boolean },
): string | undefined => {
  if (!tab) return undefined;
  if (REDIRECT_MAP[tab]) return `/settings/${REDIRECT_MAP[tab]}`;
  if (!hasPlans && BUSINESS_TABS.has(tab)) return '/settings';
  // A page NorthCX does not have, such as a saved link to one that was removed.
  return tab in componentMap ? undefined : '/settings';
};

interface SettingsContentProps {
  activeTab?: string;
  mobile?: boolean;
}

const SettingsContent = ({ mobile, activeTab }: SettingsContentProps) => {
  const enableBusinessFeatures = useServerConfigStore(serverConfigSelectors.enableBusinessFeatures);
  const serverConfigInit = useServerConfigStore((s) => s.serverConfigInit);
  const navigate = useWorkspaceAwareNavigate();
  const codingPlansTab = useCodingPlansTab();
  // The optional business tab is titled by its slot; the rest by static copy.
  const staticTitle = useSettingsTabTitle(activeTab);
  const title = activeTab === SettingsTabs.CodingPlans ? codingPlansTab?.label : staticTitle;
  const [pageActions, setPageActions] = useState<HTMLElement | null>(null);

  useSettingsAnchorScroll();

  const redirectTo = redirectOf(activeTab, {
    // Until the server config lands, nobody knows whether there are plans.
    hasPlans: enableBusinessFeatures || !serverConfigInit,
  });

  useEffect(() => {
    if (redirectTo) {
      // Personal-only redirect: legacy URL aliases (common, agent, tts, image,
      // chat-appearance) map to personal-settings tabs. `escape: true` keeps the
      // user in personal context even when a workspace happens to be active.
      navigate(redirectTo, { escape: true, replace: true });
    }
  }, [redirectTo, navigate]);

  const renderComponent = (tab: string) => {
    const Component = componentMap[tab as keyof typeof componentMap];

    // The shared navigation header (desktop) or the mobile layout header shows
    // the tab title, so no tab draws a second, in-page title.
    const componentProps: { mobile?: boolean; showSettingHeader?: boolean } = {
      showSettingHeader: false,
    };
    if (
      [
        SettingsTabs.About,
        SettingsTabs.Devices,
        SettingsTabs.ServiceModel,
        SettingsTabs.Provider,
        SettingsTabs.Profile,
        SettingsTabs.Stats,
        SettingsTabs.Usage,
        SettingsTabs.Creds,
        SettingsTabs.Security,
        ...(enableBusinessFeatures
          ? [SettingsTabs.Plans, SettingsTabs.Credits, SettingsTabs.Billing, SettingsTabs.Referral]
          : []),
      ].includes(tab as any)
    ) {
      componentProps.mobile = mobile;
    }

    return <Component {...componentProps} />;
  };

  if (redirectTo) return null;

  if (mobile) {
    return activeTab ? renderComponent(activeTab) : renderComponent(SettingsTabs.Profile);
  }

  return (
    <>
      {Object.keys(componentMap).map((tabKey) => {
        if (activeTab !== tabKey) return null;
        const content = renderComponent(tabKey);
        if (OWN_FRAME_TABS.has(tabKey)) return <Fragment key={tabKey}>{content}</Fragment>;
        return (
          <Fragment key={tabKey}>
            <NavHeader styles={{ center: { alignItems: 'center' } }}>
              {title && <Text weight={500}>{title}</Text>}
            </NavHeader>
            <SettingsPageActionsContext value={pageActions}>
              <SettingContainer
                maxWidth={getSettingsContainerMaxWidth(tabKey)}
                paddingBlock={'24px 128px'}
                paddingInline={24}
              >
                {/* Page actions sit in the content column so they align with the body. */}
                <SettingsPageActionsRow ref={setPageActions} />
                {content}
              </SettingContainer>
            </SettingsPageActionsContext>
          </Fragment>
        );
      })}
    </>
  );
};

export default SettingsContent;
