'use client';

import { Button, CheckboxGroup, Flexbox, RadioGroup, TextArea } from '@lobehub/ui';
import type { NorthCXOpinion, NorthCXReview, NorthCXReviewInput } from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import { type FormEvent, memo, useState } from 'react';

import { ActorTag } from '@/northcx/shared/actor';
import { useCan, useConversation } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { Field, FormError, Heading, Hint, useLeaveGuard } from '@/northcx/shared/Form';
import { agentName, formatTime } from '@/northcx/shared/format';

import { api } from './api';
import { ConversationCoaching } from './CoachingNotes';
import { failureLabel, failureOptions, reasonsText } from './utils';

const styles = stylex.create({
  title: { margin: 0, fontSize: '18px', fontWeight: 700, lineHeight: 1.3 },
});

interface ReviewFormProps {
  handedOff: boolean;
  onCancel?: () => void;
  onSaved: () => Promise<unknown>;
  /** The reviewer has begun, so the page must keep showing this conversation. */
  onStart: () => void;
  review: NorthCXReview | null;
  sessionId: string;
}

const ReviewForm = memo<ReviewFormProps>(
  ({ handedOff, onCancel, onSaved, onStart, review, sessionId }) => {
    const [verdict, setVerdict] = useState<string>(review?.verdict ?? '');
    const [failures, setFailures] = useState<string[]>(review?.failures ?? []);
    const [needed, setNeeded] = useState<string>(
      review && review.handoff !== 'not_applicable' ? review.handoff : '',
    );
    const [note, setNote] = useState(review?.note ?? '');
    const [touched, setTouched] = useState(false);
    const [saving, setSaving] = useState(false);
    const [failure, setFailure] = useState<string>();
    const release = useLeaveGuard(touched);

    const change =
      <T,>(set: (value: T) => void) =>
      (value: T) => {
        if (!touched) {
          onStart();
          setTouched(true);
        }
        set(value);
      };
    const complete =
      !!verdict && (verdict === 'correct' || failures.length > 0) && (!handedOff || !!needed);

    const submit = async (event: FormEvent) => {
      event.preventDefault();
      setSaving(true);
      setFailure(undefined);
      try {
        await api.review(sessionId, {
          failures: verdict === 'wrong' ? failures : [],
          handoff: handedOff ? (needed as NorthCXReviewInput['handoff']) : 'not_applicable',
          note: note.trim(),
          verdict: verdict as NorthCXReviewInput['verdict'],
        });
        release();
        await onSaved();
      } catch (e) {
        setFailure((e as Error).message);
        setSaving(false);
      }
    };

    return (
      <Flexbox as={'form'} gap={18} onSubmit={submit}>
        <RadioGroup
          horizontal={false}
          label={'Did the agent get it right?'}
          value={verdict}
          options={[
            { label: 'Yes', value: 'correct' },
            { label: 'No, something was wrong', value: 'wrong' },
          ]}
          onChange={change(setVerdict)}
        />
        {verdict === 'wrong' && (
          <Flexbox gap={8}>
            <span id={'review-failures'}>What went wrong? Choose at least one.</span>
            <CheckboxGroup
              aria-labelledby={'review-failures'}
              horizontal={false}
              options={failureOptions(handedOff)}
              value={failures}
              onChange={change(setFailures)}
            />
          </Flexbox>
        )}
        {handedOff && (
          <RadioGroup
            horizontal={false}
            label={'Did it need a person?'}
            value={needed}
            options={[
              { label: 'Yes', value: 'needed' },
              { label: 'No, the agent could have finished it', value: 'unneeded' },
            ]}
            onChange={change(setNeeded)}
          />
        )}
        <Field hint={'Your colleagues can read it.'} label={'Note, if you like'}>
          <TextArea
            autoSize={{ maxRows: 8, minRows: 2 }}
            maxLength={1000}
            value={note}
            onChange={(e) => change(setNote)(e.target.value)}
          />
        </Field>
        <FormError>{failure}</FormError>
        <Flexbox horizontal gap={8}>
          <Button disabled={!complete} htmlType={'submit'} loading={saving} type={'primary'}>
            Save review
          </Button>
          {onCancel && (
            <Button disabled={saving} onClick={onCancel}>
              Cancel
            </Button>
          )}
        </Flexbox>
      </Flexbox>
    );
  },
);

