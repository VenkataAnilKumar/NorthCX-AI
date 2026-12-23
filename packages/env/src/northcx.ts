import { createEnv } from '@t3-oss/env-core';
import { z } from 'zod';

export const getNorthCXEnv = () =>
  createEnv({
    runtimeEnv: { NORTHCX_API_URL: process.env.NORTHCX_API_URL?.trim() || undefined },
    server: {
      /** Address of the NorthCX server this app works with, without a path. */
      NORTHCX_API_URL: z
        .string()
        .url()
        .regex(/^https?:\/\/[^\s#/?@]+\/?$/i, 'Use http(s)://host[:port], without a path')
        .optional(),
    },
  });
