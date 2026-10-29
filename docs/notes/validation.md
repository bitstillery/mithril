---
topic: validation
triggers: [src/validation/, validation(, validations(, $validate, 'validation prop']
updated: 2026-10-09
---

# Model validation

`@bitstillery/mithril/validation`. `validation(model, rules)` holds one model's rules and chains more
(`.required().email()`); `validations({...})` gathers a form's into `$v`, whose `$valid`, `$validate()`,
`$reset()` and `$errors` act on all of them. The component library's fields take an entry as their
`validation` prop. No DOM, so a server can run the same rules on what it receives.

- **Nothing is cached.** `error` runs the rules on every read and reads `model.value` as it does, so a
  view reading `$v.$valid` subscribes to every model and the submit button redraws as the form is
  filled in. A `computed` per field was the alternative; it buys nothing at form size, and a rule like
  `matches(other)` reads a second signal that a cached value would have to be told about.
- **Touched lives on the validation, as a signal,** not on the field component. That is what lets
  `$validate()` at submit show every field's error at once: each field reads `shown`, which reads the
  signal, so marking them all redraws them all.
- **When an error appears:** a text field waits for blur (or a `lazy` change), or "enter a valid email
  address" would appear at the first keystroke; a choice — select, radio, checkbox, slider, tags —
  shows it as soon as it changes. Once shown, it follows every keystroke until fixed.
- **Every rule but `required` passes an empty value**, so "optional, but a URL if given" is `[url]`.
  `required` treats `false` as missing (a required checkbox means "must be ticked") and `0` as given.
  `minItems` is the exception that counts an empty list, because the list is what it counts.
- **Lengths count graphemes** (`Intl.Segmenter`), not UTF-16 units or code points: a person counts 👩‍🚀
  as one character, and code points make it three.
- **`required` marks the field** (the asterisk, `aria-required`). Fields use `aria-required`, not the
  native `required`, which would have the browser block a `<form>`'s submit with its own bubble.
- **Chained methods are typed by value:** `.email()` exists on a string model and `.min()` on a number
  one, through a `this` parameter, so `validation($s.$age).email()` is a compile error.
- **The group's own members are `$`-prefixed**, as `state()`'s are, so a field may be called `valid`.
- **Messages** are English defaults in `messages`, replaceable per entry (a translation replaces them
  all); a message passed to one rule overrides it.

Not covered: asynchronous rules (a username that must be free). They need a pending state and
cancellation, and belong on submit and on the server rather than in a synchronous `error` getter.
