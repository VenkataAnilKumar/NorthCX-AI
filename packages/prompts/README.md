# @northcx/prompts

This package contains prompt chains and templates for the NorthCX application.

## Features

- **Prompt Chains**: Reusable prompt templates for various AI tasks
- **Multi-language Support**: Prompts for multiple languages
- **Type Safety**: Full TypeScript support with proper type definitions

## Available Prompt Chains

- `chainSummaryTitle` - Generate conversation titles
- `chainLangDetect` - Detect language of input text
- `chainTranslate` - Translate content between languages
- `chainPickEmoji` - Select appropriate emojis for content
- `chainAnswerWithContext` - Answer questions using knowledge base context
- `chainAbstractChunkText` - Summarize text chunks

## Development

```bash
# Run unit tests
pnpm test
```

## Architecture

```
src/
├── chains/           # Prompt chain implementations
├── prompts/          # Prompt templates and utilities
└── index.ts          # Main exports
```
