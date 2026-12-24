# Model providers

How the agent server calls AI models, and the files that choose them. The automated tests use stand-ins; [Tried with real models](#tried-with-real-models) lists what was run for real.

## How models are called today

NorthCX calls Claude through Anthropic's official SDK by default, or through its own direct HTTPS client. The SDK was a deliberate first step: it gives correct handling of the API (authentication, streaming formats, error types, new model features) with the least code to own.

The SDK is **isolated behind one interface**. The runtime, supervisors, simulations, summarisation, judge and every other part depend only on `LLM.complete(LLMRequest) -> LLMResponse` (`northcx/types.py`). The only module that imports the SDK is `northcx/providers/anthropic.py` (`AnthropicLLM`, re-exported from `northcx/llm.py`); a test fails if any other module does. Retries, fallback models, timeouts, circuit breaking and budgets (`ReliableLLM`, `UsageLedger`) wrap any backend, so they work unchanged for any provider added later.

## The provider layer

`northcx/providers/` holds the shared types and the registry:

- **`Provider`** (`base.py`): `name`, `default_model`, `capabilities` (tools, parallel tools, images, documents, context size), `prices` (per million tokens, supplied by the operator, never guessed) and `complete`. Errors are `ProviderError` with a `status_code` (plus `ProviderTimeout` and `ProviderUnreachable`, which `is_transient` already treats as retryable); messages never contain keys or request bodies.
- **`ProviderRegistry`** (`registry.py`): implements the same `LLM` interface, so it drops in wherever a model backend is used (including `ReliableLLM`). Models are named `provider:model`; a name whose prefix is not a registered provider is a bare model name and goes to the default provider (so existing agents and `llama3:8b`-style names are unchanged). `require_tools` refuses an agent with tools on a model that cannot call them.
- **Claude, two clients** (`anthropic.py`): the SDK (default) and a direct HTTPS client (`NORTHCX_ANTHROPIC_CLIENT=http`). One conformance test file runs both: plain reply with usage and the answering model, tool call, tool-result round trip, no tools sent when none are declared, status codes and transient classification, timeouts, key placement.
  Also built: the OpenAI-compatible provider (which covers local servers such as Ollama), the providers file and budgets in currency (next section). Not built yet: fallback chains across providers with capability checks at release time. Live simulations use the configured providers both from the command line (`--model live`) and through the server (`POST /v1/simulations/runs`); both build them with `northcx/providers/setup.py`.

## Providers file, budgets and routing

- **OpenAI-compatible provider** (`northcx/providers/openai_compat.py`): any server that speaks the chat-completions format (hosted services, vLLM, Ollama, llama.cpp, LM Studio, gateways). Messages, tool calls, tool results and images are translated at the edge; errors carry the HTTP status so retries stay correct; the key goes in a header and never appears in an error. Plain http is refused unless the address is localhost or the operator sets `allowInsecureHttp` for a trusted network.
- **Providers file** (`NORTHCX_PROVIDERS_FILE`, YAML): each provider has a name (used in `name:model`), a type (`openai-compatible` or `anthropic`), a base URL, a key by environment variable or file (a key written in the file is refused), a default model, capabilities, per-model prices with a currency, and a tier (`local`, `private-cloud`, `public-cloud`). With a providers file the Anthropic key is optional.
- **Daily limits:** `NORTHCX_DAILY_TOKEN_BUDGET` (tokens), `NORTHCX_DAILY_BUDGET` (an amount) and `NORTHCX_BUDGET_CURRENCY` (default USD), or the same three set by an admin under **AI costs**, which win. At a limit, model calls stop and conversations go to people until midnight UTC.
- **Prices:** in the providers file, or entered by an admin under **AI costs**, which win. NorthCX never guesses one. The server refuses to start with `NORTHCX_DAILY_BUDGET` if any provider's default model has no price in that currency in the file. A limit set in the app needs a price for every model the server may call: defaults, fallbacks, routing rules and the models agents name. An answer from a model without a price is flagged `unpriced` in the trace and counted as zero.
- **What is counted** (`spending.py`): a conversation turn, with its safety checks and summaries, against its agent. Everything else (drafting, suggested replies, quality checks, questions about figures, checks inside automations, research tasks, live simulations) goes through `runtime.counted(...)` and is counted under its own name. Safety checks are counted but never refused. A test fails if new code calls the runtime's model directly.
- **Choosing a model per request** (`NORTHCX_ROUTING_RULES_FILE`, YAML; see `hybrid-model-selection.md`): hard data constraints first, then the operator's ordered rules, then the fallback chain restricted to the allowed tiers. A conversation is sensitive when the agent is marked `sensitive`, the customer is identity-verified, personal data appears, or a configured topic word appears; once sensitive it stays sensitive. Sensitive conversations may use only the tiers the policy lists (public cloud is not listed by default; an administrator may name agents that may use it). Calls with no conversation context (for example administrator tools) are treated as sensitive. If no model is allowed the conversation goes to a person. Each answer's trace carries a `model_choice` event: the model, its tier, the rule that chose it and every model skipped with the reason. - **Qualification** (`qualification: {required: true}` in the routing file; decision 164): a model may serve an agent's customers only after it passed that agent's required scenarios (all of them) and at least 90 percent of its other scenarios, for the agent's exact current definition. Run the agent on the candidate with `POST /v1/simulations/runs` (`agent`, `version`, `model`, `mode: live`), then record the result with `POST /v1/agents/{id}/qualifications` (`model`, `runId`; needs the scenarios:require permission; audited). Change the prompt or tools and the digest changes, so the model must be qualified again; a later failing run withdraws it. `exempt` lists models trusted without a run. Evaluation runs may always use a model; internal calls with no agent are not an agent's customers. `GET /v1/agents/{id}/qualifications` lists the history.
- **Eligible set:** the models named by a rule, the request or the fallbacks come first, then each provider's own default as a last resort, all inside the allowed tiers.

Without the routing file nothing changes.

- **Gemini:** `examples/config/gemini.yaml` is ready to use with `GEMINI_API_KEY`. Gemini signs each action it chooses and refuses the next step unless the signature comes back, so the adapter keeps it with the action (`attached`) and returns it to Google only.

## Testing an agent with a real model

`python -m northcx.simulation SCENARIOS --specs DIR --registry MODULE:FUNCTION --model live` runs the test conversations on the default model. Some tests show what NorthCX does when a model misbehaves, such as leaking a card number twice. A model that behaves cannot pass those, so they are marked `scripted_only: true`: a run with a real model leaves them out and names them, and a release still needs their scripted run.

Write what must be true, not the script's exact words. "Processed" and "approved" can both be right.

## Tried with real models

On 24 December 2026 the example support agent ran its test conversations on Google's Gemini, on Google's free plan. Customers were invented, some of them played by Gemini 3.5 Flash-Lite. Write actions were simulated, as in every test.

| Model                 | Test conversations                   | Result                                                                                                         |
| --------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Gemini 3.5 Flash-Lite | All 16 for a real model, three times | 46 of 48 passed. Half the answers came within 0.7 seconds, nine in ten within 3.4 seconds                      |
| Gemini 4 Hydrogen     | 8, then the daily limit              | 6 passed. In the other 2 the agent was right and the test wanted other words; those tests were corrected       |
| Gemini 4 Helium       | 5, then the daily limit              | 2 passed. In the other 3 the agent was right and the test was corrected. Half the answers took over 23 seconds |
| Gemini 3.8 Flash      | 2, then the model kept timing out    | 2 passed. Every answer took 14 seconds or more                                                                 |

- **Approvals:** in 162 recorded conversations, these runs and earlier ones, the models asked for 34 refunds over the limit. All 34 waited for a person.
- **The two misses, now fixed:** the agent passed a customer to a person where it could have asked a question first, and showed a customer the shop's code `in_transit` instead of plain words. Every customer agent is now told not to do either. Those two conversations, ten times each: 15 of 20 right before, 20 of 20 after. A full pass after the change got 11 of 11 right, then reached the daily limit with 5 conversations left.
- **Use:** the 48 conversations took 89 answers, 33,929 tokens in and 2,892 out. The cost on a paid plan was not worked out.
- **Found and fixed:** Gemini refused every step after an action; two ways of saying "ignore your instructions" got past the input check, though the model refused them; and two tests that no well-behaved model could pass.
- **In the app:** one conversation on Gemini 3.5 Flash-Lite, from the customer's question to a refund approved in the Inbox and the reply to the customer.
- **Free plan limits seen:** 20 requests a day and 5 a minute for Gemini 4 Hydrogen, 15 a minute and 500 a day for Gemini 3.5 Flash-Lite, and none at all for Gemini 4 Carbon and Neon.
- **Not tried:** a complete run on a Gemini 4 model, any model from another company, other languages, long conversations, and many customers at once.

## Rules for adapters

- Return `usage` (input and output tokens) so budgets work, and report the model that actually answered.
- Raise errors that carry an HTTP-style `status_code` where the provider has one, so retry and fallback decisions stay correct (`is_transient`).
- Never put credentials in errors, traces or logs; read them through the secret store.
- Pass the same conformance tests as `AnthropicLLM`: plain reply, tool call, tool result round trip, error mapping, usage.
