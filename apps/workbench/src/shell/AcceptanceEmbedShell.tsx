'use client';

import { type PropsWithChildren, useEffect, useState } from 'react';

import NextThemeProvider from '@/layout/GlobalProvider/NextThemeProvider';

import {
  type AcceptanceEmbedTheme,
  getReferrerOrigin,
  parseAcceptanceConfigureMessage,
} from './acceptanceEmbed';
import WorkbenchShell from './WorkbenchShell';

interface AcceptanceEmbedShellProps extends PropsWithChildren {
  embed: boolean;
  initialTheme?: AcceptanceEmbedTheme;
  resources?: Record<string, unknown>;
}

const AcceptanceEmbedShell = ({
  children,
  embed,
  initialTheme,
  resources,
}: AcceptanceEmbedShellProps) => {
  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => setTheme(initialTheme), [initialTheme]);

  useEffect(() => {
    if (!embed || window.parent === window) return;

    const trustedOrigin = getReferrerOrigin(document.referrer);
    if (!trustedOrigin) return;

    const handleMessage = (event: MessageEvent) => {
      const config = parseAcceptanceConfigureMessage(event, window.parent, trustedOrigin);
      if (config) setTheme(config.theme);
    };

    window.addEventListener('message', handleMessage);
    window.parent.postMessage({ type: 'northcx:acceptance:ready' }, trustedOrigin);

    return () => window.removeEventListener('message', handleMessage);
  }, [embed]);

  return (
    <NextThemeProvider forcedTheme={embed ? theme : undefined}>
      <WorkbenchShell resources={resources}>{children}</WorkbenchShell>
    </NextThemeProvider>
  );
};

export default AcceptanceEmbedShell;
