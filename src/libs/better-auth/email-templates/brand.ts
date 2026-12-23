import { BRANDING_NAME } from '@lobechat/business-const';

import { appEnv } from '@/envs/app';

import { escapeEmailHtml } from './escape';

export interface EmailBrand {
  /** Absolute URL of a raster icon. */
  logoUrl: string;
  name: string;
}

/**
 * The app icon in `public/`. Mail clients do not render SVG, so emails use this PNG and not
 * `BRANDING_LOGO_URL`.
 */
const EMAIL_ICON_PATH = '/app-icons/icon-192x192.png';

/** A mail client has no page origin to resolve a relative address against, hence `APP_URL`. */
export const getProductEmailBrand = (): EmailBrand => ({
  logoUrl: new URL(EMAIL_ICON_PATH, appEnv.APP_URL).toString(),
  name: BRANDING_NAME,
});

/**
 * The icon before the brand name in the header of every email. Many mail clients block images
 * until the reader allows them: the alt text is styled to fit the icon's box in that state.
 */
export const getEmailBrandMarkHtml = ({ logoUrl, name }: EmailBrand) =>
  `<img src="${escapeEmailHtml(logoUrl)}" width="40" height="40" alt="${escapeEmailHtml(name)} logo" style="display: block; width: 40px; height: 40px; border: 0; border-radius: 9px; background-color: #0f2f33; color: #ffffff; font-size: 9px; line-height: 12px; text-align: center;">`;
