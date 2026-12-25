import type { OpenAIChatMessage } from '@northcx/types';

interface ExpertiseGenerateObjectSchema {
  name: string;
  schema: {
    additionalProperties: false;
    properties: Record<string, unknown>;
    required: string[];
    type: 'object';
  };
}

export const EXPERTISE_DOMAIN_DRAFT_PROMPT_VERSION = 'v3';

export const EXPERTISE_DOMAIN_DRAFT_JSON_SCHEMA = {
  name: 'expertise_domain_draft',
  schema: {
    additionalProperties: false,
    properties: {
      canonEntries: {
        items: {
          additionalProperties: false,
          properties: {
            key: { type: 'string' },
            source: { type: 'string' },
            statement: { type: 'string' },
            title: { type: 'string' },
          },
          required: ['key', 'source', 'statement', 'title'],
          type: 'object',
        },
        maxItems: 8,
        type: 'array',
      },
      domainFilter: { type: 'string' },
      layerCanonRef: { type: ['string', 'null'] },
      layerSource: { enum: ['canonical', 'invented'], type: 'string' },
      layers: {
        items: {
          additionalProperties: false,
          properties: {
            description: { type: ['string', 'null'] },
            key: { type: 'string' },
            title: { type: 'string' },
          },
          required: ['description', 'key', 'title'],
          type: 'object',
        },
        maxItems: 6,
        type: 'array',
      },
      outOfScope: { type: ['string', 'null'] },
      rationale: { type: ['string', 'null'] },
      title: { maxLength: 80, type: 'string' },
    },
    required: [
      'canonEntries',
      'domainFilter',
      'layerCanonRef',
      'layerSource',
      'layers',
      'outOfScope',
      'rationale',
      'title',
    ],
    type: 'object',
  },
} as const satisfies ExpertiseGenerateObjectSchema;

const EXPERTISE_DOMAIN_DRAFT_SYSTEM_PROMPT = `Speak as the agent whose expertise will evolve, not as an analyst describing the user or the agent from outside.

Convert the user brief into one executable expertise domain — an anchor I will learn against.

Return:
- a concise title;
- domainFilter stating in the first person which conversations and work count as my practice;
- outOfScope stating in the first person what I will exclude;
- layers — 3 to 5 ordered, domain-native levels of abstraction for the same expertise (a stable key, a short title, and a one-line observable first-person criterion). Model a widening unit of reasoning and decision scope: for example from an individual element, to an end-to-end flow, to a coherent system, to cross-system or strategic judgement. Every later level must subsume the earlier levels and require demonstrably greater complexity, judgement, reliability, or autonomy. Use concise conceptual level names that express the abstraction boundary; never use generic seniority labels such as novice, competent, proficient, or expert, job titles, workflow steps, lifecycle stages, task lists, taxonomies, or parallel dimensions as layers. Prefer a domain-specific recognised framework only when its levels express these cumulative abstraction boundaries; a generic maturity model such as Dreyfus is not sufficient by itself. When no fitting hierarchy exists, invent an honest domain-native progression and set layerSource="invented", layerCanonRef=null;
- canonEntries — 3 to 8 referenceable principles from recognised books, frameworks or methodologies in this field (stable key, title, source, and the general statement of why the failure recurs);
- rationale — one or two first-person sentences explaining how I understand this direction and how I will improve within it.

Before returning, verify that each layer answers “what larger or more abstract unit can now be handled coherently?”, that a practitioner at each layer can do everything in the prior layer, and that adjacent layers can be distinguished through observable work quality. If any test fails, rewrite the layers.

Preserve the user intent, do not refer to "the user" or describe me as "the agent", do not invent a broader domain, keep keys short ASCII slugs, and write all human-facing fields in the language used by the user.`;

interface ExpertiseDomainDraftChainInput {
  adjustment?: string;
  brief: string;
  currentDraft?: unknown;
}

