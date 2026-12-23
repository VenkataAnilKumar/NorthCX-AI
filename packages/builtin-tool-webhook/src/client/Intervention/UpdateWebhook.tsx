'use client';

import { Flexbox, Text } from '@lobehub/ui';
import type { BuiltinInterventionProps } from '@northcx/types';
import { useTranslation } from 'react-i18next';

import type { UpdateWebhookArgs } from '../../types';
import { useWebhookTarget } from '../components/useWebhookTarget';
import { NoApprovalWarning, Row, useDestinationLabel } from './shared';

/**
 * Approval for changing a webhook: which one (read from the server, not the model), then only the
 * settings that change, then what saying yes allows when it turns on runs without approval.
 */
const UpdateWebhookIntervention = ({ args }: BuiltinInterventionProps<UpdateWebhookArgs>) => {
  const { t } = useTranslation('plugin');
  const { t: tAgent } = useTranslation('agent');
  const destination = useDestinationLabel();
  const { data: target } = useWebhookTarget(args?.webhookId);
  const onOff = (value: boolean) =>
    t(
      value
        ? 'builtins.northcx-webhook.intervention.on'
        : 'builtins.northcx-webhook.intervention.off',
    );

  return (
    <Flexbox gap={4} paddingBlock={4}>
      <Flexbox paddingBlock={'0 8px'}>
        <Text weight={500}>{target?.name?.trim() || tAgent('webhook.defaultName')}</Text>
      </Flexbox>
      {args?.name !== undefined && (
        <Row label={t('builtins.northcx-webhook.intervention.name')}>{args.name}</Row>
      )}
      {args?.instructions !== undefined && (
        <Row label={t('builtins.northcx-webhook.intervention.instructions')}>
          {args.instructions}
        </Row>
      )}
      {args?.topicMode !== undefined && (
        <Row label={t('builtins.northcx-webhook.intervention.topicMode')}>
          {tAgent(args.topicMode === 'reuse' ? 'webhook.topicMode.reuse' : 'webhook.topicMode.new')}
        </Row>
      )}
      {args?.deliverTo !== undefined && (
        <Row label={t('builtins.northcx-webhook.intervention.destination.label')}>
          {destination(args.deliverTo)}
        </Row>
      )}
      {args?.autoApprove !== undefined && (
        <Row label={t('builtins.northcx-webhook.intervention.autoApprove')}>
          {onOff(args.autoApprove)}
        </Row>
      )}
      {args?.paused !== undefined && (
        <Row label={t('builtins.northcx-webhook.intervention.state')}>
          {t(
            args.paused
              ? 'builtins.northcx-webhook.intervention.pause'
              : 'builtins.northcx-webhook.intervention.resume',
          )}
        </Row>
      )}
      {args?.autoApprove && <NoApprovalWarning />}
    </Flexbox>
  );
};

export default UpdateWebhookIntervention;
