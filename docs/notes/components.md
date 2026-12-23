---
topic: components
triggers:
    [src/components/, components.css, FieldComponent, 'model prop', light-dark, data-theme, tokens.css, popover, design guide]
updated: 2026-11-19
---

# The component library

`@bitstillery/mithril/components` and its stylesheet `@bitstillery/mithril/components.css`. The design
guide in [`docs/site/design/`](../site/design/) — served by the docs site at `/design` — shows every
component with its model's live value, the foundations, and the contrast of the current theme and
brand, measured in the browser.

## One interface: `model`

Every component that holds state the app cares about takes it as `model`, a `{value}` — in practice
`state.$key` or `signal(…)`. The view reads `model.value`, which subscribes it; input writes it, which
redraws everything else reading the same signal. That covers fields and also the tab that is active,
whether a dialog, a collapse or a popover is open, the table's sort, the current page and step, and
the list of toasts — so an app opens a dialog or switches a tab by writing a signal, never by reaching
into a component. Presentational components (`Button`, `Badge`, `Card`, `Alert`) take no model.

Rejected: `value` + `oninput` pairs (every call site writes the same handler, and the controlled
value and the handler can disagree); the `[object, 'key']` tuple the old state used (needs an
adapter, and `state.$key` replaced it library-wide).

- **Arrays and objects are replaced, not mutated** (`FieldTags`, `FieldMultiSelect`, `FieldUpload`,
  `toast()`), so a model notifies whether it is a `signal` or a `state()` array.
- **Open state that only the component cares about is not a model**: a tooltip's, a calendar's.
  `Menu` takes an optional model and keeps its own when none is given.
- **The components are written with `m()`, not TSX.** A `.tsx` file in a package is compiled with
  the consumer's JSX settings, which are not ours to assume. Each is a `MithrilComponent` class,
  because TypeScript only accepts a class or function as a TSX element type.
- **Attrs interfaces list their fields alphabetically.**
- **Every built-in string is an attr with an English default** (`labels`, `emptyText`, …), and
  anything locale-dependent goes through `Intl`: dates, currencies, byte sizes, week starts.
- **`FieldSelect` is the native `<select>`**: on a phone that is the platform's picker. For a long or
  remote list there is `FieldCombobox`, which follows the APG editable-combobox pattern.
- **A field that can show an error keeps a line for it**: one with a validation, an `error` attr, or
  one that finds errors itself (`FieldDate`, `FieldUpload`). The note is one element whatever it says,
  so an error replaces the help in place and nothing below the field moves. A help text longer than
  one line still moves things when a shorter error replaces it.
- **`FieldCurrency` only steps when given a `step`**: most amounts are typed, not counted, and a
  − / + pair on a price invites changing it by accident. With one it steps as `FieldNumber` does.
- **`FieldNumber` is a text box, not `type=number`**: the native one can't take a decimal comma in
  most browsers and shows a dot whatever the locale. It reads what the locale writes, and a lone `.`
  or `,` that can't be a group separator as a decimal (`number.ts`, shared with `FieldCurrency`);
  text that isn't a number stays in the box with an error rather than being thrown away.
- **`FieldTime` is the native time input**, the one native picker every evergreen browser has and
  that follows the reader's 12- or 24-hour clock. **`FieldMonth` and `FieldWeek` are not**: Firefox and
  Safari have no month or week input. They share the date field's panel with a grid of the year.
  Weeks are ISO 8601 — Monday first, week 1 holds the first Thursday — the planning week in Europe.
- **A range is one `{from, to}` model**, so a filter or a query reads one value; either end may be
  open. A start after the end is the field's error, never swapped: which end is wrong is the
  person's to say. A date range limits each calendar to the other end.
- **A form is one column of `FormSection` cards, never cards side by side**: cards of unequal length leave holes,
  and the eye has to choose where to go on. The two columns are inside the section, where the fields line up;
  they follow the section's own width, so the same form works on a page, in a dialog and in a side panel. Where the form
  has room for it, a section's title stands left of its fields, so a long form can be scanned by its titles.
- **`confirm()` returns a promise and mounts its own `Dialog`**, so no app keeps a mount point for
  it. A `danger` question starts on Cancel, so a reflexive Enter doesn't do the destructive thing.
- **`Link` marks `aria-current="page"`** on its route and the routes below it; an `active` attr
  overrides that for links that differ only in their query. A URL with a scheme is a plain anchor
  that opens in a new tab only when `target` says so.
- **`Dialog` is the native `<dialog>` with `showModal()`**: focus trapping, the top layer and Escape
  are the browser's. Below 560 px it is a bottom sheet.
- **Validation is a separate entry** (`@bitstillery/mithril/validation`, see `validation.md`).

## Tokens

