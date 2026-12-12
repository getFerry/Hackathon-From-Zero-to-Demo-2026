# Tailwind v4 reference

Lookup tables for [`SKILL.md`](SKILL.md). §1 before writing a variant you have not used in this repo,
§2 before editing `globals.css`, §3 when a class compiles but does nothing.

**Pinned at `tailwindcss@4.3`**, the current release. When unsure a utility exists, check
<https://tailwindcss.com/docs> rather than guessing — a class that does not exist produces no error,
just an unstyled element.

---

## 1. Variants

Stack freely (`md:hover:bg-x`), **left to right**: `*:first:pt-0` reads "each direct child, when
first". `_` stands for a space inside a bracketed selector.

**State** — `hover` `focus` `focus-visible` `focus-within` `active` `visited` `target` `disabled`
`enabled` `checked` `indeterminate` `required` `optional` `valid` `invalid` `user-valid`
`user-invalid` `in-range` `out-of-range` `placeholder-shown` `autofill` `read-only` `default` `open`
`inert` `details-content`

`user-valid:` / `user-invalid:` fire only after the user has interacted, which is almost always what a
form wants over `valid:` / `invalid:`.

**Position** — `first` `last` `only` `odd` `even` `first-of-type` `last-of-type` `nth-3` `nth-[3n+1]`
`nth-last-2` `empty`

**Pseudo-elements** — `before` `after` (both auto-set `content: ''`) `placeholder` `file` `marker`
`selection` `first-line` `first-letter` `backdrop`

**Relationships** — `group` + `group-hover:` / `group-focus:` / `group-has-[a]:` (name them
`group/item` → `group-hover/item:` when nested) · `peer` + `peer-checked:` / `peer-invalid:` (previous
siblings only) · `has-checked:` / `has-[>svg]:` · `in-focus:` (any ancestor's state, no `group` class
needed) · `*:` direct children · `**:` all descendants · `not-focus:` inverse

**Attributes** — `data-[state=open]:` · `data-disabled:` (bare form for a boolean attribute) ·
`aria-expanded:` · `aria-[sort=ascending]:` · `rtl:` `ltr:`

**Media & environment** — `sm:`…`2xl:` `max-lg:` `min-[50rem]:` · `@container` on the parent with
`@sm:` / `@max-md:` on children · `dark:` (never written here: the app is light-only) · `motion-safe:` `motion-reduce:` · `pointer-coarse:`
`pointer-fine:` · `contrast-more:` `forced-colors:` · `print:` `portrait:` `landscape:` ·
`supports-[display:grid]:` `not-supports-*:` · `starting:` (entry transitions, with
`transition-discrete` for `display` and popovers)

`hover:` compiles inside `@media (hover: hover)`, so it never fires on touch. Required behaviour never
hangs off it; `pointer-coarse:` is how a touch target grows.

**One-off selector** — `[&.is-dragging]:cursor-grabbing`, `[&_p]:mt-4`, `[@supports(display:grid)]:grid`.
A selector used more than twice earns a `@custom-variant` in `globals.css` instead.

### Utilities worth knowing before hand-rolling one

`size-4` (one class for square boxes) · `field-sizing-content` (a textarea that grows with its
content, no resize listener) · `wrap-anywhere` (long words inside flex without the `min-w-0` hack) ·
`items-center-safe` / `justify-center-safe` (centring that falls back to `start` on overflow) ·
`mask-b-from-80%` (fade-out edge) · `text-shadow-*` · `scheme-dark` (native controls and scrollbars) ·
`h-lh` (one line box) · `bg-linear-to-r`, `bg-radial-*`, `bg-conic-*` (gradients) · `overflow-x-clip` ·
`tab-4` · `zoom-*`.

**Except `scrollbar-*`.** `scrollbar-thin` / `scrollbar-none` / `scrollbar-track-*` set
`scrollbar-width` and `scrollbar-color`, and Chrome 121+ responds by dropping every
`::-webkit-scrollbar-*` rule on that element — the exact rules `globals.css` uses to keep a
non-fading bar. Scrollbars are styled once, in `@layer base`, and nowhere else (SKILL.md §5).

---

## 2. Directives and functions

