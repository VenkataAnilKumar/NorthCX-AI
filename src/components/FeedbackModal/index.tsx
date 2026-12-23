import { FEEDBACK } from '@/const/url';
import { useGlobalStore } from '@/store/global';

import type { FeedbackInitialValues } from './types';

export type { FeedbackInitialValues } from './types';

interface OpenFeedbackModalOptions {
  initialValues?: FeedbackInitialValues;
}

/**
 * Opens a new issue in the NorthCX repository, prefilled when values are given. The upstream form
 * posted the message, email address and screenshot to the LobeHub marketplace service.
 */
export const openFeedbackModal = ({ initialValues }: OpenFeedbackModalOptions = {}) => {
  useGlobalStore.getState().updateSystemStatus({ showCommandMenu: false });

  const url = new URL(FEEDBACK);
  if (initialValues?.title) url.searchParams.set('title', initialValues.title);
  if (initialValues?.message) url.searchParams.set('body', initialValues.message);
  window.open(url, '_blank', 'noopener,noreferrer');
};

export default openFeedbackModal;
