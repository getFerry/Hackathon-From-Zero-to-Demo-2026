---
name: tailwind-best-practices
description: Tailwind CSS v4 rules for this repo — how a design token becomes a utility class, when a class may carry an arbitrary value, the twMerge override contract, and the shape of globals.css. This skill should be used when writing, reviewing or refactoring any `className`, or when editing `src/frontend/styles/globals.css`. Triggers on tasks involving Tailwind classes, arbitrary values in square brackets, `@theme` tokens, theming, custom CSS or `@apply`, variants, and class strings built from props. Component structure and re-renders are `/react-best-practices`; which token to pick is `.agents/rules/design-foundations.md`.
---

# Tailwind v4 in this repo

There is no `tailwind.config.js`. The whole configuration is
[`src/frontend/styles/globals.css`](../../../src/frontend/styles/globals.css): `@import 'tailwindcss'`,
one `@theme` block of tokens, then `@layer base` / `@layer components` / `@layer utilities`. Pinned
`tailwindcss@4.3`. Class merging goes through `classNames()` (`clsx` + `twMerge`) from
`@/frontend/utils/classnames`.

This file is the **mechanics**: how a value reaches a class and what breaks when it doesn't.
**Which** token to reach for is `.agents/rules/design-foundations.md`; how a screen is assembled is
`.agents/rules/screen-anatomy.md`. Both auto-load on frontend files. The variant catalog, the
directive reference and the defaults that surprise are [`V4-REFERENCE.md`](V4-REFERENCE.md) — read it
before touching `globals.css`, before writing a variant you have not used here, and when a class
compiles but does nothing.

---

## 1. The namespace is the whole mechanism

A CSS variable in `@theme` generates utility classes **only if its name starts with a namespace
Tailwind knows**. The prefix is not decoration; it is the API. `--color-surface-primary` is in the
`--color-*` namespace, so `bg-surface-primary`, `text-surface-primary` and `border-surface-primary`
all exist. `--input-sm-height` is in no namespace, so it generates **nothing** — a **dead token**: a
variable you can only reach by writing its `var()` out by hand.

That is the entire explanation for the class this rule exists to prevent:

```tsx
// ✗ dead token forced into a class through an escape hatch
const INPUT_HEIGHT: Record<InputSize, string> = {
  md: 'h-[var(--input-md-height)]', // --input-md-height: 36px
  lg: 'h-[var(--input-lg-height)]', // --input-lg-height: 44px
};

// ✓ 36 / 44 are 9 / 11 on the 4px grid, so the scale utility already exists (Input.tsx)
const INPUT_HEIGHT: Record<InputSize, string> = { md: 'h-9', lg: 'h-11' };
```

Two fixes, in order. **Is the value on the scale?** Then it has a utility already and the token was
never needed. **Is it genuinely off-scale?** Then rename the variable into its namespace —
`--widget-radius: 24px` → `--radius-widget: 24px`, which turns `rounded-[24px]` and
`rounded-(--widget-radius)` into `rounded-widget` at every call site at once.

### The namespaces, and what each one generates

Verified against the pinned version, not recalled. A custom key in the left column gets the utilities
in the right column for free.

