import { TRPCError } from '@trpc/server';

import { authedProcedure, router } from '@/libs/trpc/lambda';
import { OIDCService } from '@/server/services/oidc';

export interface CliPairingCode {
  code: string;
  /** Seconds until the code expires. */
  expiresIn: number;
}

export const authRouter = router({
  /**
   * Mint a one-time code that `lh login --pair <code>` redeems for CLI tokens without a browser,
   * so a single pasted prompt can sign an agent's machine in.
   *
   * The code carries the caller's full CLI access, so only a signed-in browser session may mint
   * one: a run's token or an OIDC token handed to another client would otherwise
   * trade itself up for a full-access CLI login.
   */
  createCliPairingCode: authedProcedure.mutation(async ({ ctx }): Promise<CliPairingCode> => {
    if (ctx.apiKeyScopes !== undefined || ctx.oidcAuth) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'CLI pairing codes can only be created from a signed-in browser session',
      });
    }

    const oidcService = await OIDCService.initialize();
    return oidcService.createCliPairingCode(ctx.userId);
  }),
});
