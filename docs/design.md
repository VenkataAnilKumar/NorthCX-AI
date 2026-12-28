# NorthCX design

How the app looks and sounds. The `ux` skill covers how screens behave.

## Overview

People use NorthCX for hours while supervising customer conversations, so the screens are calm: a near-neutral canvas, few colours, and the conversation or record in front. Every screen works in light and dark, and on a computer and a phone.

Components come from `@lobehub/ui`. NorthCX sets its own values for that library's tokens in `apps/web/src/styles/northcx.css`, which is the one place to change a colour. Use tokens by name (`cssVar.colorText`), never the values below.

## Colors

**Colour shows who is acting.** This is the one rule that is ours alone:

| Colour | Meaning                                      | Light     | Dark      | Variable             |
| ------ | -------------------------------------------- | --------- | --------- | -------------------- |
| Teal   | A customer agent is acting, or acted         | `#0f8f86` | `#2ab3a6` | `--ncx-agent-solid`  |
| Amber  | A person acted, or something waits for one   | `#ffb321` | `#ffb321` | `--ncx-person-solid` |
| Petrol | The brand: the navigation rail, main buttons | `#0f2f33` | `#0b2225` | `--ncx-rail`         |

- Teal and amber mean nothing else. For success, warning and error use `colorSuccess`, `colorWarning` and `colorError`.
- Colour never carries a meaning alone: add a word or an icon.
- `colorPrimary` is for the one most important action on a screen, focus and links.
- Rank text with `colorText`, `colorTextSecondary`, `colorTextTertiary` and `colorTextQuaternary` (disabled), not with colour.
- Page: `colorBgLayout`. Cards and panels: `colorBgContainer`. Menus and dialogs: `colorBgElevated`. Do not use a text colour as a surface or the reverse.
- Dividers: `colorBorderSecondary`; stronger edges: `colorBorder`. Hover: `colorFillTertiary`.
- Some shorthands of `@lobehub/ui` cover only part of the tokens. `Text` has no `tertiary` type and `Tag` has no `primary` colour, and a wrong value fails silently, so set the token itself: `color={cssVar.colorTextTertiary}`.

## Typography

Hanken Grotesk for the interface and `Geist Mono` for code and figures that must line up.

- Text: `fontSize` 14px for most, `fontSizeSM` 12px for captions, `fontSizeLG` 16px for emphasis. There is no 13px.
- Headings: `fontSizeHeading1` to `fontSizeHeading5` (38 to 16px) with `fontWeightStrong` (600).

## Layout

Spacing follows a 4px scale through the padding and margin tokens: `XXS` 4, `XS` 8, `SM` 12, base 16, `MD` 20, `LG` 24, `XL` 32. Keep a clear rhythm — tight space inside a group (8px), more between groups (16px), most between sections (24–32px). Cards use 16–24px padding.

