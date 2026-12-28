import { styles } from './style';

/**
 * Button props for one answer of a brief: round outlined buttons, and the one
 * the Agent advises (a decision's `recommendedAction`) a primary, without the
 * outlined buttons' grey hover that would wash it out.
 */
export const answerButtonProps = (key: string, recommendedActionKey?: string) =>
  !!recommendedActionKey && key === recommendedActionKey
    ? { className: styles.actionBtnPrimary, shape: 'round' as const, type: 'primary' as const }
    : { shape: 'round' as const, type: 'default' as const };
