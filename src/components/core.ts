import m, {MithrilComponent} from '../index'

import type {Children, ComponentVnode as Vnode, Vnode as ElementVnode} from '../render/vnode'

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
    id?: string | undefined
    class?: string | undefined
    disabled?: boolean | undefined
}

/** What every form field takes: the model, plus the label, help and error rendered around it by `Field`. */
export interface FieldAttrs<T> extends BaseAttrs {
    model: Model<T>
    label?: Children
    help?: Children
    /** Shown instead of the help, and marks the control invalid. Overrides `validate`. */
    error?: string | null | undefined
    /** Runs on every render once the field was changed or left; a returned string is its error. */
    validate?: ((value: T) => string | null | undefined) | undefined
    required?: boolean | undefined
    /** Called after the model is written, with the new value. */
    onchange?: ((value: T) => void) | undefined
}

/** A space-separated class list from its truthy parts. */
export function cx(...parts: Array<string | false | null | undefined>): string {
    let out = ''
    for (const part of parts) if (part) out = out ? `${out} ${part}` : part
    return out
}

let nextId = 0
/** A document-unique id for a label's `for`, prefixed so it can't collide with an app's own. */
export function uid(prefix = 'm'): string {
    return `${prefix}-${++nextId}`
}

/**
 * The per-instance bookkeeping every field shares: its id, and whether the person has touched it,
 * which is when its validation starts to show. Not a signal: it only changes in an event handler of
 * the field itself, and Mithril redraws after those anyway.
 */
export abstract class FieldComponent<T, A extends FieldAttrs<T> = FieldAttrs<T>> extends MithrilComponent<A> {
    protected id = ''
    protected touched = false

    override oninit(vnode: Vnode<A>): void {
        this.id = vnode.attrs.id ?? uid()
    }

    abstract override view(vnode: Vnode<A>): Children

    /** Writes the model, marks the field touched and tells `onchange`. */
    protected commit(attrs: A, value: T): void {
        this.touched = true
        attrs.model.value = value
        attrs.onchange?.(value)
    }

    /** The error to show now: the given one, or the validator's once touched. */
    protected error(attrs: A): string | null {
        if (attrs.error) return attrs.error
        if (!this.touched || !attrs.validate) return null
        return attrs.validate(attrs.model.value) || null
    }

    /** The attrs every native control gets: id, disabled, required and the ARIA links to help and error. */
    protected controlAttrs(attrs: A, error: string | null): Record<string, unknown> {
        return {
            id: this.id,
            disabled: attrs.disabled,
            required: attrs.required,
            'aria-invalid': error ? 'true' : undefined,
            'aria-describedby': error || attrs.help ? `${this.id}-note` : undefined,
            onblur: () => {
                this.touched = true
            },
        }
    }

    /** The control wrapped in a `Field`. */
    protected field(attrs: A, error: string | null, control: Children, layout?: FieldLayout): ElementVnode {
        return field({id: this.id, attrs, error, layout}, control)
    }
}

/** `stack`: label above the control. `inline`: control then label on one line, as a checkbox has it. */
export type FieldLayout = 'stack' | 'inline'

interface FieldParts {
    id: string
    attrs: Pick<FieldAttrs<never>, 'label' | 'help' | 'class' | 'disabled' | 'required'>
    error: string | null
    layout?: FieldLayout | undefined
    /** A group (radios) labels itself with a legend-like element rather than a `<label for>`. */
    group?: boolean
}

/** Label, control, then the help or the error, in one `.m-field`. */
export function field(parts: FieldParts, control: Children): ElementVnode {
    const {id, attrs, error, layout = 'stack', group = false} = parts
    const label =
        attrs.label == null
            ? null
            : m(
                  group ? 'span.m-field__label' : 'label.m-field__label',
                  group ? {id: `${id}-label`} : {for: id},
                  attrs.label,
                  attrs.required ? m('span.m-field__required', {'aria-hidden': 'true'}, '*') : null,
              )
    const note = error
        ? m('div.m-field__note', {id: `${id}-note`, role: 'alert', 'data-tone': 'danger'}, error)
        : attrs.help
          ? m('div.m-field__note', {id: `${id}-note`}, attrs.help)
          : null
    return m(
        'div',
        {
            class: cx('m-field', attrs.class),
            'data-layout': layout,
            'data-invalid': error ? '' : undefined,
            'data-disabled': attrs.disabled ? '' : undefined,
        },
        ...(layout === 'inline' ? [m('div.m-field__row', control, label), note] : [label, control, note]),
    )
}

/** Options for a choice component: values, or `{value, label}` pairs. */
export type Option<T> = T | {value: T; label?: Children; disabled?: boolean | undefined}

export interface NormalizedOption<T> {
    value: T
    label: Children
    disabled: boolean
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
    /** The id of the control inside, for the label's `for`. */
    for?: string | undefined
    label?: Children
    help?: Children
    error?: string | null | undefined
    required?: boolean | undefined
    disabled?: boolean | undefined
    layout?: FieldLayout | undefined
    class?: string | undefined
}

/** The label, help and error frame of the fields, around a control of your own. */
export class Field extends MithrilComponent<FieldWrapAttrs> {
    view({attrs, children}: Vnode<FieldWrapAttrs>): Children {
        return field({id: attrs.for ?? uid(), attrs, error: attrs.error ?? null, layout: attrs.layout}, children)
    }
}
