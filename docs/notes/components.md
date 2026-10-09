---
topic: components
triggers: [src/components/, components.css, FieldComponent, 'model prop', light-dark, data-theme]
updated: 2026-10-09
---

# The component library

`@garage44/mithril/components` and its stylesheet `@garage44/mithril/components.css`. The sandbox in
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
- **Validation is a separate entry** (`@garage44/mithril/validation`, see `validation.md`). A field takes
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

The defaults are the Garage44 palette (slate surfaces, orange accent). Re-brand by overriding
tokens on `:root`; the measured contrast pairs are in the comment at the top of `css/tokens.css`,
and a token change should re-measure them. `--m-text-faint` is under 4.5:1 on purpose and is only
for placeholders and decoration.

Class names are `m-` prefixed BEM (`m-field__label`); variants are data attributes
(`data-variant`, `data-size`, `data-tone`), which nest cleanly and can't collide with an app's
classes. On a coarse pointer the control height grows to 44 px.

Not covered: colour, focus and screen-reader behaviour in a real browser beyond Chrome headless;
`field-sizing: content` (the textarea's `autosize`) is Chromium-only and degrades to a fixed height.
