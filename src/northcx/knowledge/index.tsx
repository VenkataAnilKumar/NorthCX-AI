'use client';

import { Button, Center, Empty, Flexbox, SearchBar } from '@lobehub/ui';
import type { NorthCXKnowledgeDocument } from '@northcx/types';
import { BookOpenIcon, ClockAlertIcon, FileTextIcon, GlobeIcon, PlusIcon } from 'lucide-react';
import { memo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { Loading, NavHeader } from '@/northcx/shared/app';
import ConnectGate, { AccessButton } from '@/northcx/shared/ConnectGate';
import { useCan, useCustomerAgents } from '@/northcx/shared/data';
import { FilterSelect } from '@/northcx/shared/FilterSelect';
import LoadError from '@/northcx/shared/LoadError';
import { ListNote, PageTitle, Row, RowMeta, Rows, SplitView } from '@/northcx/shared/SplitView';

import { useDocuments, useKnowledgeSources, useWebsites } from './data';
import KnowledgeAdd from './KnowledgeAdd';
import { KnowledgeDocument, KnowledgePanel } from './KnowledgeDocument';
import KnowledgeSearch from './KnowledgeSearch';
import KnowledgeSources from './KnowledgeSources';
import { isReading, isWebPage, reviewedAt, SEARCH_TOOL } from './utils';

const ALL = 'all';

/** What can fill the space beside the list, other than a document. */
const PAGES = { add: 'Add knowledge', sources: 'Sources', try: 'Try a question' };
type Page = keyof typeof PAGES;

const iconOf = (document: NorthCXKnowledgeDocument) => {
  if (document.stale) return ClockAlertIcon;
  return isWebPage(document) ? GlobeIcon : FileTextIcon;
};

const KnowledgeView = memo(() => {
  const [params, setParams] = useSearchParams();
  const canEdit = useCan('knowledge:write');
  const { data: agents } = useCustomerAgents();
  const { data: websites } = useWebsites();
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string>();
  // The page for adding, shown unasked because there was nothing to read.
  const [starting, setStarting] = useState(false);

  const sourceId = params.get('source') ?? undefined;
  const stale = params.get('stale') === '1';
  const sources = useKnowledgeSources();
  const list = useDocuments({ sourceId, stale }, websites?.crawls.some(isReading) ?? false);

  /** Sets what is given, and closes whatever is open unless that is given too. */
  const go = (change: Record<string, string | undefined>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const name of ['doc', 'in', 'show']) next.delete(name);
        for (const [name, value] of Object.entries(change)) {
          if (value) next.set(name, value);
          else next.delete(name);
        }
        return next;
      },
      { replace: true },
    );
  const open = (document: { externalId: string; sourceId: string }) =>
    go({ doc: document.externalId, in: document.sourceId });
  const refresh = () => Promise.all([sources.mutate(), list.mutate()]);

  const error = sources.error ?? list.error;
  if (error && !(sources.data && list.data)) return <LoadError error={error} onRetry={refresh} />;
  if (!sources.data || !list.data) return <Loading debugId={'NorthCXKnowledge'} />;

  const { documents, more } = list.data;
  const words = text.trim().toLowerCase();
  const shown = documents.filter(({ title }) => title.toLowerCase().includes(words));
  const nameOf = (id: string) => sources.data?.find((source) => source.id === id)?.name ?? id;

  const show = params.get('show') ?? '';
  const chosenPage =
    Object.hasOwn(PAGES, show) && (show !== 'add' || canEdit) ? (show as Page) : undefined;
  const [inSource, doc] = [params.get('in'), params.get('doc')];
  const chosenDocument = inSource && doc ? { externalId: doc, sourceId: inSource } : undefined;
  const narrowed = !!sourceId || stale || !!words;
  // It stays open when the first document arrives, so the person sees how the rest went.
  const unasked = canEdit && !chosenPage && !chosenDocument && !narrowed;
  if (unasked && !starting && documents.length === 0) setStarting(true);
  if (!unasked && starting) setStarting(false);
  const page = chosenPage ?? (unasked && starting ? 'add' : undefined);
  const selected = page ? undefined : (chosenDocument ?? shown[0]);
  const itemKey = page ?? (selected && `${selected.sourceId} ${selected.externalId}`);
  const isSelected = (document: NorthCXKnowledgeDocument) =>
    document.sourceId === selected?.sourceId && document.externalId === selected.externalId;

  return (
    <SplitView
      chosen={!!(chosenPage ?? chosenDocument)}
      itemKey={itemKey}
      listLabel={'Documents'}
      panelLabel={'About this document'}
      list={
        <>
          {error && <ListNote alert>This list could not be updated: {error.message}</ListNote>}
          {agents &&
            agents.length > 0 &&
            !agents.some(({ tools }) => tools.some(({ name }) => name === SEARCH_TOOL)) && (
              <ListNote>
                None of your agents can use these documents yet. An agent needs the “{SEARCH_TOOL}”
                action: give it one under <Link to={'/customer-agents'}>Agents</Link>.
              </ListNote>
            )}
          {shown.length === 0 ? (
            <Center flex={1} padding={24}>
              <Empty
                icon={BookOpenIcon}
                title={narrowed ? 'No documents match' : 'No documents yet'}
                description={
                  narrowed
                    ? 'Try fewer words or another filter.'
                    : 'Add what your agents should answer from: files, a website or your own text.'
                }
              />
            </Center>
          ) : (
            <Rows>
              {shown.map((document) => (
                <Row
                  actor={document.stale ? 'person' : 'neutral'}
                  at={reviewedAt(document)}
                  icon={iconOf(document)}
                  key={document.id}
                  selected={isSelected(document)}
                  title={document.title}
                  onSelect={() => open(document)}
                >
                  <RowMeta>
                    {nameOf(document.sourceId)}
                    {document.stale && ' · Out of date'}
                  </RowMeta>
                </Row>
              ))}
            </Rows>
          )}
          {more && (
            <ListNote>
              These are the newest {documents.length}. Choose a source to find others.
            </ListNote>
          )}
        </>
      }
      panel={
        // The editor takes the whole width: on a phone the facts would push it out of sight.
        selected &&
        editing !== itemKey && (
          <KnowledgePanel
            externalId={selected.externalId}
            source={sources.data.find(({ id }) => id === selected.sourceId)}
            sourceId={selected.sourceId}
            onChanged={refresh}
            onDeleted={() => go({})}
            onEdit={() => setEditing(itemKey)}
          />
        )
      }
      title={
        page
          ? PAGES[page]
          : (documents.find((document) => isSelected(document))?.title ?? 'Document')
      }
      tools={
        <Flexbox gap={8}>
          <Flexbox horizontal gap={8}>
            {canEdit && (
              <Button
                icon={PlusIcon}
                style={{ flex: 1 }}
                type={'primary'}
                onClick={() => go({ show: 'add' })}
              >
                Add
              </Button>
            )}
            <Button style={{ flex: 1 }} onClick={() => go({ show: 'try' })}>
              Try a question
            </Button>
            <Button style={{ flex: 1 }} onClick={() => go({ show: 'sources' })}>
              Sources
            </Button>
          </Flexbox>
          <SearchBar
            allowClear
            aria-label={'Find a document by title'}
            placeholder={'Find by title'}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Flexbox horizontal gap={8}>
            <FilterSelect
              name={'Source'}
              value={sourceId ?? ALL}
              options={[
                { label: 'Every source', value: ALL },
                ...sources.data.map(({ id, name }) => ({ label: name, value: id })),
              ]}
              onChange={(value) => go({ source: value === ALL ? undefined : String(value) })}
            />
            <FilterSelect
              name={'Freshness'}
              value={stale ? 'stale' : ALL}
              options={[
                { label: 'Any date', value: ALL },
                { label: 'Out of date', value: 'stale' },
              ]}
              onChange={(value) => go({ stale: value === 'stale' ? '1' : undefined })}
            />
          </Flexbox>
        </Flexbox>
      }
      onBack={() => go({})}
    >
      {page === 'add' && (
        <KnowledgeAdd
          sourceId={sourceId}
          sources={sources.data}
          onAdded={refresh}
          onOpen={open}
          onSourceChange={(id) => go({ show: 'add', source: id })}
        />
      )}
      {page === 'sources' && <KnowledgeSources sources={sources.data} onChanged={refresh} />}
      {page === 'try' && <KnowledgeSearch documents={documents} onOpen={open} />}
      {selected && (
        <KnowledgeDocument
          editing={editing === itemKey}
          externalId={selected.externalId}
          sourceId={selected.sourceId}
          onChanged={refresh}
          onEditEnd={() => setEditing(undefined)}
        />
      )}
    </SplitView>
  );
});

const Knowledge = memo(() => (
  <Flexbox height={'100%'} width={'100%'}>
    <NavHeader left={<PageTitle>Knowledge</PageTitle>} right={<AccessButton />} />
    <ConnectGate>
      <KnowledgeView />
    </ConnectGate>
  </Flexbox>
));

export default Knowledge;
