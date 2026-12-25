/**
 * The i18n key describing an OAuth scope on the consent page. Every `:` of the
 * scope becomes `-` — i18next reads `:` as a namespace separator, and API
 * scopes such as `agent:credential:write` carry more than one.
 */
export const scopeDescriptionKey = (scope: string) => `consent.scope.${scope.replaceAll(':', '-')}`;
