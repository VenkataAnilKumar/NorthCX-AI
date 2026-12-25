import { FEEDBACK } from '@/const/url';
import { useGlobalStore } from '@/store/global';

import type { FeedbackInitialValues } from './types';

export type { FeedbackInitialValues } from './types';

interface OpenFeedbackModalOptions {
  initialValues?: FeedbackInitialValues;
}

/**
 * Opens a new issue in the NorthCX repository, prefilled when values are given.
 */
export const openFeedbackModal = ({ initialValues }: OpenFeedbackModalOptions = {}) => {
  useGlobalStore.getState().updateSystemStatus({ showCommandMenu: false });

  const url = new URL(FEEDBACK);
  if (initialValues?.title) url.searchParams.set('title', initialValues.title);
  if (initialValues?.message) url.searchParams.set('body', initialValues.message);
  window.open(url, '_blank', 'noopener,noreferrer');
};

export default openFeedbackModal;
