import { Flexbox, Text } from '@lobehub/ui';
import { type LocalSearchFilesParams } from '@northcx/electron-client-ipc';
import { type BuiltinInterventionProps } from '@northcx/types';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { LocalFolder } from '@/features/LocalFile';

import OutOfScopeWarning from '../OutOfScopeWarning';

const SearchLocalFiles = memo<BuiltinInterventionProps<LocalSearchFilesParams>>(({ args }) => {
  const { t } = useTranslation('tool');
  const { keywords, scope } = args;

  return (
    <Flexbox gap={12}>
      <OutOfScopeWarning paths={scope ? [scope] : []} />
      {scope && <LocalFolder path={scope} />}
      <Text type="secondary">
        {t('localFiles.searchFiles.keywords')}: {keywords}
      </Text>
    </Flexbox>
  );
});

SearchLocalFiles.displayName = 'SearchLocalFilesIntervention';

export default SearchLocalFiles;
