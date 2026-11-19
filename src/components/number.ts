/*
 * Numbers as people type and read them in their locale, shared by `FieldNumber` and `FieldCurrency`.
 * Formatting uses Latin digits, so what a box shows is what `parseNumber` reads back.
 */

export interface NumberSeparators {
    decimal: string
    group: string
}

/** The decimal and group separators `locale` writes. */
export function numberSeparators(locale?: string): NumberSeparators {
    const parts = new Intl.NumberFormat(locale, {numberingSystem: 'latn'}).formatToParts(1234567.5)
    return {
        decimal: parts.find((part) => part.type === 'decimal')?.value ?? '.',
        group: parts.find((part) => part.type === 'group')?.value ?? ',',
    }
}

export interface NumberDigits {
    /** Exactly this many decimals: shown padded, and typed values are rounded to them. */
    fractionDigits?: number | undefined
    /** At most this many decimals: typed values are rounded to them. */
    maximumFractionDigits?: number | undefined
}

/** The decimals a value is rounded to, or `undefined` to keep what was typed. */
export function digitsOf(digits: NumberDigits): number | undefined {
    return digits.fractionDigits ?? digits.maximumFractionDigits
}

/** `value` as `locale` writes it: grouped digits for reading, ungrouped for editing. */
export function formatNumber(value: number, locale: string | undefined, digits: NumberDigits = {}, grouping = true): string {
    const options: Intl.NumberFormatOptions = {
        // 20 is the most every engine accepts; Intl's own default of 3 would hide digits the model has.
        maximumFractionDigits: digitsOf(digits) ?? 20,
        minimumFractionDigits: digits.fractionDigits ?? 0,
        numberingSystem: 'latn',
    }
    if (!grouping) options.useGrouping = false
    return new Intl.NumberFormat(locale, options).format(value)
}

const SPACES = /[\s  ]/g
const APOSTROPHES = /['’]/g

/**
 * What a person typed, as a number: `null` for an empty box, `NaN` for something that isn't one. The
 * locale's separators are read as the locale means them; a `.` or `,` the locale doesn't use as its
 * decimal still counts as one where it can't be a group separator — once in the number, not followed
 * by exactly three digits — so `12.5` is twelve and a half in any locale, and `1.234` is a thousand
 * and some where `.` groups. With `fractionDigits` the result is rounded to that many decimals.
 */
export function parseNumber(text: string, separators: NumberSeparators, fractionDigits?: number): number | null {
    let s = text.replace(SPACES, '').replace(APOSTROPHES, '')
    if (separators.group !== '.' && separators.group !== ',') s = s.replaceAll(separators.group, '')
    if (s === '') return null
    let sign = 1
    if (/^[-−]/.test(s)) {
        sign = -1
        s = s.slice(1)
    }
    if (!/^[\d.,]*\d[\d.,]*$/.test(s)) return Number.NaN
    const dots = s.split('.').length - 1
    const commas = s.split(',').length - 1
    let decimal: string | null = null
    if (dots && commas) decimal = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ','
    else if (dots || commas) {
        const sep = dots ? '.' : ','
        const count = dots || commas
        const groupsOfThree = new RegExp(`^\\d{1,3}(\\${sep}\\d{3})+$`).test(s)
        if (sep === separators.decimal && count === 1) decimal = sep
        else if (count === 1 && !groupsOfThree) decimal = sep
        else if (!groupsOfThree) return Number.NaN
    }
    const [whole, fraction] = decimal ? splitLast(s, decimal) : [s, '']
    if (/[.,]/.test(fraction)) return Number.NaN
    const integer = whole.replace(/[.,]/g, '')
    let result: number
    if (fractionDigits == null) result = sign * Number(`${integer || '0'}.${fraction || '0'}`)
    else {
        // Rounded on the digits, not on a float: 1.005 * 100 is 100.49999…
        const units = Math.round(
            Number(
                `${integer}${fraction.slice(0, fractionDigits).padEnd(fractionDigits, '0')}.${fraction.slice(fractionDigits) || '0'}`,
            ),
        )
        result = (sign * units) / 10 ** fractionDigits
    }
    return result === 0 ? 0 : result
}

function splitLast(s: string, sep: string): [string, string] {
    const i = s.lastIndexOf(sep)
    return [s.slice(0, i), s.slice(i + 1)]
}
