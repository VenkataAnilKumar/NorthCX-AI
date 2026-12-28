'use client';

import { Button, Flexbox, Input } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import type { NorthCXKnowledgeDocument, NorthCXPassage } from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import { memo, useState } from 'react';

import { ActorTag } from '@/northcx/shared/actor';
import { Loading } from '@/northcx/shared/app';
import { FormError, Hint, Pane } from '@/northcx/shared/Form';
import { formatTime } from '@/northcx/shared/format';

import { useKnowledgeSearch, useSearchIndex } from './data';

const styles = stylex.create({
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  passage: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: cssVar.colorBorderSecondary,
    borderRadius: '12px',
    padding: '16px',
  },
  text: {
    margin: 0,
    fontSize: '15px',
    lineHeight: 1.55,
    overflowWrap: 'anywhere',
    whiteSpace: 'pre-wrap',
  },
  title: { margin: 0, fontSize: '15px', fontWeight: 600 },
});

const SearchKind = memo(() => {
  const { data } = useSearchIndex();
  if (!data) return null;
  if (!data.enabled)
    return (
      <Hint>
        Search matches words, not meaning: “money back” does not find “refund”. Your NorthCX admin
        can switch on search by meaning.
      </Hint>
    );
  return (
    <Hint>
      Search matches words and meaning.
      {!!data.pending &&
        ` ${data.pending} sections are still being prepared for search by meaning.`}
      {data.lastError &&
        ` Search by meaning has a problem, so only words count for now: ${data.lastError}.`}
    </Hint>
  );
});

interface KnowledgeSearchProps {
  documents: NorthCXKnowledgeDocument[];
  onOpen: (document: NorthCXKnowledgeDocument) => void;
}

/** Shows which sections an agent gets for a customer's question. */
const KnowledgeSearch = memo<KnowledgeSearchProps>(({ documents, onOpen }) => {
  const [text, setText] = useState('');
  const [question, setQuestion] = useState('');
  const { data, error } = useKnowledgeSearch(question);

  const passage = (item: NorthCXPassage, index: number) => {
    const document = documents.find(({ id }) => id === item.documentId);
    return (
      <li key={index} {...stylex.props(styles.passage)}>
        <Flexbox horizontal align={'center'} gap={8} wrap={'wrap'}>
          <h3 {...stylex.props(styles.title)}>
            {/* The section often starts with the document's own title already. */}
            {item.section.startsWith(item.title)
              ? item.section
              : [item.title, item.section].filter(Boolean).join(' > ')}
          </h3>
          {item.stale && <ActorTag actor={'person'}>Out of date</ActorTag>}
        </Flexbox>
        <p {...stylex.props(styles.text)}>{item.text}</p>
        <Flexbox horizontal align={'center'} gap={12} justify={'space-between'}>
          <Hint>Last reviewed or changed {formatTime(item.updatedAt)}</Hint>
          {document && (
            <Button
              aria-label={`Open ${item.title}`}
              size={'small'}
              onClick={() => onOpen(document)}
            >
              Open document
            </Button>
          )}
        </Flexbox>
      </li>
    );
  };

  return (
    <Pane>
      <Hint>See what an agent finds in every source when a customer asks something.</Hint>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setQuestion(text.trim());
        }}
      >
        <Flexbox horizontal gap={8}>
          <Input
            aria-label={'Question'}
            maxLength={300}
            placeholder={'How long does a refund take?'}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Button disabled={text.trim().length < 2} htmlType={'submit'} type={'primary'}>
            Try it
          </Button>
        </Flexbox>
      </form>
      <SearchKind />
      {error && <FormError>{error.message}</FormError>}
      {question && !data && !error && <Loading debugId={'NorthCXKnowledgeSearch'} />}
      {data && (
        <div role={'status'}>
          {data.length === 0 ? (
            <Hint>
              Nothing found for “{question}”. An agent that is asked this has no document to answer
              from. Add one, or use the customer’s words in an existing one.
            </Hint>
          ) : (
            <ol {...stylex.props(styles.list)}>{data.map(passage)}</ol>
          )}
        </div>
      )}
    </Pane>
  );
});

export default KnowledgeSearch;
