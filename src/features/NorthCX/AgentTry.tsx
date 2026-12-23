'use client';

import type { NorthCXAgentSpec } from '@lobechat/types';
import { Button, Flexbox, TextArea } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { type FormEvent, memo, useState } from 'react';

import { northcxService } from '@/services/northcx';

import { Field, FormError, Heading, Hint } from './Form';
import { type Exchange, historyOf } from './helpers/agents';
import { humanize } from './helpers/format';
import { OUTCOME_LABELS } from './helpers/simulations';

const styles = stylex.create({
  agent: { backgroundColor: 'var(--ncx-agent-bg)' },
  bubble: {
    margin: 0,
    borderRadius: '14px',
    paddingBlock: '10px',
    paddingInline: '14px',
    fontSize: '14px',
    lineHeight: 1.5,
    overflowWrap: 'anywhere',
    whiteSpace: 'pre-wrap',
  },
  customer: { backgroundColor: cssVar.colorFillTertiary },
});

interface AgentTryProps {
  /** The definition as it is being written, or nothing while it cannot be used. */
  spec?: NorthCXAgentSpec;
}

/** Talks to an agent that has not been saved. NorthCX saves and sends nothing, and only simulates actions. */
export const AgentTry = memo<AgentTryProps>(({ spec }) => {
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const message = text.trim();
    if (!spec || !message) return;
    setBusy(true);
    setFailure(undefined);
    try {
      const answer = await northcxService.tryAgent(spec, historyOf(exchanges), message);
      setExchanges([...exchanges, { answer, message }]);
      setText('');
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Flexbox gap={16}>
      <Flexbox gap={6}>
        <Heading>Try it</Heading>
        <Hint>
          Write as a customer would. This uses what is in the form now, saved or not. Actions are
          only simulated, and no customer sees any of it.
        </Hint>
      </Flexbox>
      {exchanges.length > 0 && (
        <Flexbox aria-label={'Your try'} gap={10} role={'log'}>
          {exchanges.map(({ answer, message }, i) => (
            <Flexbox gap={6} key={i}>
              <p {...stylex.props(styles.bubble, styles.customer)}>{message}</p>
              {answer.reply && <p {...stylex.props(styles.bubble, styles.agent)}>{answer.reply}</p>}
              <Hint>
                {OUTCOME_LABELS[answer.status] ?? humanize(answer.status)}.
                {answer.toolsCalled.length > 0 &&
                  ` Used: ${answer.toolsCalled.map(humanize).join(', ')}.`}
              </Hint>
            </Flexbox>
          ))}
        </Flexbox>
      )}
      <Flexbox as={'form'} gap={10} onSubmit={send}>
        <Field label={'Message'}>
          <TextArea
            autoSize={{ maxRows: 6, minRows: 2 }}
            maxLength={8000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
        <FormError>{failure}</FormError>
        <Flexbox horizontal gap={8}>
          <Button disabled={!spec || !text.trim()} htmlType={'submit'} loading={busy}>
            Send
          </Button>
          {exchanges.length > 0 && (
            <Button disabled={busy} type={'text'} onClick={() => setExchanges([])}>
              Start over
            </Button>
          )}
        </Flexbox>
      </Flexbox>
    </Flexbox>
  );
});
