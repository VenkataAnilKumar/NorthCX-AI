// the code below can only be modified with commercial license
// if you want to use it in the commercial usage
// please contact us for more information: hello@lobehub.com

export const BRANDING_NAME: string = 'NorthCX';
export const BRANDING_LOGO_URL = '/northcx-logo.svg';

/**
 * Display name of the built-in default assistant (the inbox agent).
 *
 * Kept separate from `BRANDING_NAME` because it reads as a persona, not a
 * product: white-label deployments usually want something like
 * `'<Brand> AI'` rather than the bare product name. Drives
 * `DEFAULT_INBOX_TITLE`.
 */
export const BRANDING_INBOX_TITLE = 'NorthCX AI';

export const ORG_NAME = 'NorthCX';

export const BRANDING_URL: Record<
  'help' | 'privacy' | 'subscription' | 'support' | 'terms',
  string | undefined
> = {
  help: undefined,
  privacy: undefined,
  subscription: undefined,
  support: undefined,
  terms: undefined,
};

export const BRANDING_EMAIL = {
  business: '',
  replyTo: undefined,
  support: '',
};

/**
 * npm package of the product's own command-line tool, `lh`. NorthCX has not released one, so
 * this is empty: nothing is downloaded, no credentials are signed for it, and agents are not
 * told about it. Name a package here only once it is published under an npm scope you own.
 */
export const BRANDING_CLI_PACKAGE: string = '';

/**
 * Address of the script a reviewed website loads to show the review toolbar. NorthCX does not
 * host one, so this is empty and projects do not offer website review.
 */
export const BRANDING_REVIEW_SCRIPT_URL: string = '';

export const BRANDING_PROVIDER = 'lobehub';

/**
 * Model ids the product provides itself rather than a model vendor. Model icons show the inbox
 * agent's avatar (`DEFAULT_INBOX_AVATAR`) for them instead of a vendor mark. None by default.
 */
export const BRANDING_MODEL_IDS: readonly string[] = [];

export const APPLE_APP_STORE_ID = '';

export const COPYRIGHT = `© ${new Date().getFullYear()} ${ORG_NAME}`;
export const COPYRIGHT_FULL = `${COPYRIGHT}. All rights reserved.`;
