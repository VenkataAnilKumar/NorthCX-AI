'use client';

import { memo, type PropsWithChildren, useState } from 'react';

import { createAuthI18n } from './createAuthI18n';

const AuthLocale = memo<PropsWithChildren>(({ children }) => {
  const [i18n] = useState(() => createAuthI18n());

  if (!i18n.instance.isInitialized) {
    i18n.init();
  }

  return children;
});

AuthLocale.displayName = 'AuthLocale';

export default AuthLocale;