Three tiers in `css/tokens.css`. **Seeds** are what a brand sets: a hue and a chroma for the brand,
the neutrals and each status tone. **Semantic tokens** are derived from them in OKLCH — surfaces,
ink, lines, interaction states, and per tone a solid fill, the colour on it, an ink, a soft fill
and a border — and are what components read. **Scales** (space, type, radius, shadow, motion,
control height) don't depend on the theme. A component may add its own tokens on top
(`--m-shell-nav`, `--m-button-*`, `--m-tone-*`).

- **A theme is a `color-scheme`, not a second set of variables.** Every colour is a `light-dark()`
  pair; the OS decides, and `data-theme="light" | "dark"` pins it on the document or on any element,
  so a dark band in a light page is the attribute on the band. One declaration per token means there
  is no dark block to keep in step with a `prefers-color-scheme` copy.
- **Semantic tokens are declared on `:root, [data-theme]`.** A `var()` in a custom property resolves
  where the property is declared, so seeds set on a `[data-theme]` element — a region with a brand of
  its own — only reach tokens declared there too. Bun leaves `light-dark()` with `var()` inside
  unlowered; checked 2026-11-17.
- **Everything is in the `mithril.*` cascade layers** (`tokens`, `base`, `components`, ordered in
  `components.css`). Any unlayered rule of the app wins without a specificity contest, whatever
  order the stylesheets load in.
- **Elevation is a surface and its shadow, set together**: sunken + inset, card + 1, raised + 2,
  overlay + 3 for menus and popovers, overlay + 4 for dialogs. In light the top of the ladder can't
  get lighter than white, so above the card the shadow carries the step; in dark each step is
  lighter as well.
- **Contrast is measured, not assumed** (WCAG 2): ink and muted ink ≥ 4.5 on every surface, each
  tone's ink ≥ 4.5 on the card and on its soft fill, each on-colour ≥ 4.5 on its solid, and
  `--m-border-strong` ≥ 3 on every surface, because it outlines controls (WCAG 1.4.11). The numbers
  with the default seeds are in the comment atop `tokens.css`; the guide's Colour page measures the
  live ones. `--m-ink-subtle` is under 4.5 on purpose: placeholders and decoration only.
- **Chroma seeds are kept inside sRGB at the lightness they're used**; above it, browsers clip and
  the lightness — and so the contrast — shifts. The derived tokens scale chroma down for the soft
  fills and inks for the same reason.
- **Warning's solid is light in both themes** with dark ink on it: a dark yellow reads as brown.
- **The neutral soft fill is a tint of the ink**, not the sunken surface, which in dark reads as a
  hole in the card.
- **Sizes are rem**, so the reader's own font size scales everything. On a coarse pointer the small
  and medium control heights grow to a 44 px touch target.

## Classes

Root class `m-<component>`, parts `m-<component>-<part>`, kebab-case and never BEM: the prefix
already scopes them, and a part name built with `&-suffix` is something native nesting can't do.
Variants and states are data attributes (`data-variant`, `data-tone`, `data-size`) or ARIA
attributes (`aria-pressed`, `aria-current`), which nest cleanly and can't collide with an app's
classes. The prefix differs from an app's own (`c-`, say) on purpose: an app migrating to the
library has its old `c-button` and the library's button side by side, and a shared class would
style both.

`Button` combines a `variant` (emphasis: `solid`, `soft`, `outline`, `ghost`, `link`) with a `tone`
(colour) freely; each variant only sets `--m-button-*`, and one rule draws them. `pressed` makes a
toggle, and outranks every variant. With an `href` it is an anchor that routes inside the app
for a route path, as `Link` does, so a button-styled link never reloads the page.

Focus is an `outline`, never a `box-shadow`: forced-colours mode drops shadows.

## Floating panels

Popover, tooltip, menu, the combobox's list and the calendar are native `[popover]` elements: the
top layer means no ancestor's `overflow` or `z-index` can clip them, and `popover="auto"` gives
Escape and light dismiss. Positioning is `place()`/`Floating` in `popover.ts`, with `position:
fixed` and a flip to the other side when there is no room — CSS anchor positioning isn't in every
evergreen browser yet.

- **The model follows light dismiss through `beforetoggle`**, which runs synchronously, so an
  Escape that closes the panel writes `false` and returns focus to the trigger.
- **A click on the trigger while the panel is open must not reopen it.** Light dismiss closes the
  panel on the press, before the click arrives; the trigger records on `pointerdown` that it was
  pressed while open, and the click then leaves it closed. A time window instead failed for a quick
  click outside followed by one on the trigger.
- **The `Toaster` is a manual `[popover]` too**, or toasts land behind an open dialog — exactly when a
  result needs showing. The top layer stacks in entry order, so a new toast re-enters it to come out
  above a dialog opened since.
- **`hover` on a `Popover` is for mouse only**, with a short grace period to cross the gap to the
  panel; touch and keyboard keep toggling with the trigger, since hover doesn't exist for them.
