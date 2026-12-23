export const getSkillInstructionsUrl = (identifier: string) => {
  const marketBaseUrl =
    window.__SERVER_CONFIG__?.clientEnv?.marketSkillInstallBaseUrl ?? 'https://marketplace.invalid';

  return `${marketBaseUrl.replace(/\/+$/, '')}/s/skills/${encodeURIComponent(identifier)}`;
};