| Namespace                                                                                                   | Generates                                                                                                            | In this repo                                                                             |
| ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `--color-*`                                                                                                 | `bg-` `text-` `border-` `ring-` `fill-` `stroke-` `outline-` `shadow-` `caret-` `accent-` `divide-` `from-/via-/to-` | the bulk of the theme                                                                    |
| `--spacing-*`                                                                                               | `p-` `m-` `gap-` `w-` `h-` `size-` `min-*` `max-*` `inset-` `translate-` `space-`                                    | `--spacing` (4px); `--spacing-2/4/8/10/12` re-declared so `var()` resolves in custom CSS |
| `--text-*`                                                                                                  | `text-` font sizes (+ `--text-<key>--line-height`)                                                                   | `text-2xs`, `text-xs-plus`, `text-4xl`…                                                  |
| `--font-*`                                                                                                  | `font-` families                                                                                                     | `--font-body`                                                                            |
| `--font-weight-*`                                                                                           | `font-` weights                                                                                                      | `--font-weight-450` → `font-450`                                                         |
| `--radius-*`                                                                                                | `rounded-`                                                                                                           | Tailwind defaults only                                                                   |
| `--shadow-*`                                                                                                | `shadow-` (also `--inset-shadow-*`, `--drop-shadow-*`)                                                               | Tailwind defaults only                                                                   |
| `--container-*`                                                                                             | `max-w-` and `@sm:`-style container queries                                                                          | `--container-dashboard` → `max-w-dashboard`                                              |
| `--breakpoint-*`                                                                                            | `sm:` `md:` … responsive variants                                                                                    | Tailwind defaults only                                                                   |
| `--z-index-*`                                                                                               | `z-`                                                                                                                 | 15 tokens — **`z-dialog`, `z-tooltip`, `z-tour` all exist**                              |
| `--animate-*`                                                                                               | `animate-` (keyframes go inside `@theme`)                                                                            | `animate-widget-wiggle`, `animate-accordion-down`                                        |
| `--leading-*` `--tracking-*` `--ease-*` `--blur-*` `--aspect-*` `--perspective-*` `--tab-size-*` `--zoom-*` | their matching utilities                                                                                             | `--leading-relaxed`                                                                      |

**Not namespaces**, whatever they look like: `--duration-*`, `--input-*`, `--field-*`,
`--radio-*`, `--table-*`, `--sidebar-*`, `--widget-radius`, `--h-document-content`. Every one of
these in `globals.css` today is a dead token. They are legitimate as plain CSS variables consumed by
custom CSS in `@layer components` (`--h-document-content` is used exactly that way and is fine).
They are **not** legitimate as the payload of a `[var(--x)]` class.

Before adding a token, decide which of the two it is:

- **It should become a class** → put it in a namespace, in `@theme`.
- **It is plumbing for custom CSS or for JS** → `:root`, not `@theme`, so the next reader can see at
  a glance that no utility exists for it.

Tokens whose value references another variable belong in `@theme inline`, or the `var()` resolves
against the wrong cascade level.

---

## 2. The ladder: how to reach a value

Take the highest rung that produces the value. Every rung down is one the reviewer will ask about.

1. **A scale utility** — `h-9`, `px-3`, `gap-2`, `text-sm`, `rounded-full`, `size-4`. The spacing
   scale is open-ended: every integer compiles to `calc(var(--spacing) * n)`, so `mt-17` is 68px and
   `w-150` is 600px. There is no arbitrary value for a multiple of 4.
2. **A token utility** — `bg-surface-primary`, `text-text-secondary`, `border-border-default`,
   `z-dialog`, `max-w-dashboard`, `text-xs-plus`. This is the rung the repo keeps skipping.
3. **The paren shorthand** `h-(--my-var)` — for a variable that is genuinely runtime, set from a
   `style` prop or a parent. Never for a token that could sit in a namespace instead.
4. **An arbitrary value** `max-h-[calc(100dvh-3rem)]`, `grid-cols-[200px_minmax(0,1fr)]`,
   `[mask-type:luminance]`. For a real one-off: a computed expression, a track list, a property with
   no utility. Spaces are underscores; commas are literal.
5. **An inline `style`** — only for a value the build cannot know: a colour from the database, a
   virtualiser's `transform`, a measured pixel offset. Prefer setting a CSS variable there and
   reading it with rung 3 over writing the whole declaration.

Two more standing rules on this ladder: `w-4 h-4` is `size-4`, and a
colour is never a hex literal in a class — `bg-[#dc2626]` is `bg-red-600`, and in a component it is
the semantic token above the scale step.

---

## 3. A class string must be complete and static

