'use client';

import { memo, type PropsWithChildren, useState } from 'react';

import { createShareI18n, type ShareResources } from './createShareI18n';

interface ShareLocaleProps extends PropsWithChildren {
  resources?: ShareResources;
}

const ShareLocale = memo<ShareLocaleProps>(({ children, resources }) => {
  const [i18n] = useState(() => createShareI18n(resources));

  if (!i18n.instance.isInitialized) void i18n.init({ initAsync: !resources });

  return children;
});

ShareLocale.displayName = 'ShareLocale';

export default ShareLocale;
