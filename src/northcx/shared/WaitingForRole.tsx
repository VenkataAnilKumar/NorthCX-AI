'use client';

import type { NorthCXStatus } from '@northcx/types';

import { CopyBox } from './CopyBox';
import { Hint } from './Form';

/** What somebody signed in reads while no admin has given them a role, or after one removed them. */
export const waitingTitle = ({ needsFirstAdmin, signIn }: NorthCXStatus) => {
  if (needsFirstAdmin) return 'Make the first admin';
  return signIn === 'removed' ? 'You no longer have access' : 'You need a role';
};

export const WaitingForRole = ({ status }: { status: NorthCXStatus }) => {
  const { email = '', needsFirstAdmin, signIn } = status;
  if (needsFirstAdmin)
    return (
      <>
        <Hint>
          You are signed in as {email}, and NorthCX has no admin yet. Run this on the computer
          NorthCX runs on, in the folder it is installed in. This page then opens by itself.
        </Hint>
        <CopyBox name={'command'} value={`pnpm agents people role ${email} admin`} />
        <Hint>With Docker, run this one in the folder docker-compose/deploy instead:</Hint>
        <CopyBox
          name={'command for Docker'}
          value={`docker compose exec agent-server python -m northcx.people_cli role ${email} admin`}
        />
      </>
    );
  if (signIn === 'removed')
    return (
      <Hint>
        A NorthCX admin removed your access. If you need it again, ask one of them to give {email} a
        role under People and keys.
      </Hint>
    );
  return (
    <Hint>
      You are signed in as {email}. Ask your NorthCX admin to give you a role under People and keys:
      you are on their list now. This page opens by itself once they have.
    </Hint>
  );
};
