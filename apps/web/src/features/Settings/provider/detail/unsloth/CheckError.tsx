import { Flexbox, Text } from '@lobehub/ui';
import { useTranslation } from 'react-i18next';

import type { CheckErrorRender } from '../../features/ProviderConfig/Checker';

export const CheckError: CheckErrorRender = ({ defaultError, error }) => {
  const { t } = useTranslation('modelProvider');

  if (!error) return defaultError;

  return (
    <Flexbox gap={8}>
      {defaultError}
      <Text type={'secondary'}>{t('unsloth.checker.guidance')}</Text>
    </Flexbox>
  );
};
