'use client';

import { memo, type PropsWithChildren, useState } from 'react';
import { I18nextProvider } from 'react-i18next';

import { createWorkbenchI18n } from './createWorkbenchI18n';

const WorkbenchLocale = memo<PropsWithChildren>(({ children }) => {
  const [i18n] = useState(createWorkbenchI18n);

  if (!i18n.instance.isInitialized) void i18n.init();

  return <I18nextProvider i18n={i18n.instance}>{children}</I18nextProvider>;
});

WorkbenchLocale.displayName = 'WorkbenchLocale';

export default WorkbenchLocale;
