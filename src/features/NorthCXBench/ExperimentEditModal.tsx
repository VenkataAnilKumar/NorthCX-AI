'use client';

import {
  Button,
  createModal,
  Flexbox,
  Input,
  Text,
  TextArea,
  toast,
  useModalContext,
} from '@lobehub/ui';
import type { AgentEvalExperimentListItem } from '@northcx/types';
import { t as translate } from 'i18next';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import InlineErrorText from '@/components/InlineErrorText';
import { type InlineErrorState, toInlineError } from '@/components/InlineErrorText/errorDetail';
import { isNorthCXBenchMeta } from '@/features/NorthCXBench/northcxBench';
import { agentEvalService } from '@/services/agentEval';

type EditableExperiment = Pick<AgentEvalExperimentListItem, 'id' | 'name' | 'metadata'>;

interface ExperimentEditFormProps {
  experiment: EditableExperiment;
  onSaved?: () => Promise<unknown> | void;
}

/**
 * Name and question of an experiment. The case set, contenders and attempts are frozen
 * once the experiment starts, so they are not editable here.
 */
const ExperimentEditForm = memo<ExperimentEditFormProps>(({ experiment, onSaved }) => {
  const { t } = useTranslation('eval');
  const { close } = useModalContext();
  const meta = isNorthCXBenchMeta(experiment.metadata) ? experiment.metadata : undefined;
  const [name, setName] = useState(experiment.name ?? '');
  const [question, setQuestion] = useState(meta?.question ?? '');
  const [saving, setSaving] = useState(false);
  /** Save failure shown above the buttons; the modal stays open with the user's input. */
  const [error, setError] = useState<InlineErrorState | null>(null);

  const submit = async () => {
    setError(null);
    setSaving(true);
    try {
      const trimmedName = name.trim();
      const trimmedQuestion = question.trim();
      await agentEvalService.updateExperiment({
        id: experiment.id,
        // The whole metadata object is stored, so keep every other NorthCX Bench field.
        metadata: {
          ...(experiment.metadata as Record<string, unknown> | null | undefined),
          question: trimmedQuestion || undefined,
        },
        // An empty name keeps the current one (the server requires a string).
        name: trimmedName || experiment.name || undefined,
      });
      toast.success(t('northcxBench.experiment.edit.saved'));
      await onSaved?.();
      close();
    } catch (cause) {
      console.error('Failed to save NorthCX Bench experiment:', cause);
      setError(toInlineError(t('northcxBench.experiment.edit.failedRetry'), cause));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Flexbox gap={16}>
      <Flexbox gap={6}>
        <Text weight={500}>{t('northcxBench.new.name')}</Text>
        <Input
          id={'northcx-bench-experiment-name'}
          placeholder={t('northcxBench.new.name.placeholder')}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
        />
      </Flexbox>
      <Flexbox gap={6}>
        <Text weight={500}>{t('northcxBench.new.question')}</Text>
        <TextArea
          autoSize={{ maxRows: 5, minRows: 2 }}
          id={'northcx-bench-experiment-question'}
          placeholder={t('northcxBench.new.question.placeholder')}
          value={question}
          onChange={(e) => {
            setQuestion(e.target.value);
            setError(null);
          }}
        />
      </Flexbox>
      {error && <InlineErrorText detail={error.detail}>{error.summary}</InlineErrorText>}
      <Flexbox horizontal gap={8} justify={'flex-end'}>
        <Button onClick={close}>{t('common.cancel')}</Button>
        <Button loading={saving} variant={'primary'} onClick={submit}>
          {t('common.save')}
        </Button>
      </Flexbox>
    </Flexbox>
  );
});

ExperimentEditForm.displayName = 'NorthCXBenchExperimentEditForm';

/** Opens the Lab-style Edit dialog for an experiment; `onSaved` runs after a successful save. */
export const openExperimentEditModal = (
  experiment: EditableExperiment,
  onSaved?: () => Promise<unknown> | void,
) =>
  createModal({
    content: <ExperimentEditForm experiment={experiment} onSaved={onSaved} />,
    footer: null,
    title: translate('northcxBench.experiment.edit.title', { ns: 'eval' }),
    width: 520,
  });
