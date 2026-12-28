'use client';

import { defineFixtures, single, variants } from './_helpers';

export default defineFixtures({
  identifier: 'northcx-web-browsing',
  fixtures: {
    crawlMultiPages: single({
      args: {
        urls: ['https://example.com', 'https://docs.example.com'],
      },
      pluginState: {
        results: [
          {
            crawler: 'firecrawl',
            data: {
              content: 'NorthCX ships desktop and web experiences for AI collaboration.',
              description: 'Product homepage',
              title: 'NorthCX',
              url: 'https://example.com',
            },
            originalUrl: 'https://example.com',
          },
          {
            crawler: 'firecrawl',
            data: {
              content: 'Developer documentation for routing, tooling, and local testing.',
              description: 'Docs homepage',
              title: 'NorthCX Docs',
              url: 'https://docs.example.com',
            },
            originalUrl: 'https://docs.example.com',
          },
        ],
      },
    }),
    crawlSinglePage: single({
      args: { url: 'https://example.com/blog' },
      pluginState: {
        results: [
          {
            crawler: 'firecrawl',
            data: {
              content: 'Recent product updates and engineering notes.',
              description: 'Blog landing page',
              title: 'NorthCX Blog',
              url: 'https://example.com/blog',
            },
            originalUrl: 'https://example.com/blog',
          },
        ],
      },
    }),
    search: variants([
      {
        args: {
          query: 'NorthCX devtools preview route',
          searchEngines: ['google', 'bing'],
        },
        label: 'With results',
        pluginState: {
          query: 'NorthCX devtools preview route',
          results: [
            {
              content: 'Documentation and implementation notes about local preview tooling.',
              engines: ['google'],
              title: 'Preview tooling guide',
              url: 'https://docs.example.com/preview-tooling',
            },
            {
              content: 'Issue thread describing the /devtools route rollout.',
              engines: ['bing'],
              title: 'Builtin render devtools issue',
              url: 'https://linear.example.com/issue/',
            },
          ],
        },
      },
      {
        args: {
          query: 'undocumented internal preview snapshot harness',
          searchEngines: ['google'],
        },
        label: 'No results',
        pluginState: {
          query: 'undocumented internal preview snapshot harness',
          results: [],
        },
      },
    ]),
  },
});
