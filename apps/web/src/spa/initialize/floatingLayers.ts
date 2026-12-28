import { setFloatingCollisionPadding } from '@lobehub/ui';
import { TITLE_BAR_HEIGHT } from '@northcx/desktop-bridge';

export const reserveTitleBarForFloatingLayers = () => {
  setFloatingCollisionPadding({ top: TITLE_BAR_HEIGHT });
};