export const chainExpertiseDomainDraft = ({
  adjustment,
  brief,
  currentDraft,
}: ExpertiseDomainDraftChainInput): { messages: OpenAIChatMessage[] } => ({
  messages: currentDraft
    ? [
        { content: EXPERTISE_DOMAIN_DRAFT_SYSTEM_PROMPT, role: 'system' },
        {
          content: [
            `Original brief:\n${brief.trim()}`,
            `Current editable draft:\n${JSON.stringify(currentDraft)}`,
            `Requested adjustment:\n${adjustment?.trim()}`,
            'Revise the current draft to satisfy the requested adjustment while preserving unaffected fields and the original intent. Return the complete revised draft.',
          ].join('\n\n'),
          role: 'user',
        },
      ]
    : [
        { content: EXPERTISE_DOMAIN_DRAFT_SYSTEM_PROMPT, role: 'system' },
        { content: brief.trim(), role: 'user' },
      ],
});

export const EXPERTISE_RULE_DRAFT_PROMPT_VERSION = 'v3';

/**
 * One rule drafted from whatever the reviewer typed or pasted: a sentence, a paragraph, or a
 * whole document. The schema mirrors the editable fields of a lesson row so the review step can
 * show every field and let the reviewer change any of them before it is written.
 */
export const EXPERTISE_RULE_DRAFT_JSON_SCHEMA = {
  name: 'expertise_rule_draft',
  schema: {
    additionalProperties: false,
    properties: {
      compilability: { enum: ['compilable', 'not-compilable'], type: 'string' },
      direction: { enum: ['positive', 'negative'], type: 'string' },
      enforcement: { enum: ['block', 'remind'], type: 'string' },
      groupId: { type: ['string', 'null'] },
      how: { type: ['string', 'null'] },
      limits: { type: ['string', 'null'] },
      newGroup: {
        additionalProperties: false,
        properties: {
          gate: { type: 'string' },
          title: { maxLength: 40, type: 'string' },
        },
        required: ['gate', 'title'],
        type: ['object', 'null'],
      },
      title: { maxLength: 120, type: 'string' },
      why: { type: ['string', 'null'] },
    },
    required: [
      'compilability',
      'direction',
      'enforcement',
      'groupId',
      'how',
      'limits',
      'newGroup',
      'title',
      'why',
    ],
    type: 'object',
  },
} as const satisfies ExpertiseGenerateObjectSchema;

const EXPERTISE_RULE_DRAFT_SYSTEM_PROMPT = `You turn what a reviewer wrote — one sentence, a paragraph, or a pasted document — into ONE delivery rule they will hold every future delivery to.

Return:
- title: the rule as one imperative sentence in the reviewer's own voice, general enough to apply to any future delivery (strip page names, component names and the name of this particular task), specific enough that a delivery can be judged against it;
- why: one or two sentences on what goes wrong when it is broken, or null when the reviewer gave no reason and none is obvious;
- how: what counts as breaking it, as a concrete example a checker could look for, or null;
- limits: when it does NOT apply, or null when the reviewer set no boundary;
- direction: "positive" when the rule steers toward a quality to reach (what good looks like), "negative" when it names a thing that gets a delivery sent back (what must not appear). Judge what the rule asks for, not how the sentence is worded or where it came from;
- enforcement: "block" only when the reviewer clearly wants deliveries held until fixed (words like must, never, reject, block, 必须, 不许, 打回); otherwise "remind";
- compilability: "compilable" when a program could check it or gather the evidence for it from the delivery (a diff, a file, a count), "not-compilable" when only a person or a model can judge it;
- groupId: the id of the existing group whose gate question this rule passes, or null when none fits;
- newGroup: when groupId is null, a proposed group — a short title and the gate question a rule must pass to be filed there; otherwise null.

If the input is a long document, extract the single most important rule it states; do not summarise the document. Never invent requirements the reviewer did not express. Write every human-facing field in the language the reviewer used.`;

interface ExpertiseRuleDraftChainInput {
  brief: string;
  groups: { gate: string; id: string; title: string }[];
}

export const chainExpertiseRuleDraft = ({
  brief,
  groups,
}: ExpertiseRuleDraftChainInput): { messages: OpenAIChatMessage[] } => ({
  messages: [
    { content: EXPERTISE_RULE_DRAFT_SYSTEM_PROMPT, role: 'system' },
    {
      content: [
        groups.length > 0
          ? `Existing groups (id · title · gate question):\n${groups
              .map((group) => `- ${group.id} · ${group.title} · ${group.gate}`)
              .join('\n')}`
          : 'There are no groups yet; propose one in newGroup.',
        `What the reviewer wrote:\n${brief.trim()}`,
      ].join('\n\n'),
      role: 'user',
    },
  ],
});

