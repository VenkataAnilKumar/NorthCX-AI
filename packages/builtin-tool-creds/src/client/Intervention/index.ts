import type { BuiltinIntervention } from '@northcx/types';

import { CredsApiName } from '../../types';
import { AuthorizeDeviceCredential } from './AuthorizeDeviceCredential';
import RequestCredsInputIntervention from './RequestCredsInput';

export const CredsInterventions: Record<string, BuiltinIntervention> = {
  [CredsApiName.authorizeDeviceCredential]: AuthorizeDeviceCredential,
  [CredsApiName.requestCredsInput]: RequestCredsInputIntervention as BuiltinIntervention,
};
