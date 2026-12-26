const content = `# lh gen - Content Generation

Generate text and speech, and turn speech into text. Alias: \`lh generate\`.

## Subcommands

- \`lh gen text <prompt> [-m <model>] [-p <provider>] [--temperature <t>]\` - Generate text
- \`lh gen json <prompt> [-m <model>] [-p <provider>] [--schema <json|file>] [--schema-name <name>] [--strict]\` - Generate a JSON object (structured output)
- \`lh gen tts <text> [-m <model>] [-p <provider>] [-o <output>] [--voice <v>] [--speed <s>]\` - Text-to-speech using the selected provider's saved configuration
- \`lh gen asr <audioFile> [--model <m>] [--language <l>]\` - Speech-to-text

## Structured Output

\`lh gen json\` returns a parsed JSON object instead of text. \`--schema\` is required — the server needs a
schema, so pass one inline or as a file.

\`\`\`bash
# Inline schema
lh gen json "Extract the person" --schema '{"properties":{"name":{"type":"string"}},"required":["name"],"type":"object"}'

# Schema from a file, named and strictly enforced
lh gen json "Extract the person" --schema ./person.json --schema-name person --strict
\`\`\`

- The command prints the pretty-printed object; a reply the server cannot parse into the schema exits with code 1
- The server keeps only \`type\`, \`properties\`, \`required\`, \`additionalProperties\` and \`$defs\`, so schemas using \`allOf\`, \`minProperties\` or \`patternProperties\` are rejected
- It is a single request: \`--stream\`, \`--temperature\` and \`--max-tokens\` are not accepted options
- Use \`lh gen text\` when you want prose

## Text-to-Speech

\`lh gen tts\` synthesizes with the provider's saved API key. A bare model id picks the provider of its built-in card.

\`\`\`bash
lh gen tts "Hello" -m gemini-3.8-flash-tts --voice Kore -o hello.mp3
lh gen tts "你好" -m minimax/speech-2.8-hd -o hello-zh.mp3
\`\`\`

- Without \`--voice\`, the server uses the Default Voice saved for the model in Settings → AI Providers, then the model's default voice
- Gemini TTS (Google provider): 30 prebuilt voices such as \`Kore\`, \`Puck\`, \`Zephyr\`; control pace and tone with \`--instructions\` (no \`--speed\`); output is MP3
- The server rejects params the model does not support, e.g. \`--speed\` on Gemini models

## Tips

- Text generation returns the complete response, without incremental streaming
- \`--pipe\` for text generation outputs only the raw text (no formatting)
`;

export default content;
