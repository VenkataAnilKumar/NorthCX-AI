import { LanguagesIcon } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { replyLanguageOptions } from '@/locales/replyLanguages';

import { useConversationStore } from '../../../../store';
import { defineAction } from '../defineAction';

export const translateAction = defineAction({
  key: 'translate',
  useBuild: (ctx) => {
    const { t } = useTranslation(['common', 'chat']);
    const translateMessage = useConversationStore((s) => s.translateMessage);

    return useMemo(
      () => ({
        children: replyLanguageOptions.map((i) => ({
          handleClick: () => translateMessage(ctx.id, i.value),
          key: i.value,
          label: t(`lang.${i.value}`, { ns: 'common' }),
        })),
        icon: LanguagesIcon,
        key: 'translate',
        label: t('translate.action', { ns: 'chat' }),
      }),
      [t, ctx.id, translateMessage],
    );
  },
});
