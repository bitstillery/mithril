import {signal} from '../state/signal'
import {
    check,
    email,
    integer,
    matches,
    max,
    maxItems,
    maxLength,
    message,
    min,
    minItems,
    minLength,
    oneOf,
    pattern,
    required,
    url,
} from './rules'

import type {Signal} from '../state/signal'
import type {Rule} from './rules'

/** Anything with a readable `value`: a signal, `state.$key`, or the component library's `Model`. */
export interface Source<T> {
    readonly value: T
}

/**
 * The rules for one model, and whether the person has been told about them yet.
 *
 * Nothing is cached: `error` runs the rules on every read, reading `model.value` as it does, so a view
 * that reads it redraws when the model changes and is never a step behind. A rule is a few
 * comparisons, and a form has tens of them.
 */
export class Validation<T = unknown> {
    readonly model: Source<T>
    private readonly rules: Rule<T>[]
    private hasRequired = false
    /**
     * Whether errors are shown yet. A signal, so `validations().$validate()` marking every field at
     * submit redraws each field that shows one.
     */
    private readonly $touched: Signal<boolean> = signal(false)

    constructor(model: Source<T>, rules: ReadonlyArray<Rule<T>> = []) {
        this.model = model
        this.rules = []
        for (const rule of rules) this.rule(rule)
    }

    /** The first failing rule's message, or `null`: what is wrong now, shown or not. */
    get error(): string | null {
        const value = this.model.value
        for (const rule of this.rules) {
            const error = rule(value)
            if (error !== null) return error
        }
        return null
    }

    /** Every failing rule's message, for a checklist under a password field. */
    get errors(): string[] {
        const value = this.model.value
        const out: string[] = []
        for (const rule of this.rules) {
            const error = rule(value)
            if (error !== null) out.push(error)
        }
        return out
    }

    get valid(): boolean {
        return this.error === null
    }

    get touched(): boolean {
        return this.$touched.value
    }

    /** The error to put in front of the person: none until the field was left, changed or submitted. */
    get shown(): string | null {
        return this.$touched.value ? this.error : null
    }

    /** Whether `required` is among the rules: a field marks itself required from this. */
    get isRequired(): boolean {
        return this.hasRequired
    }

    /** Start showing errors. Returns whether the value is valid. */
    touch(): boolean {
        this.$touched.value = true
        return this.valid
    }

    /** Stop showing errors, as after a form was saved and cleared. */
    reset(): void {
        this.$touched.value = false
    }

    /** Adds a rule and returns this, so rules chain: `validation($s.$name).required().minLength(2)`. */
    rule(rule: Rule<T>, text?: string): this {
        if (rule === required) this.hasRequired = true
        this.rules.push(text === undefined ? rule : message(rule, text))
        return this
    }

    required(text?: string): this {
        return this.rule(required, text)
    }
    email<V extends string | null | undefined>(this: Validation<V>, text?: string): Validation<V> {
        return this.rule(email, text)
    }
    url<V extends string | null | undefined>(this: Validation<V>, text?: string): Validation<V> {
        return this.rule(url, text)
    }
    integer<V extends number | null | undefined>(this: Validation<V>, text?: string): Validation<V> {
        return this.rule(integer, text)
    }
    minLength<V extends string | unknown[] | null | undefined>(this: Validation<V>, n: number, text?: string): Validation<V> {
        return this.rule(minLength(n), text)
    }
    maxLength<V extends string | unknown[] | null | undefined>(this: Validation<V>, n: number, text?: string): Validation<V> {
        return this.rule(maxLength(n), text)
    }
    min<V extends number | null | undefined>(this: Validation<V>, n: number, text?: string): Validation<V> {
        return this.rule(min(n), text)
    }
    max<V extends number | null | undefined>(this: Validation<V>, n: number, text?: string): Validation<V> {
        return this.rule(max(n), text)
    }
    minItems<V extends unknown[] | null | undefined>(this: Validation<V>, n: number, text?: string): Validation<V> {
        return this.rule(minItems(n), text)
    }
    maxItems<V extends unknown[] | null | undefined>(this: Validation<V>, n: number, text?: string): Validation<V> {
        return this.rule(maxItems(n), text)
    }
    pattern<V extends string | null | undefined>(this: Validation<V>, re: RegExp, text?: string): Validation<V> {
        return this.rule(pattern(re, text))
    }
    oneOf(options: readonly T[], text?: string): this {
        return this.rule(oneOf(options), text)
    }
    matches(other: Source<T> | (() => T), text?: string): this {
        return this.rule(matches(other), text)
    }
    check(test: (value: T) => boolean, text: string): this {
        return this.rule(check(test, text))
    }
}

/** The rules for one model: `validation($s.$email, [required, email])`, chainable from there. */
export function validation<T>(model: Source<T>, rules: ReadonlyArray<Rule<T>> = []): Validation<T> {
    return new Validation(model, rules)
}

/** What a group needs of each entry; any `Validation<T>` is one, whatever its `T`. */
interface Checkable {
    readonly valid: boolean
    readonly error: string | null
    touch(): boolean
    reset(): void
}

type Fields = Record<string, Checkable>

/** What `validations()` adds beside the fields: `$`-prefixed, as `state()`'s own members are, so a field may be called `valid`. */
export interface ValidationGroupMembers<F extends Fields> {
    /** Whether every field passes, touched or not: what enables a submit button. */
    readonly $valid: boolean
    /** Each field's current error. */
    readonly $errors: {[K in keyof F]: string | null}
    /** Shows every field's errors, as a submit does, and returns whether all pass. */
    $validate(): boolean
    /** Hides every field's errors again. */
    $reset(): void
    /** The fields, for iterating. */
    readonly $fields: F
}

export type ValidationGroup<F extends Fields> = F & ValidationGroupMembers<F>

/**
 * The validations of one form, under the names you give them:
 *
 *     const $v = validations({
 *         name: validation($s.$name, [required, minLength(2)]),
 *         email: validation($s.$email).required().email(),
 *     })
 *     <FieldText model={$s.$name} validation={$v.name} />
 *     <Button disabled={!$v.$valid}>Save</Button>
 *
 * Reading `$valid` in a view reads every model, so the button redraws as the form is filled in.
 */
export function validations<F extends Fields>(fields: F): ValidationGroup<F> {
    const list = Object.values(fields)
    const members: ValidationGroupMembers<F> = {
        get $valid() {
            // Every field, not the first failure: each read subscribes the view to that field's model.
            let valid = true
            for (const field of list) if (!field.valid) valid = false
            return valid
        },
        get $errors() {
            const out = {} as {[K in keyof F]: string | null}
            for (const key in fields) out[key] = fields[key]!.error
            return out
        },
        $validate() {
            let valid = true
            for (const field of list) if (!field.touch()) valid = false
            return valid
        },
        $reset() {
            for (const field of list) field.reset()
        },
        $fields: fields,
    }
    return Object.defineProperties({...fields}, Object.getOwnPropertyDescriptors(members)) as ValidationGroup<F>
}
