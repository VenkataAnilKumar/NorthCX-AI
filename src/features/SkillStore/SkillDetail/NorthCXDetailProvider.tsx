'use client';

import { getNorthCXSkillProviderById } from '@northcx/const';
import { type ReactNode } from 'react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useToolStore } from '@/store/tool';
import { northcxSkillStoreSelectors } from '@/store/tool/selectors';
import { NorthCXSkillStatus } from '@/store/tool/slices/northcxSkillStore/types';

import { type DetailContextValue } from './DetailContext';
import { DetailContext } from './DetailContext';

interface NorthCXDetailProviderProps {
  children: ReactNode;
  identifier: string;
}

export const NorthCXDetailProvider = ({ children, identifier }: NorthCXDetailProviderProps) => {
  const { t } = useTranslation(['setting']);

  const config = useMemo(() => getNorthCXSkillProviderById(identifier), [identifier]);

  const northcxSkillServers = useToolStore(northcxSkillStoreSelectors.getServers);

  const serverState = useMemo(
    () => northcxSkillServers.find((s) => s.identifier === identifier),
    [identifier, northcxSkillServers],
  );

  const isConnected = useMemo(
    () => serverState?.status === NorthCXSkillStatus.CONNECTED,
    [serverState],
  );

  const useFetchProviderTools = useToolStore((s) => s.useFetchProviderTools);
  const providerTools = useToolStore((s) => s.northcxSkillToolsMap[identifier]);
  const { isHydrated, isValidating } = useFetchProviderTools(identifier);

  // The tool catalog is read from the store (the replica view); the hook only
  // orchestrates the fetch. `isLoading` means "nothing to show yet" — a
  // revalidation with the tools already on screen must not blank them.
  const tools = providerTools ?? [];
  const toolsLoading = !providerTools && (isValidating || !isHydrated);

  if (!config) return null;

  const { author, authorUrl, description, icon, readme, label } = config;

  const localizedDescription = t(`tools.northcxSkill.providers.${identifier}.description`, {
    defaultValue: description,
  });
  const localizedReadme = t(`tools.northcxSkill.providers.${identifier}.readme`, {
    defaultValue: readme,
  });

  const value: DetailContextValue = {
    author,
    authorUrl,
    config,
    description,
    icon,
    identifier,
    isConnected,
    label,
    localizedDescription,
    localizedReadme,
    readme,
    tools,
    toolsLoading,
  };

  return <DetailContext value={value}>{children}</DetailContext>;
};
