import { toast } from '@lobehub/ui';
import { ChatErrorType } from '@northcx/types';
import { TRPCClientError } from '@trpc/client';
import { t } from 'i18next';

interface NorthCXModelDeprecatedErrorData {
  modelType?: string;
  requestedModel?: string;
}

export const handleNorthCXModelDeprecatedError = (error: unknown) => {
  if (!(error instanceof TRPCClientError) || error.message !== ChatErrorType.NorthCXModelDeprecated)
    return;

  const requestedModel = (error.data?.errorData as NorthCXModelDeprecatedErrorData | undefined)
    ?.requestedModel;

  toast.error(
    t('response.NorthCXModelDeprecated', {
      model: requestedModel ?? '-',
      ns: 'error',
    }),
  );
};
