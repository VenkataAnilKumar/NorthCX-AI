import { type BuiltinRender } from '@northcx/types';

import CreateDocumentRender from './CreateDocumentRender';

export const NotebookIdentifier = 'northcx-notebook';

export const NotebookApiName = {
  createDocument: 'createDocument',
} as const;

export const NotebookRenders: Record<string, BuiltinRender> = {
  [NotebookApiName.createDocument]: CreateDocumentRender as BuiltinRender,
};
