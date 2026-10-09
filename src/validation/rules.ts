/**
 * A rule looks at a value and answers with an error message, or `null` when the value passes.
 *
 * Every rule but `required` passes an empty value (`null`, `undefined`, `''`, `[]`): "optional, but an
 * email address if given" is `[email]`, and "must be given" is said once, by `required`.
 */
export type Rule<T = unknown> = (value: T) => string | null

/**
 * The default wording of every rule, by name. Replace an entry to change it everywhere, as a
 * translation does; a message passed to a single rule overrides this.
 */
export const messages = {
    required: () => 'This field is required',
    email: () => 'Enter a valid email address',
    url: () => 'Enter a valid URL, starting with http:// or https://',
    minLength: (n: number) => `Use at least ${n} character${n === 1 ? '' : 's'}`,
    maxLength: (n: number) => `Use at most ${n} character${n === 1 ? '' : 's'}`,
    min: (n: number) => `Must be at least ${n}`,
    max: (n: number) => `Must be at most ${n}`,
    integer: () => 'Must be a whole number',
    pattern: () => 'This doesn’t have the expected format',
    matches: () => 'The values don’t match',
    oneOf: () => 'Choose one of the options',
    minItems: (n: number) => `Choose at least ${n}`,
    maxItems: (n: number) => `Choose at most ${n}`,
}

/** No value given: `null`, `undefined`, a blank string or an empty array. */
export function isEmpty(value: unknown): boolean {
    if (value == null) return true
    if (typeof value === 'string') return value.trim() === ''
    if (Array.isArray(value)) return value.length === 0
    return false
}

let graphemes: Intl.Segmenter | undefined

/**
 * The length a length rule measures: an array's items, or a string's characters as a person counts
 * them — graphemes, so an emoji or a letter with a combining accent is one, not two or seven.
 */
function lengthOf(value: unknown): number {
    if (typeof value === 'string') {
        graphemes ??= new Intl.Segmenter(undefined, {granularity: 'grapheme'})
        let n = 0
        for (const _ of graphemes.segment(value)) n++
        return n
    }
    if (Array.isArray(value)) return value.length
    return String(value).length
}

/** Wraps a rule that only sees non-empty values. */
function whenGiven<T>(test: (value: T) => boolean, message: () => string): Rule<T> {
    return (value) => (isEmpty(value) || test(value) ? null : message())
}

/** The same rule with another message. */
export function message<T>(rule: Rule<T>, text: string | (() => string)): Rule<T> {
    const say = typeof text === 'string' ? () => text : text
    return (value) => (rule(value) === null ? null : say())
}

/**
 * A value must be given. A boolean must be `true`, which is what a required checkbox ("I accept the
 * terms") means; `0` counts as given.
 */
export const required: Rule = (value) => (isEmpty(value) || value === false ? messages.required() : null)

// Deliberately loose: one @, something on both sides, a dot in the domain. The only real check of an
// address is mail arriving, and a strict pattern refuses addresses that work.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const email: Rule<string | null | undefined> = whenGiven(
    (v) => EMAIL.test(v!.trim()),
    () => messages.email(),
)

/** An absolute http(s) URL. Other schemes are refused: a `javascript:` link is a URL too. */
export const url: Rule<string | null | undefined> = whenGiven(
    (v) => {
        try {
            const parsed = new URL(v!.trim())
            return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.includes('.')
        } catch {
            return false
        }
    },
    () => messages.url(),
)

export const integer: Rule<number | null | undefined> = whenGiven(
    (v) => Number.isInteger(v),
    () => messages.integer(),
)

export function minLength(n: number): Rule<string | unknown[] | null | undefined> {
    return whenGiven(
        (v) => lengthOf(v) >= n,
        () => messages.minLength(n),
    )
}

export function maxLength(n: number): Rule<string | unknown[] | null | undefined> {
    return whenGiven(
        (v) => lengthOf(v) <= n,
        () => messages.maxLength(n),
    )
}

export function min(n: number): Rule<number | null | undefined> {
    return whenGiven(
        (v) => v! >= n,
        () => messages.min(n),
    )
}

export function max(n: number): Rule<number | null | undefined> {
    return whenGiven(
        (v) => v! <= n,
        () => messages.max(n),
    )
}

export function minItems(n: number): Rule<unknown[] | null | undefined> {
    // An empty list is "not given" for every other rule, but here it is the thing being counted.
    return (value) => ((value?.length ?? 0) >= n ? null : messages.minItems(n))
}

export function maxItems(n: number): Rule<unknown[] | null | undefined> {
    return whenGiven(
        (v) => v!.length <= n,
        () => messages.maxItems(n),
    )
}

export function pattern(re: RegExp, text?: string): Rule<string | null | undefined> {
    return whenGiven(
        (v) => {
            re.lastIndex = 0
            return re.test(v!)
        },
        () => text ?? messages.pattern(),
    )
}

export function oneOf<T>(options: readonly T[]): Rule<T | null | undefined> {
    return whenGiven(
        (v) => options.includes(v as T),
        () => messages.oneOf(),
    )
}

/**
 * Equal to another value, as a password confirmation is to the password. Takes the other model (or a
 * getter), and reads it when it runs, so in a view the field also redraws when the *other* one changes.
 */
export function matches<T>(other: {value: T} | (() => T)): Rule<T> {
    const read = typeof other === 'function' ? other : () => other.value
    return (value) => (isEmpty(value) || value === read() ? null : messages.matches())
}

/** Any test of your own; `message` is what fails it. */
export function check<T>(test: (value: T) => boolean, text: string): Rule<T> {
    return (value) => (test(value) ? null : text)
}
