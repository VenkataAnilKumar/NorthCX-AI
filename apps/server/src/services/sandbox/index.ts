import { OnlyboxesSandboxProvider } from './providers/onlyboxes';
import { SandboxMiddlewareService } from './service';
import type { SandboxService, SandboxServiceOptions } from './types';

export { normalizeSandboxCommandResult } from './service';

export const createSandboxService = (options: SandboxServiceOptions): SandboxService =>
  new SandboxMiddlewareService(new OnlyboxesSandboxProvider(options), options);
