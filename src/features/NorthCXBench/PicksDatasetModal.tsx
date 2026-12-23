'use client';

import { Button, createModal, Flexbox, Input, Text, toast, useModalContext } from '@lobehub/ui';
import { t as translate } from 'i18next';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import InlineErrorText from '@/components/InlineErrorText';
import { type InlineErrorState, toInlineError } from '@/components/InlineErrorText/errorDetail';
import { createDataset, renameDataset } from '@/features/NorthCXBench/datasetCases';
import { type NorthCXBenchCase } from '@/features/NorthCXBench/useNorthCXBench';

/** The library a new dataset takes its mock, judge and case version from. */
interface LibraryOption {
  evalConfig?: unknown;
  evalMode?: string | null;
  metadata?: Record<string, unknown> | null;
}

interface PicksDatasetOption {
  id: string;
  metadata?: Record<string, unknown> | null;
  name: string;
  testCaseCount?: number | null;
}

interface CreateDatasetFormProps {
  /** The benchmark the dataset is filed under until a benchmark of the account's takes it. */
  benchmarkId: string;
  /** The checked library cases, copied in. */
  cases: NorthCXBenchCase[];
  library?: LibraryOption;
  onDone?: (dataset: { id: string; name: string }) => void;
}

/**
 * Makes a dataset of the account's from checked library cases. Its cases are
 * fixed from then on: another set of cases is another
 * dataset, so the runs on this one keep meaning what they meant.
 */
const CreateDatasetForm = memo<CreateDatasetFormProps>(
  ({ benchmarkId, cases, library, onDone }) => {
    const { t } = useTranslation('eval');
    const { close } = useModalContext();
    const [name, setName] = useState('');
    const [saving, setSaving] = useState(false);
    /** Create failure shown above the buttons; the modal stays open with the user's input. */
    const [error, setError] = useState<InlineErrorState | null>(null);

    const submit = async () => {
      setError(null);
      setSaving(true);
      try {
        const datasetName = name.trim() || t('northcxBench.picks.defaultName');
        const created = await createDataset(benchmarkId, datasetName, library, cases);
        toast.success(
          t('northcxBench.picks.created', { count: cases.length, dataset: datasetName }),
        );
        close();
        onDone?.({ id: created.id, name: datasetName });
      } catch (cause) {
        console.error('Failed to create NorthCX Bench dataset:', cause);
        setError(toInlineError(t('northcxBench.picks.createFailedRetry'), cause));
      } finally {
        setSaving(false);
      }
    };

    return (
      <Flexbox gap={16}>
        <Flexbox gap={6}>
          <Text weight={500}>{t('northcxBench.picks.name')}</Text>
          <Input
            autoFocus
            id={'northcx-bench-picks-name'}
            placeholder={t('northcxBench.picks.name.placeholder')}
            value={name}
            onPressEnter={submit}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
          />
          <Text fontSize={12} type={'secondary'}>
            {t('northcxBench.picks.fixed')}
          </Text>
        </Flexbox>
        {error && <InlineErrorText detail={error.detail}>{error.summary}</InlineErrorText>}
        <Flexbox horizontal gap={8} justify={'flex-end'}>
          <Button onClick={close}>{t('common.cancel')}</Button>
          <Button loading={saving} variant={'primary'} onClick={submit}>
            {t('northcxBench.picks.create')}
          </Button>
        </Flexbox>
      </Flexbox>
    );
  },
);

CreateDatasetForm.displayName = 'NorthCXBenchCreateDatasetForm';

/** Opens the dialog that makes a dataset of these library cases. */
export const openCreateDatasetModal = (props: CreateDatasetFormProps) =>
  createModal({
    content: <CreateDatasetForm {...props} />,
    footer: null,
    title: translate('northcxBench.picks.title', { count: props.cases.length, ns: 'eval' }),
    width: 480,
  });

interface RenameDatasetFormProps {
  dataset: PicksDatasetOption;
  onSaved?: () => Promise<unknown> | void;
}

const RenameDatasetForm = memo<RenameDatasetFormProps>(({ dataset, onSaved }) => {
  const { t } = useTranslation('eval');
  const { close } = useModalContext();
  const [name, setName] = useState(dataset.name);
  const [saving, setSaving] = useState(false);
  /** Rename failure shown above the buttons; the modal stays open with the user's input. */
  const [error, setError] = useState<InlineErrorState | null>(null);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setError(null);
    setSaving(true);
    try {
      await renameDataset(dataset, trimmed);
      await onSaved?.();
      close();
    } catch (cause) {
      console.error('Failed to rename NorthCX Bench dataset:', cause);
      setError(toInlineError(t('northcxBench.picks.renameFailedRetry'), cause));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Flexbox gap={16}>
      <Input
        autoFocus
        id={'northcx-bench-dataset-name'}
        value={name}
        onPressEnter={submit}
        onChange={(e) => {
          setName(e.target.value);
          setError(null);
        }}
      />
      {error && <InlineErrorText detail={error.detail}>{error.summary}</InlineErrorText>}
      <Flexbox horizontal gap={8} justify={'flex-end'}>
        <Button onClick={close}>{t('common.cancel')}</Button>
        <Button disabled={!name.trim()} loading={saving} variant={'primary'} onClick={submit}>
          {t('common.save')}
        </Button>
      </Flexbox>
    </Flexbox>
  );
});

RenameDatasetForm.displayName = 'NorthCXBenchRenameDatasetForm';

/** Opens the dialog that renames a dataset made of library cases. */
export const openRenameDatasetModal = (
  dataset: PicksDatasetOption,
  onSaved?: () => Promise<unknown> | void,
) =>
  createModal({
    content: <RenameDatasetForm dataset={dataset} onSaved={onSaved} />,
    footer: null,
    title: translate('northcxBench.picks.rename', { ns: 'eval' }),
    width: 420,
  });
