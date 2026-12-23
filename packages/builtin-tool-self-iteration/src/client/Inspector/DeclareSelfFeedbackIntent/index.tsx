'use client';

import { cx, Icon } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import { ICON_SIZE } from '@northcx/const/iconSize';
import type { BuiltinInspectorProps } from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import { CheckCircle2, CircleAlert } from 'lucide-react';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { highlightTextStyles, inspectorTextStyles, shinyTextStyles } from '@/styles';

import type {
  DeclareSelfFeedbackIntentParams,
  DeclareSelfFeedbackIntentState,
} from '../../../types';

const getIntentLabelKey = (data?: Partial<DeclareSelfFeedbackIntentParams>) => {
  if (data?.kind === 'memory' && data.action === 'write') {
    return 'builtins.northcx-self-feedback-intent.inspector.memory.write';
  }

  if (data?.kind === 'skill' && data.action === 'create') {
    return 'builtins.northcx-self-feedback-intent.inspector.skill.create';
  }

  if (data?.kind === 'skill' && data.action === 'refine') {
    return 'builtins.northcx-self-feedback-intent.inspector.skill.refine';
  }

  if (data?.kind === 'skill' && data.action === 'consolidate') {
    return 'builtins.northcx-self-feedback-intent.inspector.skill.consolidate';
  }

  if (data?.kind === 'gap' && data.action === 'proposal') {
    return 'builtins.northcx-self-feedback-intent.inspector.gap.proposal';
  }

  return 'builtins.northcx-self-feedback-intent.apiName.declareSelfFeedbackIntent';
};

const styles = stylex.create({
  iconAccepted: { flexShrink: 0, color: cssVar.colorSuccess },
  iconRejected: { flexShrink: 0, color: cssVar.colorWarning },
  meta: { flexShrink: 0, fontSize: '12px', color: cssVar.colorTextTertiary },
  summary: {
    overflow: 'hidden',
    minWidth: '0',
    maxWidth: '320px',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
});

export const DeclareSelfFeedbackIntentInspector = memo<
  BuiltinInspectorProps<DeclareSelfFeedbackIntentParams, DeclareSelfFeedbackIntentState>
>(({ args, partialArgs, isArgumentsStreaming, isLoading, pluginState }) => {
  const { t } = useTranslation('plugin');

  const data = args ?? partialArgs;
  const summary = data?.summary;
  const hasContext = Boolean(summary || data?.kind || data?.action);
  const title = t(getIntentLabelKey(data));

  if (isArgumentsStreaming && !hasContext) {
    return (
      <div className={inspectorTextStyles.root}>
        <span className={shinyTextStyles.shinyText}>{title}</span>
      </div>
    );
  }

  const isSettled = !isArgumentsStreaming && !isLoading && !!pluginState;

  return (
    <div className={inspectorTextStyles.root} style={{ flexWrap: 'wrap', gap: 4 }}>
      <span className={cx((isArgumentsStreaming || isLoading) && shinyTextStyles.shinyText)}>
        {title}
      </span>
      {summary && (
        <span className={cx(stylex.props(styles.summary).className, highlightTextStyles.primary)}>
          {summary}
        </span>
      )}
      {isSettled &&
        pluginState &&
        (pluginState.accepted ? (
          <Icon className={stylex.props(styles.iconAccepted).className} icon={CheckCircle2} />
        ) : (
          <>
            <Icon
              className={stylex.props(styles.iconRejected).className}
              icon={CircleAlert}
              size={ICON_SIZE.xs}
            />
            <span {...stylex.props(styles.meta)}>
              {t('builtins.northcx-self-feedback-intent.inspector.rejected')}
            </span>
          </>
        ))}
    </div>
  );
});

DeclareSelfFeedbackIntentInspector.displayName = 'DeclareSelfFeedbackIntentInspector';

export default DeclareSelfFeedbackIntentInspector;
