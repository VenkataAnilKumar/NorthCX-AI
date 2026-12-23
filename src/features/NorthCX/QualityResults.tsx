'use client';

import type { NorthCXQualityResults } from '@lobechat/types';
import { Flexbox } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { ScaleIcon } from 'lucide-react';
import { memo, type ReactNode } from 'react';

import Loading from '@/components/Loading/BrandTextLoading';

import { useQualityResults } from './data';
import { Fact, Facts } from './Facts';
import { Heading, Hint, Pane } from './Form';
import { agentName, formatRate } from './format';
import LoadError from './LoadError';
import { failureLabel } from './quality';
import { Row, RowMeta, Rows } from './SplitView';

const styles = stylex.create({
  cell: {
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: cssVar.colorBorderSecondary,
    paddingBlock: '8px',
    paddingInlineEnd: '12px',
    fontSize: '14px',
    fontWeight: 400,
    textAlign: 'start',
  },
  head: { fontSize: '13px', color: cssVar.colorTextSecondary },
  number: { fontVariantNumeric: 'tabular-nums', textAlign: 'end' },
  table: { width: '100%', borderCollapse: 'collapse' },
});

interface TableProps {
  columns: string[];
  name: string;
  rows: { key: string; values: ReactNode[] }[];
}

/** A name, then numbers. */
const Table = ({ columns, name, rows }: TableProps) => (
  <table aria-label={name} {...stylex.props(styles.table)}>
    <thead>
      <tr>
        {columns.map((column, i) => (
          <th
            key={column}
            scope={'col'}
            {...stylex.props(styles.cell, styles.head, i > 0 && styles.number)}
          >
            {column}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>
      {rows.map(({ key, values: [first, ...numbers] }) => (
        <tr key={key}>
          <th scope={'row'} {...stylex.props(styles.cell)}>
            {first}
          </th>
          {numbers.map((value, i) => (
            <td key={columns[i + 1]} {...stylex.props(styles.cell, styles.number)}>
              {value}
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
);

const outOf = ({ denominator, numerator }: NorthCXQualityResults['scores']['passRate']) =>
  `${numerator} of ${denominator}`;

const Reviews = ({ reviews }: Pick<NorthCXQualityResults, 'reviews'>) => (
  <Flexbox gap={12}>
    <Heading>What your team found</Heading>
    {reviews.reviewed === 0 ? (
      <Hint>Nobody reviewed a conversation in this period.</Hint>
    ) : (
      <>
        <Facts>
          <Fact
            name={'The agent got it right'}
            value={`${formatRate(reviews.correctRate)} (${outOf(reviews.correctRate)} reviewed)`}
          />
          {reviews.escalationCorrectness.denominator > 0 && (
            <Fact
              name={'Passing to a person was needed'}
              value={`${formatRate(reviews.escalationCorrectness)} (${outOf(reviews.escalationCorrectness)} passed on)`}
            />
          )}
        </Facts>
        {Object.keys(reviews.failuresByKind).length > 0 && (
          <Table
            columns={['What went wrong', 'Conversations']}
            name={'What went wrong'}
            rows={Object.entries(reviews.failuresByKind).map(([kind, count]) => ({
              key: kind,
              values: [failureLabel(kind), count],
            }))}
          />
        )}
        <Hint>
          Flagged conversations are reviewed most, so these figures can look worse than your agents’
          usual work.
        </Hint>
      </>
    )}
  </Flexbox>
);

const Scores = ({ scores }: Pick<NorthCXQualityResults, 'scores'>) => (
  <Flexbox gap={12}>
    <Heading>Automatic score</Heading>
    {scores.averageScore === null ? (
      <Hint>There were no conversations to score in this period.</Hint>
    ) : (
      <>
        <Facts>
          <Fact name={'Average'} value={`${scores.averageScore} out of 100`} />
          <Fact
            name={`Reached the pass mark of ${scores.passMark}`}
            value={`${formatRate(scores.passRate)} (${outOf(scores.passRate)} scored)`}
          />
        </Facts>
        <Table
          columns={['Rule', 'Passed', 'Failed']}
          name={'Results by rule'}
          rows={scores.byCheck.map(({ failed, id, label, passed }) => ({
            key: id,
            values: [label, passed, failed],
          }))}
        />
        <Table
          columns={['Agent', 'Average', 'Conversations']}
          name={'Results by agent'}
          rows={scores.byAgent.map(({ agent, average, scored }) => ({
            key: agent,
            values: [agentName(agent), average, scored],
          }))}
        />
        <Hint>
          Counted from what NorthCX recorded, such as failed actions and ratings, not from reading
          the conversations. A rule that does not apply to a conversation is left out.
          {scores.truncated && ' There were too many conversations, so only some are scored.'}
        </Hint>
      </>
    )}
  </Flexbox>
);

interface LinksProps {
  onOpen: (sessionId: string) => void;
}

const Trust = ({
  calibration: { agreement, compared, disagreements, model },
  onOpen,
}: LinksProps & Pick<NorthCXQualityResults, 'calibration'>) => (
  <Flexbox gap={12}>
    <Heading>Can you trust the score?</Heading>
    {compared === 0 ? (
      <Hint>
        Not known yet. Once your team reviews some scored conversations, this shows how often the
        score and your reviewers agree.
      </Hint>
    ) : (
      <>
        <Facts>
          <Fact
            name={'The score and your reviewers agree'}
            value={`${formatRate(agreement)} (${outOf(agreement)} compared)`}
          />
          {model.compared > 0 && (
            <Fact
              name={'The AI’s opinion and your reviewers agree'}
              value={`${formatRate(model.agreement)} (${outOf(model.agreement)} compared)`}
            />
          )}
        </Facts>
        {disagreements.length > 0 && (
          <>
            <Hint>They disagree on these. The person is the one to believe.</Hint>
            <Rows>
              {disagreements.map(({ score, sessionId, verdict }) => (
                <Row
                  actor={'person'}
                  icon={ScaleIcon}
                  key={sessionId}
                  selected={false}
                  title={`Scored ${score}, reviewed as ${verdict === 'correct' ? 'right' : 'wrong'}`}
                  onSelect={() => onOpen(sessionId)}
                />
              ))}
            </Rows>
          </>
        )}
      </>
    )}
  </Flexbox>
);

const Lowest = ({ onOpen, scores }: LinksProps & Pick<NorthCXQualityResults, 'scores'>) => {
  const failed = scores.lowest.filter(({ score }) => score < scores.passMark);
  if (scores.averageScore === null) return null;
  return (
    <Flexbox gap={12}>
      <Heading>Below the pass mark</Heading>
      {failed.length === 0 ? (
        <Hint>None in this period.</Hint>
      ) : (
        <Rows>
          {failed.map(({ agentId, criteria, score, sessionId, startedAt }) => (
            <Row
              actor={'neutral'}
              at={startedAt}
              icon={ScaleIcon}
              key={sessionId}
              selected={false}
              title={`Scored ${score}`}
              onSelect={() => onOpen(sessionId)}
            >
              <RowMeta>{agentName(agentId)}</RowMeta>
              <RowMeta>
                Failed:{' '}
                {criteria
                  .filter(({ result }) => result === 'fail')
                  .map(({ label }) => label)
                  .join(', ')}
              </RowMeta>
            </Row>
          ))}
        </Rows>
      )}
      {failed.length === 25 && <Hint>These are the lowest 25.</Hint>}
    </Flexbox>
  );
};

const QualityResults = memo<LinksProps & { days: number }>(({ days, onOpen }) => {
  const { data, error, mutate } = useQualityResults(days);
  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXQualityResults'} />;

  return (
    <Pane>
      {error && (
        <p role={'alert'}>These figures could not be updated: {(error as Error).message}</p>
      )}
      <Hint>Every agent, over the last {days} days.</Hint>
      <Reviews reviews={data.reviews} />
      <Scores scores={data.scores} />
      <Trust calibration={data.calibration} onOpen={onOpen} />
      <Lowest scores={data.scores} onOpen={onOpen} />
    </Pane>
  );
});

export default QualityResults;
