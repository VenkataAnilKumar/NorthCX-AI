// oxlint-disable-next-line stylex-migration/no-emotion-styles -- shown before the stylex sheet is ready
import { createStaticStyles } from '@lobehub/ui';

import CircleLoading from '../CircleLoading';

const styles = createStaticStyles(({ css }) => ({
  container: css`
    display: flex;
    align-items: center;
    justify-content: center;

    width: 100%;
    height: 100vh;
    height: 100dvh;
  `,
}));

interface BrandTextLoadingProps {
  /** Where the wait happens; kept for the callers' own debugging. */
  debugId: string;
}

const BrandTextLoading = (_props: BrandTextLoadingProps) => (
  <div className={styles.container}>
    <CircleLoading />
  </div>
);

export default BrandTextLoading;
