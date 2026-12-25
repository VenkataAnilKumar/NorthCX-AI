import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type { MarketplaceApp } from './catalog';

/** What an app does in one line: its blurb, localized when there is one. */
export const useAppSummary = () => {
  const { t } = useTranslation('discover');
  return useCallback(
    ({
      cliConnector,
      id,
      officialMcp,
      tool,
    }: Pick<MarketplaceApp, 'cliConnector' | 'id' | 'officialMcp' | 'tool'>) =>
      t(`apps.summary.tool.${id}`, {
        defaultValue:
          (tool?.type === 'northcx'
            ? tool.provider.description
            : (tool?.serverType.description ??
              officialMcp?.description ??
              cliConnector?.description)) ?? '',
      }),
    [t],
  );
};
