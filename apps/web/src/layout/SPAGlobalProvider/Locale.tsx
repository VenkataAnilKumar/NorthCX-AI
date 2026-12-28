import type { PropsWithChildren } from 'react';
import { memo, useState } from 'react';

import Editor from '@/layout/GlobalProvider/Editor';
import { createI18nNext } from '@/locales/create';

const Locale = memo<PropsWithChildren>(({ children }) => {
  const [i18n] = useState(() => createI18nNext());

  if (!i18n.instance.isInitialized) void i18n.init();

  return <Editor>{children}</Editor>;
});

Locale.displayName = 'Locale';

export default Locale;
