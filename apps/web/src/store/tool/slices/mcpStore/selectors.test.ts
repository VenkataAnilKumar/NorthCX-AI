import { describe, expect, it } from 'vitest';

import { initialState } from '../../initialState';
import { type ToolStoreState } from '../../initialState';
import { mcpStoreSelectors } from './selectors';

const baseState: ToolStoreState = { ...initialState };

describe('mcpStoreSelectors', () => {
  describe('isPluginInstallLoading', () => {
    it('should return true when plugin is loading', () => {
      const state: ToolStoreState = {
        ...baseState,
        pluginInstallLoading: { 'plugin-a': true },
      };
      const result = mcpStoreSelectors.isPluginInstallLoading('plugin-a')(state);

      expect(result).toBe(true);
    });

    it('should return false when plugin is not loading', () => {
      const state: ToolStoreState = {
        ...baseState,
        pluginInstallLoading: { 'plugin-a': false },
      };
      const result = mcpStoreSelectors.isPluginInstallLoading('plugin-a')(state);

      expect(result).toBe(false);
    });

    it('should return undefined when plugin id is not in loading map', () => {
      const state: ToolStoreState = {
        ...baseState,
        pluginInstallLoading: {},
      };
      const result = mcpStoreSelectors.isPluginInstallLoading('nonexistent')(state);

      expect(result).toBeUndefined();
    });
  });

  describe('getMCPConnectionTestState', () => {
    it('should return both error and loading state', () => {
      const state: ToolStoreState = {
        ...baseState,
        mcpTestErrors: { 'plugin-a': 'Timeout' },
        mcpTestLoading: { 'plugin-a': false },
      };
      const result = mcpStoreSelectors.getMCPConnectionTestState('plugin-a')(state);

      expect(result).toEqual({ error: 'Timeout', loading: false });
    });

    it('should return loading true when testing', () => {
      const state: ToolStoreState = {
        ...baseState,
        mcpTestErrors: {},
        mcpTestLoading: { 'plugin-a': true },
      };
      const result = mcpStoreSelectors.getMCPConnectionTestState('plugin-a')(state);

      expect(result).toEqual({ error: undefined, loading: true });
    });

    it('should return default values when plugin has no test state', () => {
      const state: ToolStoreState = {
        ...baseState,
        mcpTestErrors: {},
        mcpTestLoading: {},
      };
      const result = mcpStoreSelectors.getMCPConnectionTestState('plugin-a')(state);

      expect(result).toEqual({ error: undefined, loading: false });
    });
  });
});
