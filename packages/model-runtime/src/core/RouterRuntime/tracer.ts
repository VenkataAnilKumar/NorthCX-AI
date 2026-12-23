import { createTimingHelpers } from '../../utils/timing';

const { logger: timing } = createTimingHelpers('northcx-server:chat:northcx:timing');

export type RouterTracer = (formatter: string, ...args: unknown[]) => void;

/** Only the hosted `northcx` router emits request timing; other routers stay silent. */
export const createRouterTracer = (providerId: string): RouterTracer =>
  providerId === 'northcx' ? (formatter, ...args) => timing(formatter, ...args) : () => {};