| Directive                                                 | Use                                                                                                             |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `@import 'tailwindcss'`                                   | the one import; takes `source(…)`, `prefix(…)`, `important`                                                     |
| `@theme { }`                                              | design tokens **that should generate utilities** (namespaces: SKILL.md §1)                                      |
| `@theme inline { }`                                       | a token whose value is `var(--another)` — resolves at the declaration site                                      |
| `@theme static { }`                                       | emit every variable even if unused (for JS reads)                                                               |
| `:root { }`                                               | a plain variable that should generate no utility                                                                |
| `@utility name { }`                                       | a custom utility; works with variants, sorts by property count                                                  |
| `@utility name-* { }`                                     | functional utility; `--value(--ns-*)`, `--value(integer)`, `--value([length])`, `--modifier(…)`, `--default(…)` |
| `@custom-variant x (…)`                                   | a named variant; `@slot` marks the insertion point                                                              |
| `@variant dark { }`                                       | apply a variant inside custom CSS instead of retyping the media query                                           |
| `@layer base { }`                                         | element defaults                                                                                                |
| `@layer components { }`                                   | multi-property component classes, beaten by any utility                                                         |
| `@source "…"` / `@source not "…"` / `@source inline("…")` | extra scan paths, exclusions, safelisting                                                                       |
| `@apply`                                                  | last resort, for markup you do not own                                                                          |
| `@reference "…"`                                          | what a scoped `<style>` block needs before `@apply` — this repo has none, and adding one is the wrong turn      |

**Functions**, CSS only: `--spacing(4)` → `calc(var(--spacing) * 4)`, and
`--alpha(var(--color-x) / 50%)` → `color-mix(…)`. These are the arithmetic; `var(--color-x)` is the
plain read. A JS reader uses `getComputedStyle(document.documentElement).getPropertyValue('--shadow-xl')`.

Keyframes for an `--animate-*` token live **inside** the `@theme` block.

### Class detection

Tailwind reads source files as plain text and generates only classes it finds as complete tokens. It
skips `node_modules`, anything in `.gitignore`, binaries and CSS files. To force a class that never
appears literally — one arriving from an API, say — `@source inline("…")` safelists it, with brace
expansion for ranges (`{hover:,}bg-red-{50,{100..900..100},950}`). Fixing the call site is the better
answer (SKILL.md §3).

---

## 3. Spellings and defaults that compile but surprise

- **Transforms are individual CSS properties.** A custom transition list names them individually:
  `transition-[opacity,scale]`, never `transition-[opacity,transform]`, which transitions nothing.
  Reset with `scale-none` / `rotate-none` / `translate-none`.
- **`border-*`, `divide-*`, `ring` and `outline` default to `currentColor`.** State the colour
  whenever it matters — `border border-border-default`, not bare `border`.
- **Bare `ring` is 1px.** A 3px focus ring is `ring-3`.
- **`outline-hidden` is the accessible "remove the outline"**; it keeps the outline under
  forced-colors. `outline-none` genuinely removes it and is rarely what a focus style wants.
- **The one-step-down scale**: `shadow-xs` `shadow-sm` `shadow-md`…, and the same shape for
  `rounded-xs` / `rounded-sm` and `blur-xs` / `blur-sm`. A bare `shadow`, `rounded` or `blur` is the
  larger default step, so name the step you mean.
- **Opacity is a modifier, not a utility**: `bg-black/50`, `text-white/70`, `bg-cyan-400/(--alpha)`.
- **Important is a suffix**: `bg-red-500!`.
- **A CSS variable in a class takes parentheses**: `bg-(--row-bg)`. Square brackets need the function
  spelled out (`bg-[var(--row-bg)]`), which SKILL.md §1 wants replaced by a token utility anyway.
- **Arbitrary values use underscores for spaces and treat commas literally**:
  `grid-cols-[max-content_auto]`.
- **`transition` and `transition-colors` include `outline-color`.** Set the outline colour
  unconditionally rather than only in the `hover:` state, or it animates in from the initial value.
- **`space-x/y-*` selects `:not(:last-child)`** and interacts badly with wrapping and inline
  elements. Flex or grid with `gap-*` is the shape to reach for.
- **Preflight**: `<button>` is `cursor: default`; a placeholder is the current text colour at 50%; a
  `display` utility no longer overrides the `hidden` attribute.
- **`shrink-*` / `grow-*`** are the flex spellings.