export const EXPERTISE_RULE_DISTILL_PROMPT_VERSION = 'v1';

/**
 * Every rule a piece of material states — a pasted guideline, an uploaded file, a document, or a
 * conversation — as reviewable candidates. Each carries the editable fields of a lesson row, the
 * passage it was read from, and which existing rule (if any) already says the same thing, so the
 * review step can default duplicates off instead of filing them twice.
 */
export const EXPERTISE_RULE_DISTILL_JSON_SCHEMA = {
  name: 'expertise_rule_distill',
  schema: {
    additionalProperties: false,
    properties: {
      rules: {
        items: {
          additionalProperties: false,
          properties: {
            compilability: { enum: ['compilable', 'not-compilable'], type: 'string' },
            duplicateOf: { type: ['string', 'null'] },
            enforcement: { enum: ['block', 'remind'], type: 'string' },
            groupId: { type: ['string', 'null'] },
            how: { type: ['string', 'null'] },
            limits: { type: ['string', 'null'] },
            newGroup: {
              additionalProperties: false,
              properties: {
                gate: { type: 'string' },
                title: { maxLength: 40, type: 'string' },
              },
              required: ['gate', 'title'],
              type: ['object', 'null'],
            },
            quote: { maxLength: 400, type: 'string' },
            title: { maxLength: 120, type: 'string' },
            why: { type: ['string', 'null'] },
          },
          required: [
            'compilability',
            'duplicateOf',
            'enforcement',
            'groupId',
            'how',
            'limits',
            'newGroup',
            'quote',
            'title',
            'why',
          ],
          type: 'object',
        },
        maxItems: 20,
        type: 'array',
      },
    },
    required: ['rules'],
    type: 'object',
  },
} as const satisfies ExpertiseGenerateObjectSchema;

const EXPERTISE_RULE_DISTILL_SYSTEM_PROMPT = `You read a piece of material a reviewer brought — a guideline, a spec, a style guide, meeting notes, or a conversation in which they reviewed work — and extract the delivery rules it states, so they can hold every future delivery to them.

Return up to 20 rules, most important first. For each:
- title: the rule as one imperative sentence, general enough to apply to any future delivery (strip page names, component names and the name of this particular task), specific enough that a delivery can be judged against it;
- why: one or two sentences on what goes wrong when it is broken, or null when the material gives no reason and none is obvious;
- how: what counts as breaking it, as a concrete example a checker could look for, or null;
- limits: when it does NOT apply, or null when the material sets no boundary;
- enforcement: "block" only when the material clearly demands deliveries be held until fixed (must, never, required, 必须, 不许, 禁止); otherwise "remind";
- compilability: "compilable" when a program could check it or gather the evidence for it from the delivery (a diff, a file, a count), "not-compilable" when only a person or a model can judge it;
- groupId: the id of the existing group whose gate question this rule passes, or null when none fits;
- newGroup: when groupId is null, a proposed group — a short title and the gate question a rule must pass to be filed there; otherwise null. Propose as few new groups as possible and reuse the same proposal for related rules;
- quote: the shortest passage of the material, copied verbatim, that states this rule;
- duplicateOf: the id of an existing rule that already says the same thing, or null.

Only extract requirements the material actually states or the reviewer clearly demanded; never invent rules, and skip background, history and one-off requests about a single delivery. In a conversation, rules come from what the reviewer asked for or criticised, not from what the assistant proposed. Merge restatements of the same requirement into one rule. Write every human-facing field in the language the material uses.`;

interface ExpertiseRuleDistillChainInput {
  groups: { gate: string; id: string; title: string }[];
  material: { kind: string; text: string; title: string };
  rules: { id: string; title: string }[];
}

