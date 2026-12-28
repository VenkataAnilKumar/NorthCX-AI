'use client';

import '@lobehub/ui/theme.css';
import '@lobehub/ui/global.css';
import '@lobehub/ui/style.css';
import '@/styles/global.css';
import '@/styles/northcx.css';

import { type NeutralColors, type PrimaryColors } from '@lobehub/ui';
import { ConfigProvider, FontLoader, setLobeTheme } from '@lobehub/ui';
import * as stylex from '@stylexjs/stylex';
import * as m from 'motion/react-m';
import { type ReactNode } from 'react';
import { memo, useEffect, useMemo } from 'react';

import Link from '@/components/Link';
import { DEFAULT_LANG } from '@/const/locale';
import { NORTHCX_THEME_NEUTRAL_COLOR, NORTHCX_THEME_PRIMARY_COLOR } from '@/const/theme';
import Image from '@/libs/next/Image';
import { uiResources } from '@/libs/uiResources';
import { useUserStore } from '@/store/user';
import { preferenceSelectors, userGeneralSettingsSelectors } from '@/store/user/selectors';
import { resolveEffectiveDensity } from '@/styles/density';
import { compactDensityTheme } from '@/styles/densityTheme';
import { sx } from '@/styles/sx';
import { setCookie } from '@/utils/client/cookie';

import { resolveFontFamilyOverride } from './fontFamilyOverride';
import { createPictureCdn } from './pictureCdn';

const styles = stylex.create({
  app: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    height: '100%',
    minHeight: '100dvh',
    maxHeight: '100dvh',
    overflow: { 'default': null, '@media (min-device-width: 576px)': 'hidden' },
  },
});

export interface AppThemeProps {
  children?: ReactNode;
  customFontFamily?: string;
  customFontURL?: string;
  defaultNeutralColor?: NeutralColors;
  defaultPrimaryColor?: PrimaryColors;
  globalCDN?: boolean;
}

const AppTheme = memo<AppThemeProps>(
  ({
    children,
    defaultPrimaryColor,
    defaultNeutralColor,
    globalCDN,
    customFontURL,
    customFontFamily,
  }) => {
    const [primaryColor, neutralColor, fontAntialiasing, interfaceDensity] = useUserStore((s) => [
      userGeneralSettingsSelectors.primaryColor(s),
      userGeneralSettingsSelectors.neutralColor(s),
      userGeneralSettingsSelectors.fontAntialiasing(s),
      userGeneralSettingsSelectors.interfaceDensity(s),
    ]);
    const [userFontFamily, userFontFamilyCode] = useUserStore((s) => [
      preferenceSelectors.fontFamily(s),
      preferenceSelectors.terminalFontFamily(s),
    ]);
    const { fontFamily, fontFamilyCode } = useMemo(
      () =>
        resolveFontFamilyOverride({
          customFontFamily,
          userFontFamily,
          userFontFamilyCode,
        }),
      [customFontFamily, userFontFamily, userFontFamilyCode],
    );
    useEffect(() => {
      setCookie(NORTHCX_THEME_PRIMARY_COLOR, primaryColor);
    }, [primaryColor]);

    useEffect(() => {
      setLobeTheme({
        neutralColor: neutralColor ?? defaultNeutralColor,
        primaryColor: primaryColor ?? defaultPrimaryColor,
      });
    }, [primaryColor, neutralColor, defaultPrimaryColor, defaultNeutralColor]);

    useEffect(() => {
      const { style } = document.documentElement;
      if (fontFamily) style.setProperty('--lobe-font-family', fontFamily);
      else style.removeProperty('--lobe-font-family');
      if (fontFamilyCode) style.setProperty('--lobe-font-family-code', fontFamilyCode);
      else style.removeProperty('--lobe-font-family-code');
    }, [fontFamily, fontFamilyCode]);

    useEffect(() => {
      setCookie(NORTHCX_THEME_NEUTRAL_COLOR, neutralColor);
    }, [neutralColor]);

    useEffect(() => {
      if (fontAntialiasing) delete document.documentElement.dataset.fontAntialiasing;
      else document.documentElement.dataset.fontAntialiasing = 'off';
    }, [fontAntialiasing]);

    useEffect(() => {
      const effectiveDensity = resolveEffectiveDensity(interfaceDensity);
      document.documentElement.dataset.density = effectiveDensity;
      if (effectiveDensity !== 'compact') return;
      const classes =
        stylex.props(compactDensityTheme).className?.split(/\s+/).filter(Boolean) ?? [];
      if (classes.length === 0) return;
      document.documentElement.classList.add(...classes);
      return () => document.documentElement.classList.remove(...classes);
    }, [interfaceDensity]);

    return (
      <ConfigProvider
        // The library's own fonts come from a public mirror; `northcx.css` brings ours.
        enableCustomFonts={false}
        locale={DEFAULT_LANG}
        motion={m}
        resources={uiResources}
        config={{
          aAs: Link,
          imgAs: Image,
          imgUnoptimized: true,
          customCdnFn: createPictureCdn(globalCDN ? 'unpkg' : undefined),
          proxy: 'custom',
        }}
      >
        <div {...sx(styles.app)}>
          {!!customFontURL && <FontLoader url={customFontURL} />}
          {children}
        </div>
      </ConfigProvider>
    );
  },
);

export default AppTheme;
