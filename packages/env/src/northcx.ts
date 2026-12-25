import { createEnv } from '@t3-oss/env-core';
import { z } from 'zod';

export const getNorthCXEnv = () =>
  createEnv({
    runtimeEnv: {
      NORTHCX_API_URL: process.env.NORTHCX_API_URL?.trim() || undefined,
      NORTHCX_APP_SECRET: process.env.NORTHCX_APP_SECRET?.trim() || undefined,
    },
    server: {
      /** Address of the NorthCX server this app works with, without a path. */
      NORTHCX_API_URL: z
        .string()
        .url()
        .regex(/^https?:\/\/[^\s#/?@]+\/?$/i, 'Use http(s)://host[:port], without a path')
        .optional(),
      /** Shared with the agent server, so that people sign in here instead of pasting an access key. */
      NORTHCX_APP_SECRET: z
        .string()
        .min(32, 'Use 32 characters or more: `openssl rand -base64 32` makes one')
        .optional(),
    },
  });
