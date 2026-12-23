import m, {MithrilComponent, signal} from '../index'
import {FieldComponent, normalizeOptions} from './core'
import {Button} from './elements'
import {Icon} from './icon'
import {formatNumber, numberSeparators, parseNumber} from './number'

import type {Children, ComponentVnode as Vnode} from '../render/vnode'
import type {FieldAttrs, Option} from './core'

/*
 * The form fields. Each binds `model` both ways: its view reads `model.value` (which subscribes it, so
 * a write from anywhere redraws it) and its input handler writes it. Label, help and error come from
 * `Field`, so every one of them lays out, validates and announces errors the same way.
 */

// ── Text ─────────────────────────────────────────────────────────────────────

export interface FieldTextAttrs extends FieldAttrs<string> {
    autocomplete?: string | undefined
    /** Write on `change` (blur or Enter) instead of on every keystroke. */
    lazy?: boolean | undefined
    placeholder?: string | undefined
    /** On a `password`: a button that shows what was typed and hides it again, under these labels. */
    reveal?: {hide: string; show: string} | undefined
    /** Rendered inside the box, before and after the input: an icon, a unit, a button. */
    prefix?: Children
    suffix?: Children
    type?: 'text' | 'email' | 'password' | 'search' | 'url' | 'tel' | undefined
}

export class FieldText extends FieldComponent<string, FieldTextAttrs> {
    private revealed = signal(false)

    view({attrs}: Vnode<FieldTextAttrs>): Children {
        const error = this.error(attrs)
        // Typing doesn't touch: the error waits for blur, unless `lazy` already did.
        const write = (event: Event) => this.commit(attrs, (event.currentTarget as HTMLInputElement).value, !!attrs.lazy)
        const reveal = attrs.type === 'password' ? attrs.reveal : undefined
        const revealed = reveal != null && this.revealed.value
        const input = m('input.m-input-native', {
            ...this.controlAttrs(attrs, error),
            type: revealed ? 'text' : (attrs.type ?? 'text'),
            value: attrs.model.value,
            placeholder: attrs.placeholder,
            autocomplete: attrs.autocomplete,
            [attrs.lazy ? 'onchange' : 'oninput']: write,
        })
        const control =
            attrs.prefix == null && attrs.suffix == null && !reveal
                ? m('div.m-input', input)
                : m('div.m-input', [
                      attrs.prefix == null ? null : m('span.m-input-affix', attrs.prefix),
                      input,
                      attrs.suffix == null ? null : m('span.m-input-affix', attrs.suffix),
                      reveal &&
                          m(
                              'span.m-input-affix',
                              m(Button, {
                                  'aria-label': revealed ? reveal.hide : reveal.show,
                                  disabled: attrs.disabled,
                                  icon: revealed ? 'eye-off' : 'eye',
                                  iconOnly: true,
                                  size: 'sm',
                                  variant: 'ghost',
                                  onclick: () => (this.revealed.value = !revealed),
                              }),
                          ),
                  ])
        return this.field(attrs, error, control)
    }
}

// ── Textarea ─────────────────────────────────────────────────────────────────

export interface FieldTextareaAttrs extends FieldAttrs<string> {
    /** Grow with the content instead of scrolling. */
    autosize?: boolean | undefined
    maxlength?: number | undefined
    placeholder?: string | undefined
    rows?: number | undefined
}

export class FieldTextarea extends FieldComponent<string, FieldTextareaAttrs> {
    view({attrs}: Vnode<FieldTextareaAttrs>): Children {
        const error = this.error(attrs)
        const control = m('div.m-input', {'data-multiline': ''}, [
            m('textarea.m-input-native', {
                ...this.controlAttrs(attrs, error),
                value: attrs.model.value,
                rows: attrs.rows ?? 3,
                placeholder: attrs.placeholder,
                maxlength: attrs.maxlength,
                'data-autosize': attrs.autosize ? '' : undefined,
                oninput: (event: Event) => this.commit(attrs, (event.currentTarget as HTMLTextAreaElement).value, false),
            }),
            attrs.maxlength == null
                ? null
                : m('span.m-input-count', `${(attrs.model.value as string | null)?.length ?? 0} / ${attrs.maxlength}`),
        ])
        return this.field(attrs, error, control)
    }
}

// ── Number ───────────────────────────────────────────────────────────────────

export interface FieldNumberLabels {
    decrease?: string | undefined
    increase?: string | undefined
    /** The error for text that isn't a number. */
    invalid?: string | undefined
}

