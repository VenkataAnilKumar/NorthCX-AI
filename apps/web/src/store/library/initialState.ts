import { initialKnowledgeBaseState, type KnowledgeBaseState } from './slices/crud';

export type KnowledgeBaseStoreState = KnowledgeBaseState;

export const initialState: KnowledgeBaseStoreState = initialKnowledgeBaseState;
