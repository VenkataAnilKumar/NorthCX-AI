import { genFontFamily, genFontFamilyCode } from '@lobehub/ui';

interface FontFamilyOverrideParams {
  customFontFamily?: string;
  userFontFamily?: string;
  userFontFamilyCode?: string;
}

const hasFont = (font?: string) => !!font?.trim();

export const resolveFontFamilyOverride = ({
  customFontFamily,
  userFontFamily,
  userFontFamilyCode,
}: FontFamilyOverrideParams) => ({
  fontFamily:
    hasFont(userFontFamily) || hasFont(customFontFamily)
      ? genFontFamily({ prepend: [userFontFamily, customFontFamily] })
      : undefined,
  fontFamilyCode: hasFont(userFontFamilyCode)
    ? genFontFamilyCode({ prepend: [userFontFamilyCode] })
    : undefined,
});
