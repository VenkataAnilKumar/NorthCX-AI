'use client';

import type { NorthCXKnowledgeSource } from '@lobechat/types';
import { Button, confirmModal, Flexbox, toast } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { memo, useState } from 'react';

import Loading from '@/components/Loading/BrandTextLoading';
import { northcxService } from '@/services/northcx';

import { ActorTag } from './actor';
import { useCan, useDocument } from './data';
import { Fact, Facts } from './Facts';
import { Hint, Pane } from './Form';
import { formatTime } from './format';
import { isWebPage, reviewedAt } from './knowledge';
import KnowledgeEditor, { type DocumentContent } from './KnowledgeEditor';
import LoadError from './LoadError';

const styles = stylex.create({
  link: { color: cssVar.colorLink },
  text: {
    margin: 0,
    fontSize: '15px',
    lineHeight: 1.6,
    overflowWrap: 'anywhere',
    whiteSpace: 'pre-wrap',
  },
  title: { margin: 0, fontSize: '18px', fontWeight: 700, lineHeight: 1.3 },
});

interface DocumentProps {
  externalId: string;
  onChanged: () => Promise<unknown>;
  sourceId: string;
}

interface KnowledgeDocumentProps extends DocumentProps {
  editing: boolean;
  onEditEnd: () => void;
}

export const KnowledgeDocument = memo<KnowledgeDocumentProps>(
  ({ editing, externalId, onChanged, onEditEnd, sourceId }) => {
    const { data, error, mutate } = useDocument(sourceId, externalId);
    if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
    if (!data) return <Loading debugId={'NorthCXDocument'} />;

    if (!editing)
      return (
        <Pane>
          {/* Plain text, as agents read it: a page from a website could carry pictures that call elsewhere. */}
          <p {...stylex.props(styles.text)}>{data.text}</p>
        </Pane>
      );

    const save = async (content: DocumentContent) => {
      // NorthCX keeps the last save, so look first whether a colleague got there before.
      const now = await northcxService.document(sourceId, externalId);
      if (now.ingestedAt !== data.ingestedAt)
        throw new Error(
          'Someone changed this document after you opened it. Copy your text, cancel, and edit the new version.',
        );
      return northcxService.saveDocument(sourceId, externalId, content);
    };
    return (
      // A new pane, so editing starts at the top however far down the person had read.
      <Pane key={'edit'}>
        {data.textRebuilt && (
          <Hint>
            NorthCX did not keep the original of this document, so this text was put together from
            its sections. Check it before you save.
          </Hint>
        )}
        {isWebPage(data) && (
          <Hint>
            This text comes from a website. Your changes last until that website is read again.
          </Hint>
        )}
        <KnowledgeEditor
          initial={data}
          onCancel={onEditEnd}
          onSave={save}
          onSaved={() => {
            toast.success('Saved. Agents use the new text from now on.');
            onEditEnd();
            void Promise.all([mutate(), onChanged()]);
          }}
        />
      </Pane>
    );
  },
);

interface KnowledgePanelProps extends DocumentProps {
  editing: boolean;
  onDeleted: () => void;
  onEdit: () => void;
  source?: NorthCXKnowledgeSource;
}

export const KnowledgePanel = memo<KnowledgePanelProps>(
  ({ editing, externalId, onChanged, onDeleted, onEdit, source, sourceId }) => {
    // The document beside this panel shows the loading and error states.
    const { data, mutate } = useDocument(sourceId, externalId);
    const canEdit = useCan('knowledge:write');
    const [busy, setBusy] = useState(false);
    if (!data) return null;

    const review = async () => {
      setBusy(true);
      try {
        await northcxService.saveDocument(sourceId, externalId, {
          text: data.text,
          title: data.title,
          url: data.url ?? undefined,
        });
        toast.success('Marked as reviewed today.');
        await Promise.all([mutate(), onChanged()]);
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        setBusy(false);
      }
    };
    const remove = () =>
      confirmModal({
        cancelText: 'Keep it',
        content: `Agents stop using “${data.title}” at once. This cannot be undone.`,
        okButtonProps: { danger: true },
        okText: 'Delete document',
        onOk: async () => {
          try {
            await northcxService.deleteDocument(sourceId, externalId);
            onDeleted();
            await onChanged();
          } catch (e) {
            toast.error((e as Error).message);
          }
        },
        title: 'Delete this document?',
      });

    return (
      <Flexbox gap={18}>
        <Flexbox align={'flex-start'} gap={10}>
          <ActorTag actor={data.stale ? 'person' : 'neutral'}>
            {data.stale ? 'Out of date' : 'Up to date'}
          </ActorTag>
          <h2 {...stylex.props(styles.title)}>About this document</h2>
          {data.stale && (
            <Hint>
              Agents still use it, and are told that it is out of date. Check the text, then edit it
              or mark it as reviewed.
            </Hint>
          )}
        </Flexbox>
        <Facts>
          <Fact name={'Source'} value={source?.name ?? sourceId} />
          <Fact name={'Last reviewed or changed'} value={formatTime(reviewedAt(data))} />
          <Fact
            name={'Counts as out of date'}
            value={source?.staleAfterDays ? `After ${source.staleAfterDays} days` : 'Never'}
          />
          <Fact name={'Sections agents can find'} value={data.chunks} />
          {data.url && (
            <Fact
              name={'Link'}
              value={
                /^https?:\/\//i.test(data.url) ? (
                  <a
                    href={data.url}
                    rel={'noreferrer'}
                    target={'_blank'}
                    {...stylex.props(styles.link)}
                  >
                    {data.url}
                  </a>
                ) : (
                  data.url
                )
              }
            />
          )}
        </Facts>
        {canEdit && !editing && (
          <Flexbox gap={8}>
            <Button block type={'primary'} onClick={onEdit}>
              Edit
            </Button>
            {/* A rebuilt text must be checked and saved by hand, not confirmed as it is. */}
            {!data.textRebuilt && (
              <Button block loading={busy} onClick={review}>
                Mark as reviewed today
              </Button>
            )}
            <Button block danger onClick={remove}>
              Delete
            </Button>
          </Flexbox>
        )}
      </Flexbox>
    );
  },
);
