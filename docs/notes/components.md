---
topic: components
triggers: [src/components/, components.css, FieldComponent, 'model prop', light-dark, data-theme]
updated: 2026-10-09
---

# The component library

`@bitstillery/mithril/components` and its stylesheet `@bitstillery/mithril/components.css`. The sandbox in
[`examples/components/`](../../examples/components/) shows every component with its model's live value.

## One interface: `model`

Every component that holds state the app cares about takes it as `model`, a `{value}` — in practice
`state.$key` or `signal(…)`. The view reads `model.value`, which subscribes it; input writes it, which
redraws everything else reading the same signal. That covers fields and also the tab that is active,
whether a dialog or a collapse is open, the table's sort, and the list of toasts — so an app opens a
dialog or switches a tab by writing a signal, never by reaching into a component. Presentational
components (`Button`, `Badge`, `Card`, `Alert`) take no model.

Rejected: `value` + `oninput` pairs (every call site writes the same handler, and the controlled
value and the handler can disagree); the `[object, 'key']` tuple the old state used (needs an
adapter, and `state.$key` replaced it library-wide).

- **Arrays and objects are replaced, not mutated** (`FieldTags`, `toast()`), so a model notifies
  whether it is a `signal` or a `state()` array. A `signal` is the better model for a value that is
  replaced whole: in `state()` an object becomes a nested state.
- **A field's touched flag is not a signal.** It only changes in the field's own handlers, after
  which Mithril redraws anyway. Validation shows once a field is changed or left, or at once when
  `error` is passed.
- **The components are written with `m()`, not TSX.** A `.tsx` file in a package is compiled with
  the consumer's JSX settings, which are not ours to assume. Each is a `MithrilComponent` class,
  because TypeScript only accepts a class or function as a TSX element type — a plain object
  component is a type error at every use.
- **`FieldSelect` is the native `<select>`**: on a phone that is the platform's picker, which nothing
  drawn in CSS matches. Values of any type go through the DOM as the option's index.
- **`Dialog` is the native `<dialog>` with `showModal()`**: focus trapping, the top layer and Escape
  are the browser's. The model is the source of truth; every route out of the dialog writes `false`.
  Below 560 px it is a bottom sheet.
- **Validation is a separate entry** (`@bitstillery/mithril/validation`, see `validation.md`). A field takes
  one as its `validation` prop; the `validate` callback it took first was dropped before release.

## Theme

Every colour token is a `light-dark()` pair, so a theme is a `color-scheme`, not a second variable
set: the OS decides, and `data-theme="light" | "dark"` pins it on the document or on any element.
`ThemeSwitch` and `applyTheme()` set it on the document.

**The tokens are declared on `:root, [data-theme]`, not only on `:root`.** Bun's bundler lowers
`light-dark()` for older browsers to two toggle variables, and a custom property's `var()`s resolve
where it is _declared_, so a `data-theme="dark"` panel in a light page inherited light colours.
Natively `light-dark()` resolves where it is used and the redeclaration is redundant; it costs
nothing, and the lowered output is what ships. Checked 2026-10-09 by rendering the sandbox's pinned
"A whole form" card in headless Chrome.

The defaults are a neutral palette (slate surfaces, orange accent). Re-brand by overriding
tokens on `:root`; the measured contrast pairs are in the comment at the top of `css/tokens.css`,
and a token change should re-measure them. `--m-text-faint` is under 4.5:1 on purpose and is only
for placeholders and decoration.

Class names are `m-` prefixed BEM (`m-field__label`); variants are data attributes
(`data-variant`, `data-size`, `data-tone`), which nest cleanly and can't collide with an app's
classes. On a coarse pointer the control height grows to 44 px.

Not covered: colour, focus and screen-reader behaviour in a real browser beyond Chrome headless;
`field-sizing: content` (the textarea's `autosize`) is Chromium-only and degrades to a fixed height.

## The Shell layout

`Shell` is the application frame: navigation left, the main column (header, scrolling content, footer)
and a context panel right, for whatever main has selected — a thread, a record, its form with Save and
Cancel in `contextFooter`. `NavGroup` and `NavItem` fill the nav. Each panel scrolls on its own.

- **It answers to its own width, not the window's** (`container: m-shell / inline-size`, then
  `@container`). A shell in a narrower box lays itself out for that box, which is what lets the
  sandbox show all three arrangements in one page; media queries would only ever see the window.
  The cost is that a container cannot style itself, hence the inner `.m-shell__grid`.
- **Three arrangements:** ≥ 1100 px nav | main | context as grid columns; 720–1099 the context
  slides over main behind a scrim; < 720 main alone, and nav and context are drawers (the context
  full width). The numbers live in both `shell.css` and `shell.ts` (`NARROW`): the script needs one
  to decide whether a nav click should close the drawer.
- **1100 because of the context, not the nav.** At 260 + 380 px of panels, a three-column shell
  narrower than that leaves main under ~460 px, which is a list too narrow to read.
- **Open state and widths are models**, as everywhere in the library: `navOpen` (meaningful only
  where the nav is a drawer), `contextOpen`, and `navWidth`/`contextWidth`, which make the edges
  draggable (pointer, or arrow keys on the focused edge). Persist a width by passing a Store signal.
- **A closed context stays in the tree, `inert`**, so it can slide out instead of vanishing, and
  can't be tabbed into. Its column animates through `grid-template-columns`, which current browsers
  interpolate when the track count doesn't change; older ones snap.
- Escape closes the top drawer; the scrim closes the drawers; a link or `[data-close-nav]` clicked in
  the nav drawer closes it (`NavItem` buttons carry the attribute).

Checked 2026-10-09 in headless Chrome at 1440, 900 and 390 px, and embedded in a 980 px card.
Not checked: Safari and Firefox, and a real touch device for the drag handles.
