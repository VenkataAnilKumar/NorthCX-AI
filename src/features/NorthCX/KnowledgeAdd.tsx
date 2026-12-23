'use client';

import type { NorthCXKnowledgeSource } from '@lobechat/types';
import { Button, Flexbox, Input, Segmented, Select, Switch, toast } from '@lobehub/ui';
import * as stylex from '@stylexjs/stylex';
import { UploadIcon } from 'lucide-react';
import { type FormEvent, memo, useRef, useState } from 'react';

import Loading from '@/components/Loading/BrandTextLoading';
import { northcxService } from '@/services/northcx';
import { nanoid } from '@/utils/uuid';

import { useWebsites } from './data';
import { Field, FormError, Heading, Hint, Pane } from './Form';
import { formatTime } from './helpers/format';
import {
  crawlSummary,
  FILE_RESULTS,
  FILE_TYPES,
  isReading,
  MAX_FILE_BYTES,
  pathsFrom,
  repeatLabel,
  REPEATS,
} from './helpers/knowledge';
import KnowledgeEditor from './KnowledgeEditor';
import { SourceForm } from './KnowledgeSources';
import LoadError from './LoadError';

const styles = stylex.create({
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
});

const readBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error('Your browser could not read this file.'));
    reader.readAsDataURL(file);
  });

interface AddProps {
  onAdded: () => Promise<unknown>;
  sourceId: string;
}

interface FileResult {
  failed: boolean;
  name: string;
  result: string;
}

const Files = memo<AddProps>(({ onAdded, sourceId }) => {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string>();
  const [results, setResults] = useState<FileResult[]>([]);

  const upload = async (files: File[]) => {
    setResults([]);
    // One at a time: NorthCX reads each file before it answers.
    for (const [index, file] of files.entries()) {
      setProgress(`Reading ${index + 1} of ${files.length}: ${file.name}`);
      let outcome: FileResult;
      try {
        if (file.size > MAX_FILE_BYTES) throw new Error('A file can be at most 10 MB.');
        const { status } = await northcxService.importFile(
          sourceId,
          file.name,
          await readBase64(file),
        );
        outcome = { failed: false, name: file.name, result: FILE_RESULTS[status] };
      } catch (e) {
        outcome = { failed: true, name: file.name, result: (e as Error).message };
      }
      setResults((current) => [...current, outcome]);
    }
    setProgress(undefined);
    await onAdded();
  };

  return (
    <Flexbox gap={16}>
      <Hint>
        PDF, Word, PowerPoint, Excel, web page (HTML), Markdown or plain text, up to 10 MB each.
        Only the text is kept, so a scanned PDF does not work. A file with the same name as an
        earlier one in this source replaces it.
      </Hint>
      <div>
        <Button
          icon={UploadIcon}
          loading={!!progress}
          type={'primary'}
          onClick={() => input.current?.click()}
        >
          Choose files
        </Button>
        <input
          hidden
          multiple
          accept={FILE_TYPES}
          aria-label={'Files to add'}
          ref={input}
          type={'file'}
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            // Lets the same file be chosen again after a correction.
            e.target.value = '';
            if (files.length > 0) void upload(files);
          }}
        />
      </div>
      <div role={'status'}>
        {progress && <Hint>{progress}</Hint>}
        <ul {...stylex.props(styles.list)}>
          {results.map(({ failed, name, result }, index) => (
            <li key={index}>
              <strong>{name}</strong>
              {failed ? <FormError>Not added. {result}</FormError> : <Hint>{result}</Hint>}
            </li>
          ))}
        </ul>
      </div>
    </Flexbox>
  );
});