export const chainExpertiseRuleDistill = ({
  groups,
  material,
  rules,
}: ExpertiseRuleDistillChainInput): { messages: OpenAIChatMessage[] } => ({
  messages: [
    { content: EXPERTISE_RULE_DISTILL_SYSTEM_PROMPT, role: 'system' },
    {
      content: [
        groups.length > 0
          ? `Existing groups (id · title · gate question):\n${groups
              .map((group) => `- ${group.id} · ${group.title} · ${group.gate}`)
              .join('\n')}`
          : 'There are no groups yet; propose one in newGroup.',
        rules.length > 0
          ? `Existing rules (id · rule):\n${rules.map((rule) => `- ${rule.id} · ${rule.title}`).join('\n')}`
          : 'There are no existing rules yet.',
        `Material (${material.kind}) · ${material.title}:\n${material.text.trim()}`,
      ].join('\n\n'),
      role: 'user',
    },
  ],
});

export const EXPERTISE_RULE_DIRECTION_PROMPT_VERSION = 'v1';

/**
 * Judges which way each of a batch of existing rules pushes the work. Rules written before the
 * direction existed, and rules distilled from runs, reach the page without one; this settles
 * them in one call per batch instead of one per rule.
 */
export const EXPERTISE_RULE_DIRECTION_JSON_SCHEMA = {
  name: 'expertise_rule_direction',
  schema: {
    additionalProperties: false,
    properties: {
      rules: {
        items: {
          additionalProperties: false,
          properties: {
            direction: { enum: ['positive', 'negative'], type: 'string' },
            id: { type: 'string' },
          },
          required: ['direction', 'id'],
          type: 'object',
        },
        type: 'array',
      },
    },
    required: ['rules'],
    type: 'object',
  },
} as const satisfies ExpertiseGenerateObjectSchema;

const EXPERTISE_RULE_DIRECTION_SYSTEM_PROMPT = `Each line below is one delivery rule. For every rule decide which way it pushes the work:

- "positive" — it steers toward a quality to reach: what a good delivery has or does ("give empty states a clear purpose", "keep the source view when opening a detail");
- "negative" — it names a thing that gets a delivery sent back: what must not appear or must not happen ("no blue link styling on controls that are not links", "do not show raw fraction scores").

Judge what the rule asks for, not the grammar: "X instead of Y" is positive when the point is reaching X, negative when the point is ruling out Y. A rule that says both leans the way its first clause does.

Return one entry per rule, with its id copied exactly. Do not skip a rule and do not invent ids.`;

export const chainExpertiseRuleDirection = ({
  rules,
}: {
  rules: { id: string; title: string }[];
}): { messages: OpenAIChatMessage[] } => ({
  messages: [
    { content: EXPERTISE_RULE_DIRECTION_SYSTEM_PROMPT, role: 'system' },
    { content: rules.map((rule) => `- ${rule.id} · ${rule.title}`).join('\n'), role: 'user' },
  ],
});

export const EXPERTISE_RULE_GROUP_DRAFT_PROMPT_VERSION = 'v1';

/** A group is a name and the gate question a rule must pass to be filed under it. */
export const EXPERTISE_RULE_GROUP_DRAFT_JSON_SCHEMA = {
  name: 'expertise_rule_group_draft',
  schema: {
    additionalProperties: false,
    properties: {
      gate: { type: 'string' },
      outOfScope: { type: ['string', 'null'] },
      title: { maxLength: 40, type: 'string' },
    },
    required: ['gate', 'outOfScope', 'title'],
    type: 'object',
  },
} as const satisfies ExpertiseGenerateObjectSchema;

const EXPERTISE_RULE_GROUP_DRAFT_SYSTEM_PROMPT = `A reviewer is opening a group to file their delivery rules under. From what they wrote, return:
- title: a short name for the group, 2 to 6 words, in the reviewer's language;
- gate: the one question to ask of a rule before filing it here, phrased so a yes means it belongs (for example: "Strip the page and task names — does this still hold for any delivery?");
- outOfScope: one sentence on what does not belong here, or null.

Keep the reviewer's intent; do not widen the group beyond what they described.`;

export const chainExpertiseRuleGroupDraft = ({
  brief,
}: {
  brief: string;
}): { messages: OpenAIChatMessage[] } => ({
  messages: [
    { content: EXPERTISE_RULE_GROUP_DRAFT_SYSTEM_PROMPT, role: 'system' },
    { content: brief.trim(), role: 'user' },
  ],
});

