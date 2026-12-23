import { createNorthCX, type NorthCXOptions } from '@northcx/sdk';

/** Shared setup: `NORTHCX_API_KEY` (required), `NORTHCX_BASE_URL` (optional). */
export const options = (): NorthCXOptions => {
  const apiKey = process.env.NORTHCX_API_KEY;
  if (!apiKey) throw new Error('Set NORTHCX_API_KEY to an API key (sk-ncx-...)');
  return { apiKey, baseURL: process.env.NORTHCX_BASE_URL };
};

export const northcx = () => createNorthCX(options());