const Website = memo<AddProps>(({ onAdded, sourceId }) => {
  const { data, error, mutate } = useWebsites();
  const [url, setUrl] = useState('');
  const [paths, setPaths] = useState('');
  const [maxPages, setMaxPages] = useState('50');
  const [prune, setPrune] = useState(false);
  const [everyHours, setEveryHours] = useState(REPEATS[0].value);
  const [starting, setStarting] = useState(false);
  const [failure, setFailure] = useState<string>();

  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXWebsites'} />;
  if (!data.enabled)
    return (
      <Hint>
        Reading websites is switched off. Your NorthCX admin switches it on by listing the websites
        that may be read in NORTHCX_CRAWL_HOSTS.
      </Hint>
    );

  const crawls = data.crawls.filter((crawl) => crawl.sourceId === sourceId).slice(0, 3);
  const reading = crawls.some(isReading);
  const pages = Number(maxPages);
  const wrongPages = !(Number.isInteger(pages) && pages >= 1 && pages <= 200);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setStarting(true);
    setFailure(undefined);
    const settings = { includePaths: pathsFrom(paths), maxPages: pages, prune, url: url.trim() };
    const hours = Number(everyHours);
    try {
      await northcxService.readWebsite(sourceId, settings);
      if (hours > 0)
        await northcxService.scheduleWebsite(sourceId, settings, hours).catch((e: Error) => {
          throw new Error(`The website is being read now, but it will not repeat: ${e.message}`);
        });
      toast.success(
        hours > 0
          ? `Reading the website now, and again: ${repeatLabel(hours).toLowerCase()}.`
          : 'Reading the website now.',
      );
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setStarting(false);
      await Promise.all([mutate(), onAdded()]);
    }
  };

  return (
    <Flexbox gap={20}>
      <Flexbox as={'form'} gap={16} onSubmit={submit}>
        <Field
          label={'Website address'}
          hint={
            'NorthCX starts here, follows links on the same website and keeps the text of each page.'
          }
        >
          <Input
            inputMode={'url'}
            maxLength={500}
            placeholder={'https://help.example.com/'}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </Field>
        <Field hint={'From 1 to 200.'} label={'Read at most this many pages'}>
          <Input
            inputMode={'numeric'}
            value={maxPages}
            onChange={(e) => setMaxPages(e.target.value.trim())}
          />
        </Field>
        <Field
          hint={'Separate them with commas. Leave empty to read every page.'}
          label={'Only pages whose address starts with (optional)'}
        >
          <Input
            placeholder={'/help/, /faq/'}
            value={paths}
            onChange={(e) => setPaths(e.target.value)}
          />
        </Field>
        <Field label={'Repeat'}>
          <Select options={REPEATS} value={everyHours} onChange={(v) => setEveryHours(String(v))} />
        </Field>
        <Flexbox horizontal align={'center'} gap={12} justify={'space-between'}>
          <span id={'prune-label'}>Remove documents whose page is gone from the website</span>
          <Switch aria-labelledby={'prune-label'} checked={prune} onChange={setPrune} />
        </Flexbox>
        <FormError>{wrongPages && 'Use a whole number of pages from 1 to 200.'}</FormError>
        <FormError>{failure}</FormError>
        <div>
          <Button
            disabled={url.trim().length < 8 || wrongPages || reading}
            htmlType={'submit'}
            loading={starting}
            type={'primary'}
          >
            {reading ? 'Reading a website…' : 'Read website'}
          </Button>
        </div>
      </Flexbox>
      {crawls.length > 0 && (
        <Flexbox gap={8} role={'status'}>
          <Heading>Latest readings</Heading>
          {crawls.map((crawl) => (
            <Hint key={crawl.jobId}>
              {crawl.host}, {formatTime(crawl.startedAt)}. {crawlSummary(crawl)}
            </Hint>
          ))}
        </Flexbox>
      )}
    </Flexbox>
  );
});

type Way = 'files' | 'website' | 'write';

interface KnowledgeAddProps {
  onAdded: () => Promise<unknown>;
  onOpen: (document: { externalId: string; sourceId: string }) => void;
  onSourceChange: (id: string) => void;
  sourceId?: string;
  sources: NorthCXKnowledgeSource[];
}

/** Adds documents to one source: from files, from a website, or written here. */
const KnowledgeAdd = memo<KnowledgeAddProps>(
  ({ onAdded, onOpen, onSourceChange, sourceId, sources }) => {
    const [way, setWay] = useState<Way>('files');
    // Kept through a failed save, so trying again cannot add the document twice.
    const [externalId] = useState(() => `document-${nanoid(12)}`);
    const source = sources.find(({ id }) => id === sourceId) ?? sources[0];

    if (!source)
      return (
        <Pane>
          <Hint>
            Agents answer from documents, and documents live in a source: a group such as your help
            centre or your returns policy. Create the first one, then add documents to it.
          </Hint>
          <SourceForm onCreated={onAdded} />
        </Pane>
      );

    return (
      <Pane>
        <Field label={'Add to source'}>
          <Select
            options={sources.map(({ id, name }) => ({ label: name, value: id }))}
            value={source.id}
            onChange={(value) => onSourceChange(String(value))}
          />
        </Field>
        <Segmented
          block
          value={way}
          options={[
            { label: 'Upload files', value: 'files' },
            { label: 'Read a website', value: 'website' },
            { label: 'Write it', value: 'write' },
          ]}
          onChange={(value) => setWay(value as Way)}
        />
        {way === 'files' && <Files key={source.id} sourceId={source.id} onAdded={onAdded} />}
        {way === 'website' && <Website key={source.id} sourceId={source.id} onAdded={onAdded} />}
        {way === 'write' && (
          <KnowledgeEditor
            onSave={(content) => northcxService.saveDocument(source.id, externalId, content)}
            onSaved={() => {
              toast.success('Added. Agents can use it from now on.');
              void onAdded();
              onOpen({ externalId, sourceId: source.id });
            }}
          />
        )}
      </Pane>
    );
  },
);

export default KnowledgeAdd;
