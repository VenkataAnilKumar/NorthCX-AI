'use client';

import { Alert, Flexbox, Icon } from '@lobehub/ui';
import { LaptopMinimalIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/**
 * Shown instead of the install button for a server that runs only on the user's
 * computer (pure stdio, or an HTTP endpoint on localhost), which this app cannot install.
 */
const LocalOnlyGuide = () => {
  const { t } = useTranslation('discover');

  return (
    <Alert
      description={t('mcp.details.localOnly.notHere')}
      showIcon={false}
      title={
        <Flexbox horizontal align={'center'} gap={6}>
          <Icon icon={LaptopMinimalIcon} />
          {t('mcp.details.localOnly.title')}
        </Flexbox>
      }
    />
  );
};

export default LocalOnlyGuide;
