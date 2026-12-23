import { useUserStore } from '@/store/user';

export const useSignOut = () => useUserStore((s) => s.logout);