Tailwind scans source files as plain text. It never evaluates them. A class that does not appear as
one unbroken literal in the source is never generated, and the element is simply unstyled — no error,
no build failure.

```tsx
// ✗ neither class ever exists; the element renders with no width or height
<div className={`w-[${width}px] h-[${height}px] relative ${className}`}>

// ✓ a closed union mapped to whole strings
const ICON_SIZE = { 4: 'size-4', 5: 'size-5', 6: 'size-6' } as const;
<div className={classNames('relative', ICON_SIZE[size], className)}>
```

A total `Record<Enum, string>` of complete classes is the same shape `/react-best-practices` demands
for label maps, for the same reason. If the value is truly unbounded (a user-picked colour, a
measured width), it is rung 5: an inline `style`.

---

## 4. A class only overrides another if twMerge can see the conflict

`classNames()` is `twMerge(clsx(...))`, and `twMerge` resolves conflicts from its own table of
Tailwind's _default_ scales. A custom theme key whose suffix doesn't match a shape it recognises is
invisible to it: both classes survive, and the winner is decided by stylesheet order rather than by
the call site. That quietly breaks the design-system contract that a root `className` merges last and
wins.

Measured on this repo's tokens:

| Input                         | twMerge output              |                |
| ----------------------------- | --------------------------- | -------------- |
| `text-2xs text-sm`            | `text-sm`                   | ✓ merged       |
| `bg-white bg-surface-primary` | `bg-surface-primary`        | ✓ merged       |
| `text-sm text-xs-plus`        | `text-sm text-xs-plus`      | ✗ both survive |
| `rounded-lg rounded-widget`   | `rounded-lg rounded-widget` | ✗ both survive |
| `z-10 z-dialog`               | `z-10 z-dialog`             | ✗ both survive |

So **adding a theme key is two edits, not one**: the token in `@theme`, and — when the key's suffix
is not a plain scale step — its class group in `extendTailwindMerge` inside
`src/frontend/utils/classnames.ts`. Registering the three groups above makes all five rows merge
correctly. Check the new key the moment you add it:

```bash
node -e "const{twMerge}=require('tailwind-merge');console.log(twMerge('rounded-lg rounded-widget'))"
```

One output class means it is merge-visible. Two means a call site cannot override it.

---

## 5. Custom CSS: `@utility` for utilities, `@layer components` for components

The two layers are not interchangeable, and `globals.css` currently mixes them.

- **A class that sets one thing and should compose with variants is `@utility`.** It joins the
  utilities cascade layer, so `hover:`, `md:` and `focus-visible:` work on it and later utilities beat it.
  `@layer utilities { .border-hairline { … } }` in `globals.css` today is this class in the wrong
  place: it becomes `@utility border-hairline { … }`.
- **A class that paints a whole element is `@layer components`.** `.card`, `.field-input`,
  `.dialog-overlay` are correct here: multi-property, and deliberately beaten by any utility on the
  same element.
- **A utility-shaped name in the components layer is the defect.** `.h-topbar`, `.w-chat`,
  `.max-w-no-sidebar`, `.page-content` read as utilities, take no variants, and `twMerge` cannot
  reconcile them with the real `h-*` / `w-*` / `max-w-*` classes beside them. Each is either a
  `--spacing-*` / `--container-*` token (so the real utility generates itself) or an `@utility`.
- **The `scrollbar-*` utilities are off-limits in this repo.** `scrollbar-thin` / `scrollbar-none` /
  `scrollbar-track-*` emit `scrollbar-width` and `scrollbar-color`, and Chrome 121+ drops every
  `::-webkit-scrollbar-*` rule on any element that sets either one — which is the whole scrollbar
  vocabulary `globals.css` builds in `@layer base`. One `scrollbar-thin` on a scroll container hands
  that container back to the fading macOS overlay bar. The `@layer base` block is the only place
  scrollbars are styled.
