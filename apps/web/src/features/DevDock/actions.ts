import { confirmModal, toast } from '@lobehub/ui';

import { getUserStoreState } from '@/store/user';

export const triggerResetOnboarding = () => {
  confirmModal({
    content:
      'Clear user onboarding progress (step + finishedAt) so the onboarding flow runs again.',
    okButtonProps: { danger: true },
    okText: 'Reset',
    onOk: async () => {
      try {
        await getUserStoreState().resetOnboarding();
      } catch (error) {
        console.error('[DevDock] Failed to reset user onboarding:', error);
        toast.error({ title: 'Failed to reset user onboarding' });
        return;
      }

      window.location.href = '/onboarding';
    },
    title: 'Reset user onboarding?',
  });
};