The 4px scale governs gaps, padding, and margins — and only those. Two things are deliberately not on it: radius is a separate scale (see [Shapes](#shapes); it includes a 6px step, `borderRadiusSM`), so never reuse a radius value as spacing; and icon pixel sizes and 1px hairline borders are dimensions, not spacing. Icon sizes come from `ICON_SIZE` (10 / 12 / 14 / 16 / 18 / 20 / 24) and `ICON_DISPLAY_SIZE` (28 – 96) in `@northcx/const/iconSize`; an icon beside a text label omits its size and inherits the label's font-size, so it is never larger than the label. Off-scale spacing values (6, 10, 13…) are drift — round to the nearest scale step. Reserve a one-off off-scale value for genuine optical tuning, never as a default.

Layouts must work across appearances and form factors: every surface ships light and dark and desktop and mobile variants. Mobile is not an afterthought — `apps/web/src/routes/(mobile)` and `.mobile`/`.desktop` component variants exist for exactly this. Center primary content and let side padding grow at wider breakpoints.

## Elevation & Depth

Hierarchy comes from tonal surfaces and borders first, so shadows stay subtle. Lift only what genuinely floats:

- Raised cards / panels: `boxShadowTertiary`, barely-there — most cards need none, just a `colorBorderSecondary` edge.
- Popovers and menus: `boxShadowSecondary`.
- Modals and dialogs: `boxShadow`, the strongest tier.

The shadow tokens are shared across light and dark. Only the surface and border colors change between themes. Tooltips take the lightest treatment on `colorBgSpotlight`. Pair each elevation with the matching radius below, and prefer a border over a shadow when both would read.

## Motion

Motion clarifies change; it is never decoration. Honor `prefers-reduced-motion` by dropping nonessential animation.

When motion helps — revealing, moving, or connecting elements — keep it short and physical: roughly 100–200ms for state changes and popovers, up to \~300ms for overlays and modals. Avoid long, looping, or attention-grabbing animation. For AI/loading moments, pick the loader from the `ux` skill's scenario table (skeletons, base-ui `Spin`, `variant="network"` for AI work) over ad-hoc spinners.

## Shapes

Radii stay soft but tight, and one family per view:

- `borderRadiusXS` 4px — tags, chips
- `borderRadiusSM` 6px — inputs, small controls
- `borderRadius` 8px — the default, for buttons and cards
- `borderRadiusLG` 12px — menus, modals, large surfaces

Reserve fully round (`9999px`) for pills, avatars, and circular icon buttons. Don't mix rounded and sharp corners in one view.

## Components

Prefer the system's components over bespoke markup, in this order:

1. `@lobehub/ui/base-ui` — headless primitives, first choice for new code (`Select`, `Modal` / `createModal` / `confirmModal`, `DropdownMenu`, `ContextMenu`, `Popover`, `ScrollArea`, `Switch`, `Toast`, `FloatingSheet`).
2. `@lobehub/ui` root — richer composed components when base-ui has no counterpart.

When base-ui has the component, use it — don't reach for the root version, and only drop to an underlying primitive when the library has no counterpart at all.

Default control height is 36px (`controlHeight`); use `controlHeightSM` 28px and `controlHeightLG` 40px for the other sizes. One primary (`colorPrimary` fill) per view for the most important action, default (surface fill + `colorBorder`) for ordinary actions, text/link for low-emphasis, and danger (`colorError`) for destructive actions. Hover and active states step through the `colorFill*` / `color{Name}Hover` ramps; disabled uses `colorTextQuaternary` text with a not-allowed cursor. Every interactive element shows a visible focus ring at `:focus-visible`.

Use StyleX with the theme tokens for new SPA styles. Follow the [React styling guide](../.agents/skills/react/SKILL.md#styling) for dynamic values, existing styles and migration exceptions.

## Voice & Content

Copy is part of the design: precise, calm and free of filler.

- One word per thing. An **agent** talks to customers; an **assistant** helps the team. The other fixed names are the menu's: Inbox, Conversations, Customers, Tasks, Knowledge, Simulations, Automations, Quality, Analytics.
- Prefer plain words over jargon; when a technical term is unavoidable, gloss it in plain English.
- Clarity first — short sentences, strong verbs, few adjectives. No hype ("revolutionary", "epic", "100%").
- Layered, not split — one main line that is simple and actionable, plus an optional second line (subtitle, helper text, tooltip) for precision or boundaries. Don't ship "simple vs pro" variants.
- Consistent verbs — reuse the same verb for the same action everywhere: Create / Connect / Run / Pause / Retry / View details / Clear memory.
- Write English UI text in sentence case: capitalize only the first word and proper nouns (`Start new topic`, `Scheduled tasks`, `Create API key`). Product concepts in the canonical list are ordinary nouns in running text (`agent`, `topic`, `workspace`). Keep the capitals of brands and products (NorthCX, GitHub, Claude Code) and a third-party console's own field names.
- Every message tells the user what to do next. Name actions with a verb and a noun (`Create agent`, `Delete session`), never a bare `Confirm`, `OK`, or `Submit`.
- Confirm outcomes by naming the specific thing that changed; skip "successfully" and superlatives.
- In-progress states use a present participle with an ellipsis (`Generating…`, `Saving…`).

## Do's and Don'ts

- Read semantic tokens (`cssVar.colorText`, `cssVar.colorPrimary`, …); they adapt to the user's theme and to light/dark. Don't hard-code hex values from this file.
- Rank information with the text-opacity scale (`colorText` → `colorTextTertiary`). Don't signal state with color alone — pair it with an icon or label.
- Do keep solid `colorPrimary` for the single most important action and for state. Don't spread brand color as decoration.
- Do design all four data states — empty, loading, error, success. Don't ship only the happy path.
- Do build light + dark and desktop + mobile for every surface. Don't treat mobile or dark as an afterthought.
- Do keep `colorBg*` (surfaces) and the text/`colorFill` scales distinct. Don't swap a surface token for a text token.
- Do reach for `@lobehub/ui/base-ui` first, then `@lobehub/ui`. Don't rebuild a component the system already provides.
- Hold WCAG AA contrast (4.5:1 for body text) and show a visible `:focus-visible` ring.
- Don't mix rounded and sharp corners.