/** Offered after the person's own review, so that it cannot sway them. */
const Opinion = memo<{ sessionId: string }>(({ sessionId }) => {
  const [asking, setAsking] = useState(false);
  const [opinion, setOpinion] = useState<NorthCXOpinion>();
  const [failure, setFailure] = useState<string>();

  const ask = async () => {
    setAsking(true);
    setFailure(undefined);
    try {
      setOpinion(await api.opinion(sessionId));
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setAsking(false);
    }
  };

  return (
    <Flexbox gap={10}>
      <Heading>What does the AI think?</Heading>
      {opinion ? (
        <Facts>
          <Fact
            name={opinion.verdict === 'good' ? 'It says the agent did well' : 'It says poor'}
            value={opinion.reason}
          />
        </Facts>
      ) : (
        <>
          <Hint>
            Asks your AI model for its own verdict and compares it with yours in Results. It uses
            some of your model budget.
          </Hint>
          <div>
            <Button loading={asking} onClick={ask}>
              Ask the AI
            </Button>
          </div>
        </>
      )}
      <FormError>{failure}</FormError>
    </Flexbox>
  );
});

interface ReviewPanelProps {
  onNext?: () => void;
  onReviewed: () => Promise<unknown>;
  onStart: () => void;
  /** Why it is in the queue; absent when it was opened from elsewhere. */
  reasons?: string[];
  sessionId: string;
  /** The agent, when the queue names it. */
  title?: string | null;
}

const ReviewPanel = memo<ReviewPanelProps>(
  ({ onNext, onReviewed, onStart, reasons, sessionId, title }) => {
    // The conversation beside this panel shows the loading and error states.
    const { data, mutate } = useConversation(sessionId);
    const canReview = useCan('reviews:write');
    const [editing, setEditing] = useState(false);
    if (!data) return null;

    const { handoffs, rating, review } = data;

    return (
      <Flexbox gap={20}>
        <Flexbox align={'flex-start'} gap={10}>
          <ActorTag actor={review ? 'neutral' : 'person'}>
            {review ? 'Reviewed' : 'Not reviewed yet'}
          </ActorTag>
          <h2 {...stylex.props(styles.title)}>Review</h2>
        </Flexbox>
        {(!!reasons?.length || rating !== null || handoffs.length > 0) && (
          <Facts>
            {!!reasons?.length && <Fact name={'Why it is here'} value={reasonsText(reasons)} />}
            {handoffs.map((handoff) => (
              <Fact key={handoff.id} name={'Passed to a person because'} value={handoff.reason} />
            ))}
            {rating !== null && <Fact name={'Customer’s rating'} value={`${rating} out of 5`} />}
          </Facts>
        )}
        {review && !editing && (
          <Flexbox gap={12}>
            <Facts>
              <Fact
                name={'Did the agent get it right?'}
                value={review.verdict === 'correct' ? 'Yes' : 'No'}
              />
              {review.failures.length > 0 && (
                <Fact
                  name={'What went wrong'}
                  value={review.failures.map(failureLabel).join(', ')}
                />
              )}
              {review.handoff !== 'not_applicable' && (
                <Fact
                  name={'Did it need a person?'}
                  value={review.handoff === 'needed' ? 'Yes' : 'No'}
                />
              )}
              {review.note && <Fact name={'Note'} value={review.note} />}
              <Fact
                name={'Reviewed by'}
                value={`${review.reviewer}, ${formatTime(review.reviewedAt)}`}
              />
            </Facts>
            <Flexbox horizontal gap={8}>
              {onNext && (
                <Button type={'primary'} onClick={onNext}>
                  Next conversation
                </Button>
              )}
              {canReview && <Button onClick={() => setEditing(true)}>Change the review</Button>}
            </Flexbox>
          </Flexbox>
        )}
        {canReview && (!review || editing) && (
          <ReviewForm
            handedOff={handoffs.length > 0}
            review={review}
            sessionId={sessionId}
            onCancel={review ? () => setEditing(false) : undefined}
            onStart={onStart}
            onSaved={async () => {
              await Promise.all([mutate(), onReviewed()]);
              setEditing(false);
            }}
          />
        )}
        {!canReview && !review && (
          <Hint>
            Your access key can look but not review. Ask your NorthCX admin for a key that can.
          </Hint>
        )}
        {canReview && review && !editing && (
          <>
            <Opinion sessionId={sessionId} />
            <ConversationCoaching about={title ? agentName(title) : ''} sessionId={sessionId} />
          </>
        )}
      </Flexbox>
    );
  },
);

export default ReviewPanel;
