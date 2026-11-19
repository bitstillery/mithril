import m, {MithrilComponent} from '../index'
import {getSSRContext} from '../ssr/context'

import type {Children, ComponentVnode as Vnode, Vnode as ElementVnode} from '../render/vnode'
import type {Validation} from '../validation/validation'

/**
 * What a stateful component binds to. A `Signal` satisfies it (`state.$key`, `signal(…)`), and so does
 * anything else with a readable, writable `value`: the component reads `model.value` in its view, which
 * subscribes it, and writes it on input, which redraws whatever else reads the same signal.
 */
export interface Model<T> {
    value: T
}

/** What every component takes besides its own attrs. */
export interface BaseAttrs {
    class?: string | undefined
    disabled?: boolean | undefined
    id?: string | undefined
}

/** What every form field takes: the model, plus the label, help and error rendered around it by `Field`. */
export interface FieldAttrs<T> extends BaseAttrs {
    /** Shown instead of the help at once, and marks the control invalid. Overrides `validation`. */
    error?: string | null | undefined
    help?: Children
    label?: Children
    model: Model<T>
    /** Called after the model is written, with the new value. */
    onchange?: ((value: T) => void) | undefined
    /** Marks the field required without a validation; defaults to whether the validation requires it. */
    required?: boolean | undefined
    /**
     * The rules for this field, from `@bitstillery/mithril/validation`: their error shows once the field
     * was left, changed or the whole form validated, and `required` among them marks the field required.
     */
    validation?: Validation<T> | undefined
}

/** A space-separated class list from its truthy parts. */
export function cx(...parts: Array<string | false | null | undefined>): string {
    let out = ''
    for (const part of parts) if (part) out = out ? `${out} ${part}` : part
    return out
}

let nextId = 0
/**
 * A document-unique id for a label's `for`, prefixed so it can't collide with an app's own. On the
 * server each request counts from 1, as the browser does on its first render, so a hydrated page
 * gets the same ids the server wrote rather than ones that grow with every request served.
 */
export function uid(prefix = 'm'): string {
    const ssr = getSSRContext()
    if (ssr) {
        ssr.uid = (ssr.uid ?? 0) + 1
        return `${prefix}-${ssr.uid}`
    }
    return `${prefix}-${++nextId}`
}

/**
 * What every field shares: its id, and the link to its validation. Whether the field was touched lives
 * on the validation, not here, so `form.validate()` at submit can show every field's error at once.
 */
export abstract class FieldComponent<T, A extends FieldAttrs<T> = FieldAttrs<T>> extends MithrilComponent<A> {
    protected id = ''
    /** True for a field that finds errors of its own, without a validation: it keeps room for them. */
    protected reserveNote = false

    override oninit(vnode: Vnode<A>): void {
        this.id = vnode.attrs.id ?? uid()
    }

    abstract override view(vnode: Vnode<A>): Children

    /**
     * Writes the model and tells `onchange`. `touch` starts showing the validation's error: a choice
     * does at once, while a text field waits for blur, or "not an email address" would appear at the
     * first keystroke.
     */
    protected commit(attrs: A, value: T, touch = true): void {
        attrs.model.value = value
        if (touch) attrs.validation?.touch()
        attrs.onchange?.(value)
    }

    /** The error to show now: the given one, or the validation's once touched. */
    protected error(attrs: A): string | null {
        return attrs.error || attrs.validation?.shown || null
    }

    protected required(attrs: A): boolean {
        return attrs.required ?? attrs.validation?.isRequired ?? false
    }

    /**
     * The attrs every native control gets: id, disabled, and the ARIA links to help and error. Required
     * is `aria-required`, not `required`: the native one would have the browser block a form's submit
     * with its own bubble, in its own words, over ours.
     */
    protected controlAttrs(attrs: A, error: string | null): Record<string, unknown> {
        return {
            id: this.id,
            disabled: attrs.disabled,
            'aria-required': this.required(attrs) ? 'true' : undefined,
            'aria-invalid': error ? 'true' : undefined,
            'aria-describedby': error || attrs.help ? `${this.id}-note` : undefined,
            onblur: () => {
                attrs.validation?.touch()
            },
        }
    }

