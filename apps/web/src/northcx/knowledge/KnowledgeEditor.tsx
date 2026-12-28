'use client';

import { Button, Flexbox, Input, TextArea } from '@lobehub/ui';
import type { NorthCXSaveStatus } from '@northcx/types';
import { type FormEvent, memo, useState } from 'react';

import { confirmDiscard, Field, FormError, useLeaveGuard } from '@/northcx/shared/Form';

export interface DocumentContent {
  text: string;
  title: string;
  url?: string;
}

interface KnowledgeEditorProps {
  initial?: { text: string; title: string; url: string | null };
  onCancel?: () => void;
  onSave: (content: DocumentContent) => Promise<{ status: NorthCXSaveStatus }>;
  /** Runs after a save, once leaving no longer asks about unsaved text. */
  onSaved: () => void;
}

/** Writes or changes one document. */
const KnowledgeEditor = memo<KnowledgeEditorProps>(({ initial, onCancel, onSave, onSaved }) => {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [url, setUrl] = useState(initial?.url ?? '');
  const [text, setText] = useState(initial?.text ?? '');
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  const dirty =
    title !== (initial?.title ?? '') ||
    url !== (initial?.url ?? '') ||
    text !== (initial?.text ?? '');
  const release = useLeaveGuard(dirty);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFailure(undefined);
    try {
      await onSave({ text, title: title.trim(), url: url.trim() || undefined });
      release();
      onSaved();
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Flexbox as={'form'} gap={16} onSubmit={submit}>
      <Field label={'Title'}>
        <Input maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field
        label={'Text'}
        hint={
          'Plain text or Markdown. Start a line with # for a heading: agents find and quote the text one section at a time.'
        }
      >
        <TextArea
          autoSize={{ maxRows: 24, minRows: 12 }}
          maxLength={500_000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </Field>
      <Field hint={'The agent can give customers this link.'} label={'Link (optional)'}>
        <Input
          inputMode={'url'}
          maxLength={2000}
          placeholder={'https://help.example.com/refunds'}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
      </Field>
      <FormError>{failure}</FormError>
      <Flexbox horizontal gap={8}>
        <Button
          disabled={!title.trim() || !text.trim() || (!!initial && !dirty)}
          htmlType={'submit'}
          loading={saving}
          type={'primary'}
        >
          Save document
        </Button>
        {onCancel && (
          <Button disabled={saving} onClick={() => (dirty ? confirmDiscard(onCancel) : onCancel())}>
            Cancel
          </Button>
        )}
      </Flexbox>
    </Flexbox>
  );
});

export default KnowledgeEditor;