- **`@apply` is a last resort, for styling markup you do not own** — a third-party widget, a Radix
  internal. Inside a component you control, the utilities go on the element. Never `@apply` a class
  that a component could take as a prop instead.

Everything in `@theme` and `@layer` is global surface area: adding a token is cheap, and removing one
means auditing the 700+ files that carry a `className`. Prefer reusing the token that exists.

---

## 6. Reach for a variant before writing CSS or a handler

Before a stylesheet rule, a `style` prop or an event handler that only changes appearance, check for
a variant — the catalog is [`V4-REFERENCE.md`](V4-REFERENCE.md) §1.

| Hand-written                          | Variant                                                         |
| ------------------------------------- | --------------------------------------------------------------- |
| a `.foo:active` rule in `globals.css` | `active:bg-surface-hover`                                       |
| `[data-state="open"]` selectors       | `data-[state=open]:opacity-100`, boolean: `data-disabled:`      |
| `aria-expanded` selectors             | `aria-expanded:rotate-180`                                      |
| JS state to style a child or sibling  | `group` + `group-hover:`, `peer` + `peer-checked:`, `in-focus:` |
| a "does it have a child" check        | `has-checked:`, `has-[>svg]:pl-8`                               |
| first/last/nth rules in CSS           | `first:` `last:` `odd:` `nth-3:` `not-first:`                   |
| styling every child from CSS          | `*:rounded-full`, `**:data-avatar:size-6`                       |

Variants stack **left to right**: `*:first:pt-0` reads "each direct child, when first".

---

## 7. Sweep before the PR

From the repo root. Each hit is either a fix or a one-line comment saying which rung of §2 it is on.

```bash
# dead tokens and tokens that have a utility — §1, §2
rg -n '\[var\(--' src/frontend src/design-system -g'*.tsx'

# off-scale boxes and hardcoded colour — §2
rg -n -g'*.tsx' -e '-\[[0-9.]+(px|rem)\]' -e '\[#[0-9a-fA-F]{3,8}\]' src/frontend src/design-system

# class strings the scanner can never see — §3
rg -n 'className=\{`[^`]*\$\{[^}]*\}[a-z-]' src/frontend src/design-system -g'*.tsx'

# spellings v4 replaced — V4-REFERENCE.md §3
rg -n 'bg-gradient-to-|flex-shrink-|flex-grow-|bg-opacity-|text-opacity-|transition-\[[^]]*transform' src/frontend src/design-system -g'*.tsx'
```

The last pattern is a live bug, not a style point: `rotate-*`, `scale-*` and `translate-*` are
individual CSS properties, so `transition-[opacity,transform]` transitions nothing. It is
`transition-[opacity,scale]`.

## Hard failures — a diff with any of these is not shippable

1. **A `[var(--token)]` class.** The token belongs in a namespace (§1) or the value already has a
   scale utility (§2). `bg-[var(--color-surface-primary)]` is `bg-surface-primary`.
2. **A class assembled from an interpolation** (`` `w-[${width}px]` ``). Complete strings in a closed
   map, or an inline `style` (§3).
3. **A hex literal or an off-grid pixel value in a class.** Semantic token, or the 4px scale step (§2).
4. **A new `@theme` key that is not in a namespace and not in `extendTailwindMerge`.** It generates
   no utility, or it generates one no call site can override (§1, §4).
5. **A utility-shaped class in `@layer components`** (`.h-topbar`, `.w-chat`). A token or an
   `@utility` (§5).
6. **A `scrollbar-*` utility.** It silently disables the app's scrollbar styling (§5).
7. **A spelling v4 replaced** — gradients are `bg-linear-to-r`, flex is `shrink-0` / `grow-0`,
   important is the suffix `bg-red-500!`, a variable in a class is `bg-(--var)`, CSS reads
   `var(--color-x)` rather than `theme()`, and a single-property class is `@utility`
   (V4-REFERENCE.md §3).
