import { metrics } from '@opentelemetry/api';

const meter = metrics.getMeter('server-services-agent-signal-retention');

/** Rows touched by the signals retention sweep. Labels: `kind` (pruned|payload_purged). */
export const signalRetentionCounter = meter.createCounter('signal_retention_rows_total', {
  description: 'Signal rows pruned or payload-purged by the retention sweep.',
  unit: '{row}',
});
