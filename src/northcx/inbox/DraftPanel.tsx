'use client';

import { Button, Flexbox, Select, TextArea, toast } from '@lobehub/ui';
import type { NorthCXDraftDecision } from '@northcx/types';
import { memo, useState } from 'react';

import { ActorTag } from '@/northcx/shared/actor';
import { useCan, useConversation } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { Field, Heading, Hint } from '@/northcx/shared/Form';
import { humanize } from '@/northcx/shared/format';
import type { QueueItem } from '@/northcx/shared/queue';

import { api } from './api';
import { DRAFT_REASONS, sendingOf } from './utils';
import { WhoFacts } from './WhoFacts';

const DONE: Record<NorthCXDraftDecision['action'], string> = {
  edit: 'Your version is sent.',
  reject: 'Nothing was sent.',
  send: 'Sent.',
};

interface DraftPanelProps {
  item: Extract<QueueItem, { kind: 'draft' }>;
  onDone: () => Promise<unknown>;
}

/** A reply the agent wrote. The customer gets it only when a person sends it. */
const DraftPanel = memo<DraftPanelProps>(({ item, onDone }) => {
  const { draft, open } = item;
  const canSend = useCan('shadow:review');
  const conversation = useConversation(item.sessionId);
  const [text, setText] = useState(draft.draft);
  const [reasons, setReasons] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<NorthCXDraftDecision['action']>();
  const sending = sendingOf(draft.draft, text, reasons, note);
  const tools = conversation.data?.traces.find(({ id }) => id === draft.traceId)?.tools ?? [];

  const decide = async (decision: NorthCXDraftDecision) => {
    setBusy(decision.action);
    try {
      await api.decideDraft(draft.id, decision);
      toast.success(DONE[decision.action]);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      // Refresh after a failure too: a colleague may have decided first.
      await Promise.all([onDone(), conversation.mutate()]).catch(() => {});
      setBusy(undefined);
    }
  };

  return (
    <Flexbox gap={18}>
      <Flexbox align={'flex-start'} gap={10}>
        <ActorTag actor={open ? 'person' : 'neutral'}>
          {open ? 'Waiting for you to send it' : 'Finished'}
        </ActorTag>
        <Heading>{item.title}</Heading>
        {open && (
          <Hint>
            The agent wrote this reply. The customer gets nothing until a person sends it.
          </Hint>
        )}
      </Flexbox>
      {/* On a phone the conversation comes after this panel. */}
      <Facts>
        <Fact name={'What the customer wrote'} value={item.detail ?? ''} />
      </Facts>
      {open && canSend && (
        <Flexbox gap={14}>
          <Field label={'Reply to the customer'}>
            <TextArea
              autoSize={{ maxRows: 16, minRows: 4 }}
              maxLength={4000}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </Field>
          <Button
            disabled={!!busy || !text.trim()}
            loading={busy === 'send' || busy === 'edit'}
            type={'primary'}
            onClick={() => decide(sending)}
          >
            {sending.action === 'send' ? 'Send it as it is' : 'Send your version'}
          </Button>
          <Field
            hint={'If you change the reply or do not send it. Your team sees it with the reply.'}
            label={'What was wrong, if you like'}
          >
            <Select
              mode={'multiple'}
              options={Object.entries(DRAFT_REASONS).map(([value, label]) => ({ label, value }))}
              style={{ width: '100%' }}
              value={reasons}
              onChange={(value) => setReasons(value as unknown as string[])}
            />
          </Field>
          <Field label={'Note for your team, if you like'}>
            <TextArea
              autoSize={{ maxRows: 6, minRows: 2 }}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <Button
            danger
            disabled={!!busy}
            loading={busy === 'reject'}
            onClick={() => decide({ action: 'reject', note: note.trim() || undefined, reasons })}
          >
            Do not send it
          </Button>
          <Hint>
            If you do not send it, the customer gets no answer to this message. If nobody decides in
            time, the conversation goes to a person and the customer is told so.
          </Hint>
        </Flexbox>
      )}
      <Facts>
        {!open && <Fact name={'What the agent wrote'} value={draft.draft} />}
        {draft.state === 'edited' && draft.finalText && (
          <Fact name={'What was sent'} value={draft.finalText} />
        )}
        {draft.reasons.length > 0 && (
          <Fact
            name={'What was wrong'}
            value={draft.reasons
              .map((reason) => DRAFT_REASONS[reason] ?? humanize(reason))
              .join(', ')}
          />
        )}
        {draft.note && <Fact name={'Note'} value={draft.note} />}
        {draft.decidedBy && <Fact name={'Decided by'} value={draft.decidedBy} />}
        {tools.length > 0 && (
          <Fact name={'Actions it used for this'} value={tools.map(humanize).join(', ')} />
        )}
        <WhoFacts item={item} />
      </Facts>
    </Flexbox>
  );
});

export default DraftPanel;
