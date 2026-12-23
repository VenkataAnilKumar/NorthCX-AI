import { BRANDING_EMAIL, BRANDING_NAME } from '@lobechat/business-const';

import { GITHUB_ISSUES, mailTo } from '@/const/url';

/** Where to ask for help: this deployment's support address, or its issue tracker without one. */
const SupportContactLink = () =>
  BRANDING_EMAIL.support ? (
    <a href={mailTo(BRANDING_EMAIL.support)}>{BRANDING_EMAIL.support}</a>
  ) : (
    <a href={GITHUB_ISSUES} rel="noreferrer" target="_blank">
      {BRANDING_NAME} GitHub
    </a>
  );

export default SupportContactLink;
