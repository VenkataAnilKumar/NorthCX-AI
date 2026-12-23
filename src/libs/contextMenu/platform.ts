export type LobeEnv = NonNullable<Window['lobeEnv']>;

export const getDesktopEnv = (): LobeEnv | undefined => window.lobeEnv;

export const isDarwinDesktop = (): boolean => getDesktopEnv()?.platform === 'darwin';
