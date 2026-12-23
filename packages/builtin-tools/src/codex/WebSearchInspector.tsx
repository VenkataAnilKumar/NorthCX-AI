'use client';

import { cx } from '@lobehub/ui';
import {
  highlightTextStyles,
  inspectorTextStyles,
  shinyTextStyles,
} from '@northcx/shared-tool-ui/styles';
import type { BuiltinInspectorProps } from '@northcx/types';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { type CodexWebSearchArgs, getWebSearchQuery } from './webSearchUtils';

const WebSearchInspector = memo<BuiltinInspectorProps<CodexWebSearchArgs, CodexWebSearchArgs>>(
  ({ args, partialArgs, pluginState, isArgumentsStreaming, isLoading }) => {
    const { t } = useTranslation('plugin');
    const label = t('builtins.codex.apiName.web_search', { defaultValue: 'Search the web' });
    const query =
      getWebSearchQuery(args) || getWebSearchQuery(partialArgs) || getWebSearchQuery(pluginState);

    if (isArgumentsStreaming && !query) {
      return <div className={cx(inspectorTextStyles.root, shinyTextStyles.shinyText)}>{label}</div>;
    }

    return (
      <div className={inspectorTextStyles.root}>
        <span className={cx((isArgumentsStreaming || isLoading) && shinyTextStyles.shinyText)}>
          {label}
        </span>
        {query && (
          <>
            <span>: </span>
            <span className={highlightTextStyles.primary}>{query}</span>
          </>
        )}
      </div>
    );
  },
);

WebSearchInspector.displayName = 'CodexWebSearchInspector';

export default WebSearchInspector;
