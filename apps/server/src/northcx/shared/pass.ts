import { createHmac } from 'node:crypto';

import { getNorthCXEnv } from '@/envs/northcx';

/**
 * Tells the agent server who is signed in, in place of an access key. It only names the person:
 * the agent server looks up what they may do at every request, so a pass opens nothing once an
 * admin removes them. The agent server checks it in `northcx/people.py`.
 */
export const passFor = (userId: string) => {
  const secret = getNorthCXEnv().NORTHCX_APP_SECRET;
  if (!secret) return undefined;
  const who = Buffer.from(userId).toString('base64url');
  const signature = createHmac('sha256', secret)
    .update(`northcx-person-v1|${who}`)
    .digest('base64url');
  return `ncxp_${who}.${signature}`;
};
