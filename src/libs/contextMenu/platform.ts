export type NorthCXEnv = NonNullable<Window['northcxEnv']>;

export const getDesktopEnv = (): NorthCXEnv | undefined => window.northcxEnv;

export const isDarwinDesktop = (): boolean => getDesktopEnv()?.platform === 'darwin';
