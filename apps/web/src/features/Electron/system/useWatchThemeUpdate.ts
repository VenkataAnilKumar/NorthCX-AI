import { useWatchBroadcast } from '@northcx/electron-client-ipc';
import { useTheme } from 'next-themes';
import { useEffect } from 'react';

import { isDesktop } from '@/const/version';
import { useElectronStore } from '@/store/electron';
import { ensureElectronIpc } from '@/utils/electron/ipc';

export const useWatchThemeUpdate = () => {
  const [updateElectronAppState] = useElectronStore((s) => [s.updateElectronAppState]);

  useWatchBroadcast('systemThemeChanged', ({ themeMode }) => {
    updateElectronAppState({ systemAppearance: themeMode });
  });

  const { theme } = useTheme();

  useEffect(() => {
    if (!isDesktop) return;
    if (!theme) return;

    (async () => {
      try {
        await ensureElectronIpc().system.updateThemeModeHandler(
          theme as 'dark' | 'light' | 'system',
        );
      } catch {
        // Ignore errors in non-electron environment
      }
    })();
  }, [theme]);
};