- **`ContextMenu` is `popover="manual"`** and closes itself on a press elsewhere: on Linux and macOS
  `contextmenu` fires on the press, and light dismiss would close an `auto` panel at the release.
- A `Menu` item with a route `href` routes; one with a scheme leaves the app.
- The combobox's list is `popover="manual"`: it closes when the input loses focus, and mousedown on
  the list is cancelled so focus stays in the input.

## Server rendering

Every component renders with `renderToString` (`tests/components/ssr.test.ts` runs them with no DOM
globals): no `window` or `document` in a view or a constructor, DOM work only in event handlers and
`oncreate` onwards. `uid()` counts per request on the server, as the browser does on its first
render, so a hydrated page gets the ids its HTML has. `FieldDate` without a `locale` formats with the
server's locale; pass one when server-rendering. `ThemeSwitch` takes a `persist` callback, so an app
can keep the choice in a cookie and render the right theme on the server.

## The Shell layout

`Shell` is the application frame: navigation left, the main column (header, scrolling content, footer)
and a context panel right, for whatever main has selected. `NavGroup` and `NavItem` fill the nav.

- **It answers to its own width, not the window's** (`container: m-shell / inline-size`, then
  `@container`), so a shell in a narrower box lays itself out for that box. The cost is that a
  container cannot style itself, hence the inner `.m-shell-grid`.
- **Three arrangements:** ≥ 1100 px nav | main | context; 720–1099 the context slides over main
  behind a scrim; < 720 main alone, nav and context as drawers. The numbers live in both `shell.css`
  and `shell.ts` (`NARROW`).
- **The nav can collapse to a rail of icons** (`navCollapsed`, `ShellCollapseButton`) on wide and
  medium layouts; the labels stay for assistive technology, and a `NavItem`'s `title` gives them to
  a pointer. The narrow layout's drawer ignores it and shows the whole nav, since a drawer is
  opened to be read. The rail is a width (`--m-shell-rail`), not a second nav, so the app's items
  render once.
- **Open state and widths are models**: `navOpen`, `contextOpen`, `navWidth`/`contextWidth` (draggable
  edges). A closed context stays in the tree, `inert`, so it can slide out.
- **`SidePanel` is that context panel on its own**, for a page that places one inside its content. The
  host lays it out and slides it; `width` only gives it the drag handle.

## Data grid

`DataGrid` is for a collection the user works through; `Table` stays for a short static list.

- **The grid draws and reports; it never sorts, filters or fetches.** The server knows rows the grid
  hasn't loaded, so sort, filters, selection, expanded rows, hidden columns and the page are models
  the app reads and refetches on.
- **Native table semantics, not the ARIA grid pattern.** A grid role makes every cell a stop for
  arrow keys and puts screen readers in application mode; rows of links, buttons and checkboxes
  are better served by a table whose controls are tabbable. Rows the app can press get a tab stop,
  Enter, and Up/Down/Home/End between rows.
- **A selection is `{all, keys}`**: with `all`, the keys are the exceptions, so "select all 1,240"
  holds no 1,240 keys and survives loading more.
- **Load more is a sentinel under an `IntersectionObserver`, plus a button** for keyboards and when
  the observer can't fire. The sentinel only exists while nothing loads, so each load observes a
  fresh element.
- **A virtual grid windows rows over a known `total`**: spacer rows keep the scroll height at total ×
  row height from the start, so the scrollbar tells where you are. Rows have one height, measured on
  the first real row, which is why detail rows don't mix with it. The visible band is the viewport
  clipped by every scrolling ancestor and scroll events are caught on the document, so the grid
  needn't know whether it or the page scrolls.
- **The header sticks with `position: sticky`**, not a cloned table: one table keeps the columns
  aligned and the header announced with its cells.
- **Filters are data** (`FilterDefinition`): the `FilterBar` draws a library field per filter and
  writes one object, from which a filter that narrows nothing is removed, so the object is exactly
  the query. Each active filter is a chip that removes it.

## Layout primitives

`Stack`, `Inline` and `Grid` own the gap between their children, a step of the space scale: a
component never carries an outer margin, so it composes into any layout. `Grid` fits as many
columns of at least `min` as it can, without a breakpoint.

## Checking it

`bun scripts/shot.ts /design/<page> [--theme dark] [--click <selector>] [--type <text>] [--key <key>]`
screenshots a page of the running docs site in headless Chromium over the DevTools protocol, and
prints console errors. A headless page has no focus unless focus emulation is on, which the script
turns on; without it no focus event fires and a tooltip never shows.

Checked 2026-11-17 in headless Chromium, light and dark: every guide page, the calendar's keyboard
movement, the combobox filter, the menu's arrow keys, the dialog, popover toggle and re-open after
light dismiss, tooltip on focus. Not checked: Safari and Firefox, a screen reader, a real touch
device for the shell's drag handles.
