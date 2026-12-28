// Deep import on purpose: the package root barrel uses extensionless relative
// imports that Node's type-stripping loader (which evaluates externalized
// config-time imports) cannot resolve. branding.ts is a dependency-free leaf
// exposed via the './branding' subpath — keep it import-free.
import { BRANDING_LOGO_URL, BRANDING_NAME } from '@northcx/business-const/branding';
import type { Plugin } from 'vite';

const LOADING_BRAND_BLOCK = /<div id="loading-brand"[^>]*>[\S\s]*?<\/div>/;

const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/**
 * Replace the hardcoded NorthCX wordmark in the static loading screen with the
 * custom brand name, so white-label deployments (BRANDING_NAME !== 'NorthCX')
 * never flash the NorthCX logo before the SPA boots. No-op for the default
 * branding.
 */
export const customBrandingLoadingScreen = (): Plugin => ({
  name: 'custom-branding-loading-screen',
  transformIndexHtml: {
    handler(html) {
      if (BRANDING_NAME === 'NorthCX') return html;

      return html.replace(
        LOADING_BRAND_BLOCK,
        `<div id="loading-brand" aria-label="Loading" role="status" style="font: 700 24px system-ui, sans-serif;">${
          BRANDING_LOGO_URL
            ? `<img alt="" height="40" src="${escapeHtml(BRANDING_LOGO_URL)}" width="40" />`
            : ''
        }${escapeHtml(BRANDING_NAME)}</div>`,
      );
    },
    order: 'pre',
  },
});
