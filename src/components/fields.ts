import m, {MithrilComponent} from '../index'
import {FieldComponent, normalizeOptions} from './core'

import type {Children, ComponentVnode as Vnode} from '../render/vnode'
import type {FieldAttrs, Option} from './core'

/*
 * The form fields. Each binds `model` both ways: its view reads `model.value` (which subscribes it, so
 * a write from anywhere redraws it) and its input handler writes it. Label, help and error come from
 * `Field`, so every one of them lays out, validates and announces errors the same way.
 */

// ── Text ─────────────────────────────────────────────────────────────────────

export interface FieldTextAttrs extends FieldAttrs<string> {
    type?: 'text' | 'email' | 'password' | 'search' | 'url' | 'tel' | undefined
    placeholder?: string | undefined
    autocomplete?: string | undefined
    /** Rendered inside the box, before and after the input: an icon, a unit, a button. */
    prefix?: Children
    suffix?: Children
    /** Write on `change` (blur or Enter) instead of on every keystroke. */
    lazy?: boolean | undefined
}

export class FieldText extends FieldComponent<string, FieldTextAttrs> {
    view({attrs}: Vnode<FieldTextAttrs>): Children {
        const error = this.error(attrs)
        // Typing doesn't touch: the error waits for blur, unless `lazy` already did.
        const write = (event: Event) => this.commit(attrs, (event.currentTarget as HTMLInputElement).value, !!attrs.lazy)
        const input = m('input.m-input__native', {
            ...this.controlAttrs(attrs, error),
            type: attrs.type ?? 'text',
            value: attrs.model.value,
            placeholder: attrs.placeholder,
            autocomplete: attrs.autocomplete,
            [attrs.lazy ? 'onchange' : 'oninput']: write,
        })
        const control =
            attrs.prefix == null && attrs.suffix == null
                ? m('div.m-input', input)
                : m('div.m-input', [
                      attrs.prefix == null ? null : m('span.m-input__affix', attrs.prefix),
                      input,
                      attrs.suffix == null ? null : m('span.m-input__affix', attrs.suffix),
                  ])
        return this.field(attrs, error, control)
    }
}

// ── Textarea ─────────────────────────────────────────────────────────────────

export interface FieldTextareaAttrs extends FieldAttrs<string> {
    placeholder?: string | undefined
    rows?: number | undefined
    /** Grow with the content instead of scrolling. */
    autosize?: boolean | undefined
    maxlength?: number | undefined
}

export class FieldTextarea extends FieldComponent<string, FieldTextareaAttrs> {
    view({attrs}: Vnode<FieldTextareaAttrs>): Children {
        const error = this.error(attrs)
        const length = attrs.model.value.length
        const control = m('div.m-input', {'data-multiline': ''}, [
            m('textarea.m-input__native', {
                ...this.controlAttrs(attrs, error),
                value: attrs.model.value,
                rows: attrs.rows ?? 3,
                placeholder: attrs.placeholder,
                maxlength: attrs.maxlength,
                'data-autosize': attrs.autosize ? '' : undefined,
                oninput: (event: Event) => this.commit(attrs, (event.currentTarget as HTMLTextAreaElement).value, false),
            }),
            attrs.maxlength == null ? null : m('span.m-input__count', `${length} / ${attrs.maxlength}`),
        ])
        return this.field(attrs, error, control)
    }
}

// ── Number ───────────────────────────────────────────────────────────────────

export interface FieldNumberAttrs extends FieldAttrs<number | null> {
    min?: number | undefined
    max?: number | undefined
    step?: number | undefined
    placeholder?: string | undefined
    /** A unit shown after the number. */
    unit?: Children
    /** Hide the − / + buttons. */
    plain?: boolean | undefined
}