export interface FieldNumberAttrs extends FieldAttrs<number | null> {
    /** Exactly this many decimals: shown padded, and typed values are rounded to them. */
    fractionDigits?: number | undefined
    labels?: FieldNumberLabels | undefined
    /** The browser's by default. Decides the separators that are shown and read. */
    locale?: string | undefined
    max?: number | undefined
    /** At most this many decimals: typed values are rounded to them. */
    maximumFractionDigits?: number | undefined
    min?: number | undefined
    placeholder?: string | undefined
    /** Hide the − / + buttons. */
    plain?: boolean | undefined
    step?: number | undefined
    /** A unit shown after the number. */
    unit?: Children
}

function decimalsOf(n: number): number {
    return Math.min(20, (String(n).split('.')[1] ?? '').length)
}

type Redrawable = Event & {redraw?: boolean}

/**
 * A number, or `null` while the box is empty or holds text that isn't one. It is typed and shown in
 * the locale's notation — grouped while the box is idle, plain while it has focus, so editing never
 * trips over a separator. Steps and typed values are clamped to `min`/`max`.
 */
export class FieldNumber extends FieldComponent<number | null, FieldNumberAttrs> {
    protected override reserveNote = true
    /** What is in the box while it is being edited, or kept because it isn't a number; `null` shows the model. */
    private draft: string | null = null
    private invalid = false
    /** The draft isn't a number and the box was left or committed: show the error. */
    private showInvalid = false
    /** The model value last written or seen, so a write from elsewhere drops a stale draft. */
    private seen: number | null = null

    override oninit(vnode: Vnode<FieldNumberAttrs>): void {
        super.oninit(vnode)
        this.seen = vnode.attrs.model.value
    }

    private write(attrs: FieldNumberAttrs, value: number | null, touch = true): void {
        this.seen = value
        this.commit(attrs, value, touch)
    }

    view({attrs}: Vnode<FieldNumberAttrs>): Children {
        if (attrs.model.value !== this.seen) {
            this.seen = attrs.model.value
            this.draft = null
            this.invalid = false
            this.showInvalid = false
        }
        const labels = attrs.labels ?? {}
        const error = this.error(attrs) || (this.showInvalid ? (labels.invalid ?? 'Enter a number') : null)
        const value = attrs.model.value
        const step = attrs.step ?? 1
        const digits = attrs.fractionDigits ?? attrs.maximumFractionDigits
        const plain = (n: number | null) => (n == null ? '' : formatNumber(n, attrs.locale, attrs, false))
        const clamp = (n: number) => Math.min(attrs.max ?? Infinity, Math.max(attrs.min ?? -Infinity, n))
        const stepBy = (sign: number) => {
            // The model, not the rendered value: a held arrow key can step twice before a redraw.
            const from = attrs.model.value ?? attrs.min ?? 0
            // Rounded to the decimals in play, or 0.1 + 0.2 shows up in the box.
            const next = Number(clamp(from + sign * step).toFixed(Math.max(decimalsOf(step), decimalsOf(from))))
            this.invalid = false
            this.showInvalid = false
            this.write(attrs, next)
            if (this.draft != null) this.draft = plain(next)
        }
        const stepper = (sign: number, label: string, glyph: string, at: boolean) =>
            m(
                'button.m-input-step',
                {
                    'aria-label': label,
                    disabled: attrs.disabled || at,
                    tabindex: -1,
                    type: 'button',
                    onclick: () => stepBy(sign),
                },
                glyph,
            )
        const control = m('div.m-input', {'data-number': ''}, [
            attrs.plain
                ? null
                : stepper(-1, labels.decrease ?? 'Decrease', '−', value != null && attrs.min != null && value <= attrs.min),
            m('input.m-input-native', {
                ...this.controlAttrs(attrs, error),
                'aria-valuemax': attrs.max,
                'aria-valuemin': attrs.min,
                'aria-valuenow': value ?? undefined,
                autocomplete: 'off',
                inputmode: digits === 0 ? 'numeric' : 'decimal',
                placeholder: attrs.placeholder,
                // A text box that steps with the arrow keys is what the spinbutton role describes.
                role: 'spinbutton',
                type: 'text',
                value: this.draft ?? (value == null ? '' : formatNumber(value, attrs.locale, attrs)),
                onfocus: () => {
                    if (!this.invalid) this.draft = plain(value)
                },
                oninput: (event: Event) => {
                    this.draft = (event.currentTarget as HTMLInputElement).value
                    const parsed = parseNumber(this.draft, numberSeparators(attrs.locale), digits)
                    this.invalid = parsed != null && Number.isNaN(parsed)
                    if (!this.invalid) this.showInvalid = false
                    this.write(attrs, parsed == null || this.invalid ? null : parsed, false)
                },
                onchange: () => {
                    this.showInvalid = this.invalid
                    const current = attrs.model.value
                    const next = current == null ? null : clamp(current)
                    if (next !== current) this.write(attrs, next)
                    else attrs.validation?.touch()
                    // Enter fires `change` with the focus still in the box: show what was kept.
                    if (this.draft != null && !this.invalid) this.draft = plain(next)
                },
                onblur: () => {
                    this.showInvalid = this.invalid
                    if (!this.invalid) this.draft = null
                    attrs.validation?.touch()
                },
                onkeydown: (event: KeyboardEvent & Redrawable) => {
                    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') {
                        event.redraw = false
                        return
                    }
                    event.preventDefault()
                    stepBy(event.key === 'ArrowUp' ? 1 : -1)
                },
            }),
            attrs.unit == null ? null : m('span.m-input-affix', attrs.unit),
            attrs.plain
                ? null
                : stepper(1, labels.increase ?? 'Increase', '+', value != null && attrs.max != null && value >= attrs.max),
        ])
        return this.field(attrs, error, control)
    }
}