    /** The control wrapped in a `Field`; `group` for a control made of several inputs, such as radios. */
    protected field(attrs: A, error: string | null, control: Children, layout?: FieldLayout, group = false): ElementVnode {
        const parts = {
            label: attrs.label,
            help: attrs.help,
            class: attrs.class,
            disabled: attrs.disabled,
            required: this.required(attrs),
        }
        const reserve = this.reserveNote || attrs.validation != null || attrs.error !== undefined
        return field({group, id: this.id, attrs: parts, error, layout, reserve}, control)
    }
}

/** `stack`: label above the control. `inline`: control then label on one line, as a checkbox has it. */
export type FieldLayout = 'stack' | 'inline'

interface FieldParts {
    attrs: Pick<FieldAttrs<never>, 'label' | 'help' | 'class' | 'disabled' | 'required'>
    error: string | null
    /** A group (radios) labels itself with a legend-like element rather than a `<label for>`. */
    group?: boolean
    id: string
    layout?: FieldLayout | undefined
    /** Keep the note's line when there is nothing to say, because an error may appear there later. */
    reserve?: boolean | undefined
}

/** Label, control, then the help or the error, in one `.m-field`. */
export function field(parts: FieldParts, control: Children): ElementVnode {
    const {id, attrs, error, layout = 'stack', group = false, reserve = false} = parts
    const label =
        attrs.label == null
            ? null
            : m(
                  group ? 'span.m-field-label' : 'label.m-field-label',
                  group ? {id: `${id}-label`} : {for: id},
                  attrs.label,
                  attrs.required ? m('span.m-field-required', {'aria-hidden': 'true'}, '*') : null,
              )
    // One element whatever it says, so an error replaces the help in place and the field doesn't jump.
    const note =
        error || attrs.help != null || reserve
            ? m(
                  'div.m-field-note',
                  {
                      'aria-hidden': error || attrs.help != null ? undefined : 'true',
                      'data-tone': error ? 'danger' : undefined,
                      id: `${id}-note`,
                      role: error ? 'alert' : undefined,
                  },
                  error || attrs.help,
              )
            : null
    return m(
        'div',
        {
            class: cx('m-field', attrs.class),
            'data-layout': layout,
            'data-invalid': error ? '' : undefined,
            'data-disabled': attrs.disabled ? '' : undefined,
        },
        ...(layout === 'inline' ? [m('div.m-field-row', control, label), note] : [label, control, note]),
    )
}

/** Options for a choice component: values, or `{value, label}` pairs. */
export type Option<T> = T | {value: T; label?: Children; disabled?: boolean | undefined}

export interface NormalizedOption<T> {
    disabled: boolean
    label: Children
    value: T
}

export function normalizeOptions<T>(options: ReadonlyArray<Option<T>>): NormalizedOption<T>[] {
    return options.map((option) => {
        if (option !== null && typeof option === 'object' && 'value' in option) {
            return {value: option.value, label: option.label ?? String(option.value), disabled: !!option.disabled}
        }
        return {value: option, label: String(option), disabled: false}
    })
}

export interface FieldWrapAttrs {
    class?: string | undefined
    disabled?: boolean | undefined
    error?: string | null | undefined
    /** The id of the control inside, for the label's `for`. */
    for?: string | undefined
    help?: Children
    label?: Children
    layout?: FieldLayout | undefined
    required?: boolean | undefined
}

/** The label, help and error frame of the fields, around a control of your own. */
export class Field extends MithrilComponent<FieldWrapAttrs> {
    private id = ''

    override oninit({attrs}: Vnode<FieldWrapAttrs>): void {
        this.id = attrs.for ?? uid()
    }

    view({attrs, children}: Vnode<FieldWrapAttrs>): Children {
        const id = attrs.for ?? this.id
        return field({attrs, error: attrs.error ?? null, id, layout: attrs.layout, reserve: attrs.error !== undefined}, children)
    }
}