/** A number, or `null` while the box is empty. Steps and typed values are clamped to `min`/`max`. */
export class FieldNumber extends FieldComponent<number | null, FieldNumberAttrs> {
    view({attrs}: Vnode<FieldNumberAttrs>): Children {
        const error = this.error(attrs)
        const value = attrs.model.value
        const step = attrs.step ?? 1
        const clamp = (n: number) => Math.min(attrs.max ?? Infinity, Math.max(attrs.min ?? -Infinity, n))
        // Rounded to the step's decimals, or 0.1 + 0.2 shows up in the box.
        const decimals = (String(step).split('.')[1] ?? '').length
        const stepBy = (sign: number) => {
            const next = clamp((value ?? attrs.min ?? 0) + sign * step)
            this.commit(attrs, Number(next.toFixed(decimals)))
        }
        const stepper = (sign: number, label: string, glyph: string, at: boolean) =>
            m(
                'button.m-input__step',
                {
                    type: 'button',
                    tabindex: -1,
                    'aria-label': label,
                    disabled: attrs.disabled || at,
                    onclick: () => stepBy(sign),
                },
                glyph,
            )
        const control = m('div.m-input', {'data-number': ''}, [
            attrs.plain ? null : stepper(-1, 'Decrease', '−', value != null && attrs.min != null && value <= attrs.min),
            m('input.m-input__native', {
                ...this.controlAttrs(attrs, error),
                type: 'number',
                inputmode: step % 1 === 0 ? 'numeric' : 'decimal',
                value: value ?? '',
                min: attrs.min,
                max: attrs.max,
                step,
                placeholder: attrs.placeholder,
                oninput: (event: Event) => {
                    const raw = (event.currentTarget as HTMLInputElement).value
                    this.commit(attrs, raw === '' || Number.isNaN(Number(raw)) ? null : Number(raw), false)
                },
                onchange: () => {
                    if (value != null && clamp(value) !== value) this.commit(attrs, clamp(value))
                },
                onkeydown: (event: KeyboardEvent) => {
                    // The native arrows ignore min/max; these don't.
                    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
                    event.preventDefault()
                    stepBy(event.key === 'ArrowUp' ? 1 : -1)
                },
            }),
            attrs.unit == null ? null : m('span.m-input__affix', attrs.unit),
            attrs.plain ? null : stepper(1, 'Increase', '+', value != null && attrs.max != null && value >= attrs.max),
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
                'select.m-select__native',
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

export class FieldRadio<T> extends FieldComponent<T, FieldRadioAttrs<T>> {
    view({attrs}: Vnode<FieldRadioAttrs<T>>): Children {
        const error = this.error(attrs)
        const options = normalizeOptions(attrs.options)
        const control = m(
            'div.m-choices',
            {
                role: 'radiogroup',
                'aria-labelledby': attrs.label == null ? undefined : `${this.id}-label`,
                'aria-required': this.required(attrs) ? 'true' : undefined,
                'aria-invalid': error ? 'true' : undefined,
                'aria-describedby': error || attrs.help ? `${this.id}-note` : undefined,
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

/** A row of buttons of which one is pressed: a radio group drawn as a single control. */
export class FieldSegmented<T> extends FieldComponent<T, FieldChoiceAttrs<T> & {size?: 'sm' | 'md' | undefined}> {
    view({attrs}: Vnode<FieldChoiceAttrs<T> & {size?: 'sm' | 'md' | undefined}>): Children {
        const error = this.error(attrs)
        const options = normalizeOptions(attrs.options)
        const control = m(
            'div.m-segmented',
            {
                role: 'radiogroup',
                'aria-labelledby': attrs.label == null ? undefined : `${this.id}-label`,
                'data-size': attrs.size,
            },
            options.map((option, i) =>
                m('label.m-segmented__option', [
                    m('input.m-segmented__native', {
                        type: 'radio',
                        name: this.id,
                        id: i === 0 ? this.id : `${this.id}-${i}`,
                        checked: option.value === attrs.model.value,
                        disabled: attrs.disabled || option.disabled,
                        onchange: () => this.commit(attrs, option.value),
                    }),
                    m('span.m-segmented__label', option.label),
                ]),
            ),
        )
        return this.field(attrs, error, control, undefined, true)
    }
}

// ── Slider ───────────────────────────────────────────────────────────────────

export interface FieldSliderAttrs extends FieldAttrs<number> {
    min?: number | undefined
    max?: number | undefined
    step?: number | undefined
    /** How the value reads beside the track; `false` hides it. */
    format?: ((value: number) => Children) | false | undefined
}

export class FieldSlider extends FieldComponent<number, FieldSliderAttrs> {
    view({attrs}: Vnode<FieldSliderAttrs>): Children {
        const error = this.error(attrs)
        const min = attrs.min ?? 0
        const max = attrs.max ?? 100
        const value = attrs.model.value
        const fill = max > min ? ((value - min) / (max - min)) * 100 : 0
        const control = m('div.m-slider', [
            m('input.m-slider__native', {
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
                : m('output.m-slider__value', {for: this.id}, attrs.format ? attrs.format(value) : value),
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
        const tags = [...attrs.model.value]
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
                        'button.m-tag__remove',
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
            m('input.m-input__native', {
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