// ── Checkbox and switch ──────────────────────────────────────────────────────

export interface FieldCheckboxAttrs extends FieldAttrs<boolean> {
    /** Drawn as a dash: "some of these", as a select-all box over a partial selection is. */
    indeterminate?: boolean | undefined
}

export class FieldCheckbox extends FieldComponent<boolean, FieldCheckboxAttrs> {
    view({attrs}: Vnode<FieldCheckboxAttrs>): Children {
        const error = this.error(attrs)
        const control = m('input.m-checkbox', {
            ...this.controlAttrs(attrs, error),
            type: 'checkbox',
            checked: attrs.model.value,
            indeterminate: !!attrs.indeterminate,
            onchange: (event: Event) => this.commit(attrs, (event.currentTarget as HTMLInputElement).checked),
        })
        return this.field(attrs, error, control, 'inline')
    }
}

/** A checkbox drawn as a switch: for a setting that applies at once, where a checkbox reads as "select". */
export class FieldSwitch extends FieldComponent<boolean, FieldAttrs<boolean>> {
    view({attrs}: Vnode<FieldAttrs<boolean>>): Children {
        const error = this.error(attrs)
        const control = m('input.m-switch', {
            ...this.controlAttrs(attrs, error),
            type: 'checkbox',
            role: 'switch',
            checked: attrs.model.value,
            onchange: (event: Event) => this.commit(attrs, (event.currentTarget as HTMLInputElement).checked),
        })
        return this.field(attrs, error, control, 'inline')
    }
}

// ── Choices ──────────────────────────────────────────────────────────────────

export interface FieldChoiceAttrs<T> extends FieldAttrs<T> {
    options: ReadonlyArray<Option<T>>
}

export interface FieldSelectAttrs<T> extends FieldChoiceAttrs<T> {
    /** An empty first entry; choosing it writes `null`. */
    placeholder?: string | undefined
}

/**
 * A native `<select>`: on a phone that is the platform's own picker, which nothing drawn in CSS
 * matches. Values may be any type; the option's index is what goes through the DOM.
 */
export class FieldSelect<T> extends FieldComponent<T | null, FieldSelectAttrs<T | null>> {
    view({attrs}: Vnode<FieldSelectAttrs<T | null>>): Children {
        const error = this.error(attrs)
        const options = normalizeOptions(attrs.options)
        const selected = options.findIndex((option) => option.value === attrs.model.value)
        const control = m('div.m-select', [
            m(
                'select.m-select-native',
                {
                    ...this.controlAttrs(attrs, error),
                    selectedIndex: attrs.placeholder != null ? selected + 1 : selected,
                    onchange: (event: Event) => {
                        const index = (event.currentTarget as HTMLSelectElement).selectedIndex
                        const option = options[attrs.placeholder != null ? index - 1 : index]
                        this.commit(attrs, option ? option.value : null)
                    },
                },
                attrs.placeholder != null ? m('option', {value: ''}, attrs.placeholder) : null,
                options.map((option, i) => m('option', {value: String(i), disabled: option.disabled}, option.label)),
            ),
        ])
        return this.field(attrs, error, control)
    }
}

export interface FieldRadioAttrs<T> extends FieldChoiceAttrs<T> {
    /** Lay the options out in a row rather than a column. */
    inline?: boolean | undefined
}

