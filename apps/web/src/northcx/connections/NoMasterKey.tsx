import { Heading, Hint } from '@/northcx/shared/Form';

/** Without the server's master key nothing secret can be stored, so there is no form. */
export const NoMasterKey = ({ what }: { what: string }) => (
  <>
    <Heading>Passwords and keys cannot be stored yet</Heading>
    <Hint>
      Whoever runs the server adds NORTHCX_MASTER_KEY to its settings and restarts it. The setup
      guide says how to make one. Then you can {what} here.
    </Hint>
  </>
);