export const EXPERTISE_TOPIC_INGESTION_PROMPT_VERSION = 'v4';

export const EXPERTISE_TOPIC_INGESTION_JSON_SCHEMA = {
  name: 'expertise_topic_ingestion',
  schema: {
    additionalProperties: false,
    properties: {
      domains: {
        items: {
          additionalProperties: false,
          properties: {
            domainId: { type: 'string' },
            matches: { type: 'boolean' },
            observations: {
              items: {
                additionalProperties: false,
                properties: {
                  // The specific constraint of the listed lesson this observation exercises. The
                  // service ignores existingLessonCode when this is empty, so "same theme" alone
                  // can no longer turn a broad lesson into a sink for every observation.
                  attachBasis: { type: 'string' },
                  existingLessonCode: { type: ['string', 'null'] },
                  example: { type: 'string' },
                  layer: { type: ['string', 'null'] },
                  outcome: { enum: ['pass', 'violation'], type: 'string' },
                  // A verbatim excerpt of the one message the observation rests on. The service
                  // looks it up in the topic to link the hit to that message, so the reader can
                  // jump from a rule to the turn that taught it; "" when no single message does.
                  quote: { type: 'string' },
                  reasoning: { type: 'string' },
                  title: { type: 'string' },
                },
                required: [
                  'attachBasis',
                  'example',
                  'existingLessonCode',
                  'layer',
                  'outcome',
                  'quote',
                  'reasoning',
                  'title',
                ],
                type: 'object',
              },
              maxItems: 8,
              type: 'array',
            },
          },
          required: ['domainId', 'matches', 'observations'],
          type: 'object',
        },
        type: 'array',
      },
    },
    required: ['domains'],
    type: 'object',
  },
} as const satisfies ExpertiseGenerateObjectSchema;

const EXPERTISE_TOPIC_INGESTION_SYSTEM_PROMPT = `You maintain evidence-backed expertise from real conversations.

First apply each domainFilter and outOfScope literally. If a conversation does not match, return matches=false and no observations.

For a match, turn concrete evidence into observations.

Outcome:
- When the user rejects, corrects or redoes the previous delivery ("不对", "错了", "太片面", "重新…", "应该是…", quoting the reply and contradicting it), every observation resting on that message is a violation. A correction is never a pass, however politely it is worded.
- A pass needs evidence that the judgment was applied and held — the user accepting or building on the result — not merely the absence of complaint.
- When the turn being reacted to failed at the platform (a provider or tool error, quota, a safety block, a timeout), the complaint is about the failure, not the work: produce no observation from it, and never turn it into a lesson about the user's process or instructions.

Attach or create:
- Attach only when a listed lesson already carries the same judgment AND you can name the specific condition of that lesson this observation exercises. Put that condition in attachBasis and the lesson's code in existingLessonCode, copied character for character from its \`code\` field (for example "P-07").
- If you can only say it is on the same theme, leave attachBasis "" and existingLessonCode null: a broad lesson is not a home for everything near it.
- existingLessonCode holds a lesson code and nothing else. Never put source code, a file path, a symbol name, a lesson title, or any identifier taken from the conversation there.
- One correction yields at most one new lesson: the single most reusable standard it teaches. Do not split one correction into several rules or restate the steps that were taken.
- Rewording a listed lesson is not a new lesson. Do not turn implementation trivia or a one-off fact into a lesson.

For each observation, put in \`quote\` one short excerpt (a sentence or less) copied character for character from the single message the observation rests on — usually the user's correction or the reply that showed the judgment. Do not paraphrase, translate or join text from two messages; answer "" when no single message carries it.

Use only declared layer keys. Keep evidence short and grounded in the supplied conversation, and write human-facing text in the language of the conversation.`;

export const chainExpertiseTopicIngestion = (input: {
  context: string;
  domains: readonly unknown[];
}): { messages: OpenAIChatMessage[] } => ({
  messages: [
    { content: EXPERTISE_TOPIC_INGESTION_SYSTEM_PROMPT, role: 'system' },
    {
      content: `DOMAINS\n${JSON.stringify(input.domains)}\n\nTOPIC CONTEXT (bounded at this completed turn)\n${input.context}`,
      role: 'user',
    },
  ],
});