/** The radiogroup's own attrs: its name from the label, and the links to its help and error. */
function radioGroupAttrs(
    id: string,
    attrs: Pick<FieldAttrs<unknown>, 'help' | 'label'>,
    error: string | null,
    required: boolean,
) {
    return {
        'aria-describedby': error || attrs.help ? `${id}-note` : undefined,
        'aria-invalid': error ? 'true' : undefined,
        'aria-labelledby': attrs.label == null ? undefined : `${id}-label`,
        'aria-required': required ? 'true' : undefined,
        role: 'radiogroup',
    }
}

export class FieldRadio<T> extends FieldComponent<T, FieldRadioAttrs<T>> {
    view({attrs}: Vnode<FieldRadioAttrs<T>>): Children {
        const error = this.error(attrs)
        const options = normalizeOptions(attrs.options)
        const control = m(
            'div.m-choices',
            {
                ...radioGroupAttrs(this.id, attrs, error, this.required(attrs)),
                'data-inline': attrs.inline ? '' : undefined,
            },
            options.map((option, i) =>
                m('label.m-choice', [
                    m('input.m-radio', {
                        type: 'radio',
                        name: this.id,
                        id: `${this.id}-${i}`,
                        checked: option.value === attrs.model.value,
                        disabled: attrs.disabled || option.disabled,
                        onchange: () => this.commit(attrs, option.value),
                    }),
                    m('span', option.label),
                ]),
            ),
        )
        return this.field(attrs, error, control, undefined, true)
    }
}

export interface RadioCardOption<T> {
    /** A line under the label, which the radio is described by. */
    description?: Children
    disabled?: boolean | undefined
    /** An icon name from the registry, or any content, beside the label. */
    icon?: Children
    label: Children
    value: T
}

export interface FieldRadioCardsAttrs<T> extends FieldAttrs<T> {
    /** The narrowest a card gets before the grid drops a column. Defaults to `14rem`. */
    minWidth?: string | undefined
    options: ReadonlyArray<RadioCardOption<T>>
}

/**
 * A radio group drawn as a grid of cards, for choices that need a sentence each. Each card is a
 * native radio's label, so the keyboard is a radio group's: Tab enters at the chosen card and the
 * arrow keys move the choice.
 */
export class FieldRadioCards<T> extends FieldComponent<T, FieldRadioCardsAttrs<T>> {
    view({attrs}: Vnode<FieldRadioCardsAttrs<T>>): Children {
        const error = this.error(attrs)
        const control = m(
            'div.m-radio-cards',
            {
                ...radioGroupAttrs(this.id, attrs, error, this.required(attrs)),
                style: attrs.minWidth ? `--m-radio-card-min: ${attrs.minWidth}` : undefined,
            },
            attrs.options.map((option, i) => {
                const id = `${this.id}-${i}`
                const icon = typeof option.icon === 'string' ? m(Icon, {name: option.icon}) : option.icon
                return m('label.m-radio-card', {for: id}, [
                    m('input.m-radio', {
                        'aria-describedby': option.description == null ? undefined : `${id}-description`,
                        checked: option.value === attrs.model.value,
                        disabled: attrs.disabled || option.disabled,
                        id,
                        name: this.id,
                        type: 'radio',
                        onchange: () => this.commit(attrs, option.value),
                    }),
                    icon == null ? null : m('span.m-radio-card-icon', {'aria-hidden': 'true'}, icon),
                    m('span.m-radio-card-body', [
                        m('span.m-radio-card-label', option.label),
                        option.description == null
                            ? null
                            : m('span.m-radio-card-description', {id: `${id}-description`}, option.description),
                    ]),
                ])
            }),
        )
        return this.field(attrs, error, control, undefined, true)
    }
}

export interface FieldSegmentedAttrs<T> extends FieldChoiceAttrs<T> {
    /** Fill the width, with options of equal size, as the inputs of a form do. */
    block?: boolean | undefined
    size?: 'sm' | 'md' | undefined
}

/** A row of buttons of which one is pressed: a radio group drawn as a single control. */
export class FieldSegmented<T> extends FieldComponent<T, FieldSegmentedAttrs<T>> {
    view({attrs}: Vnode<FieldSegmentedAttrs<T>>): Children {
        const error = this.error(attrs)
        const options = normalizeOptions(attrs.options)
        const control = m(
            'div.m-segmented',
            {
                ...radioGroupAttrs(this.id, attrs, error, this.required(attrs)),
                'data-block': attrs.block ? '' : undefined,
                'data-size': attrs.size,
            },
            options.map((option, i) =>
                m('label.m-segmented-option', [
                    m('input.m-segmented-native', {
                        type: 'radio',
                        name: this.id,
                        id: i === 0 ? this.id : `${this.id}-${i}`,
                        checked: option.value === attrs.model.value,
                        disabled: attrs.disabled || option.disabled,
                        onchange: () => this.commit(attrs, option.value),
                    }),
                    m('span.m-segmented-label', option.label),
                ]),
            ),
        )
        return this.field(attrs, error, control, undefined, true)
    }
}

