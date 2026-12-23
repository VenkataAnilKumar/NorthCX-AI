import type { BuiltinSkillManifest } from '@northcx/types';

export const NorthCXIdentifier = 'northcx-app';

// The app icon, embedded so it shows wherever the skill is listed
const NORTHCX_AVATAR =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAAEMklEQVR42tVaS2wbRRj+/vV6HTuxnZfApq0CTjAhVZM4QWlKQxA9hKeKI1QBh7biwPNAhVS4ACoIJEC0cDFIcACkSjzEQ0FKwyEIKVF7CQ0USkweCwoopAlNWrwOG7+yP4fGJpHjuo3X9vq77ezM+vtmvn/mn/EQMsDuba9FGfwE7iagiYnqCKhFAcDAAjH/waAxhjaMiPB1eHJ0YaO6lFbS1FThMFufI+ZnQFQBI4B5iZnfUlaibyIYXMoowN7YWENSeR8RumBEMA+FVGUvZFlJE1DW3HyDBeZvQfDAwGBgjLTY3tDZs78DgLBaLkpkfs/o5Fd7fDuTOZDsfBMAOFt8jxHoaZQIiOhG6Rr3dOzvc2cIDQ0Wh805TQQXSggMlpXQhR2Cw2bvLTXyl6xEDQ5HlV8AkR+lCiK/AKbWkhXA1CoYwz6MMpE3MQBwCQCcxaTedG0CfY+EYTbxZpo7hWIRl0yMIz0qhp5SsKIB4ejmqIjFIH9HQxxH7/sX9bUaAKA/KG36WwUVUG3T8Ma9Kva1xNakN4yBccMLYDzsi+HVu1TUlK/3+uiMiPmwYFwBnpoEAr0qbr0+seH7XOyTVwGSiXGoO4LDty/DImbKjtmYAnbVxRDoVVNBmgmjMyLkRZNxBFTbNBzpWcaB9giIKGv9XHt/7X4g9w+JJux/dA/2XyF5ABgYNxtHwLYdN4P2HMRh6RUsxK1Z60+dJ0yeF40joL6zDQDgaGzB69e9jXfHtqH1mBM979vx82z6z5z4VdJn5HXap8LT4Us9V7jcOHqyEtMXTRj504wDn9jBzLr7XzcBbq8HFdWV66bHRDT6/2lHGa+LizmFcHpGNI6ApH3W7Flxz7NPwFJuA4jg9h/Ej+qW1Ptvxs3Y6EiqaNNo/c62tDKXtx5PfvxO6vlzdTcmfziGB53fo18n/+syAlVb3aje6s6+MtusCO5+Hi8s7sPwb/otPzl/ydvVcWWBzoxfBodx6vgI4ppgHAE33bYza52Lf81hMPABZoNTuqctOQmo2nJ5+yRicYx80Y/TXw1AiyfykjSKegdvEjNjExgMfIjQ7Hxe0/XcBHT60sqWQ2EMf/QZgt+d0mmizJMAW1UlXF7PBkH6JSJKuCDkcxJQ3+FLra75DNL8Cej0FSRI8yJAsllBJhOOH3ox70GaDeRsaf8HV3k6J1okxKOxgvn8MggJzJi72lYJY5AHwNMCiM+gRMHAuADmPpSsAu4r3b+YGPOKGqoTIMtRIu3lUut8Iu0lyHI0GYvkaG47QUR3l4j3B5WfRu8EwMnEnBVVeYgZE8Ynz1NKZOmB1bOENTsyWVY4gi4wDxnY9yc5qu7CxEQ4WbbuYDK2eE6NWi2fWizWFQJuAZFkEOZLDLymKBcej8lyeF0sZGpz6bqNdj9B6Cbw9uJct0GQQcOIoC/TdZv/AIPIi9vOvdkuAAAAAElFTkSuQmCC';

export const NorthCXManifest: BuiltinSkillManifest = {
  avatar: NORTHCX_AVATAR,
  description:
    "Read and change NorthCX platform data through the `lh` CLI, including this agent's own configuration. ACTIVATE when the user wants to: (1) change this agent — system prompt / persona, tools / plugins / skills, model or provider, knowledge bases or files, opening message, or topic title; (2) work with any platform resource — projects, tasks, agents, topics, messages, memory, documents, knowledge bases, files, search, content generation, models / providers / plugins, MCP servers / connectors (add, list, refresh or remove an MCP server, `lh mcp`), evals, usage stats, custom webhooks (list, create, rename, edit, pause, rotate a key, delete, or post results to a Channel, `lh webhook`) and automations, i.e. MCP Events subscriptions (list, view, rename, check, delete, `lh automation`); (3) connect a chat-platform bot — Discord, Telegram, Slack, Feishu (飞书), Lark, QQ, WeChat (微信), e.g. '接入飞书', 'connect my Slack'; (4) read another conversation — the message contains a topic id (`tpc_…`) or a `<refer_topic>` tag. Without activation you cannot read or change platform data; you can only describe what you would do.",
  identifier: NorthCXIdentifier,
  name: 'northcx-app',
  source: 'builtin',
};