// ── Slider ───────────────────────────────────────────────────────────────────

export interface FieldSliderAttrs extends FieldAttrs<number> {
    /** How the value reads beside the track; `false` hides it. */
    format?: ((value: number) => Children) | false | undefined
    max?: number | undefined
    min?: number | undefined
    step?: number | undefined
}

export class FieldSlider extends FieldComponent<number, FieldSliderAttrs> {
    view({attrs}: Vnode<FieldSliderAttrs>): Children {
        const error = this.error(attrs)
        const min = attrs.min ?? 0
        const max = attrs.max ?? 100
        const value = attrs.model.value
        const fill = max > min ? ((value - min) / (max - min)) * 100 : 0
        const control = m('div.m-slider', [
            m('input.m-slider-native', {
                ...this.controlAttrs(attrs, error),
                type: 'range',
                min,
                max,
                step: attrs.step ?? 1,
                value,
                // The filled part of the track, which only WebKit lacks a pseudo-element for.
                style: `--m-slider-fill: ${fill}%`,
                oninput: (event: Event) => this.commit(attrs, Number((event.currentTarget as HTMLInputElement).value)),
            }),
            attrs.format === false
                ? null
                : m('output.m-slider-value', {for: this.id}, attrs.format ? attrs.format(value) : value),
        ])
        return this.field(attrs, error, control)
    }
}

// ── Tags ─────────────────────────────────────────────────────────────────────

export interface FieldTagsAttrs extends FieldAttrs<string[]> {
    placeholder?: string | undefined
    /** Offered while typing, from the browser's own datalist. */
    suggestions?: readonly string[] | undefined
}

/**
 * A list of strings: Enter or a comma adds what was typed, Backspace in an empty box removes the last.
 * Writes a new array each time rather than mutating, so a `state()` array model notifies.
 */
export class FieldTags extends FieldComponent<string[], FieldTagsAttrs> {
    private draft = ''

    view({attrs}: Vnode<FieldTagsAttrs>): Children {
        const error = this.error(attrs)
        // A form filled from a server can hold null for a list that was never set.
        const tags = [...((attrs.model.value as string[] | null | undefined) ?? [])]
        const add = () => {
            const tag = this.draft.trim()
            this.draft = ''
            if (tag && !tags.includes(tag)) this.commit(attrs, [...tags, tag])
        }
        const control = m(
            'div.m-input',
            {'data-tags': ''},
            tags.map((tag) =>
                m('span.m-tag', {key: tag}, [
                    tag,
                    m(
                        'button.m-tag-remove',
                        {
                            type: 'button',
                            'aria-label': `Remove ${tag}`,
                            disabled: attrs.disabled,
                            onclick: () =>
                                this.commit(
                                    attrs,
                                    tags.filter((t) => t !== tag),
                                ),
                        },
                        '×',
                    ),
                ]),
            ),
            m('input.m-input-native', {
                ...this.controlAttrs(attrs, error),
                value: this.draft,
                placeholder: tags.length ? undefined : attrs.placeholder,
                list: attrs.suggestions ? `${this.id}-list` : undefined,
                oninput: (event: Event) => {
                    const value = (event.currentTarget as HTMLInputElement).value
                    if (value.endsWith(',')) {
                        this.draft = value.slice(0, -1)
                        add()
                    } else this.draft = value
                },
                onkeydown: (event: KeyboardEvent) => {
                    if (event.key === 'Enter') {
                        event.preventDefault()
                        add()
                    } else if (event.key === 'Backspace' && this.draft === '' && tags.length) {
                        this.commit(attrs, tags.slice(0, -1))
                    }
                },
                onblur: () => {
                    add()
                    attrs.validation?.touch()
                },
            }),
            attrs.suggestions
                ? m(
                      'datalist',
                      {id: `${this.id}-list`},
                      attrs.suggestions.filter((s) => !tags.includes(s)).map((s) => m('option', {value: s})),
                  )
                : null,
        )
        return this.field(attrs, error, control)
    }
}
