import {describe, expect, test} from 'bun:test'

import {formatNumber, numberSeparators, parseNumber} from '../../src/components/number'

const nl = numberSeparators('nl-NL')
const en = numberSeparators('en-US')

describe('parseNumber', () => {
    test('reads the locale separators as the locale means them', () => {
        expect(parseNumber('1.234,5', nl)).toBe(1234.5)
        expect(parseNumber('1,234.5', en)).toBe(1234.5)
    })

    test('a lone separator that cannot group is a decimal in any locale', () => {
        expect(parseNumber('12.5', nl)).toBe(12.5)
        expect(parseNumber('12,5', en)).toBe(12.5)
    })

    test('groups of three are groups where the locale groups with that separator', () => {
        expect(parseNumber('1.234', nl)).toBe(1234)
        expect(parseNumber('1,234', nl)).toBe(1.234)
    })

    test('empty is null, nonsense is NaN', () => {
        expect(parseNumber('  ', nl)).toBeNull()
        expect(parseNumber('12a', nl)).toBeNaN()
        expect(parseNumber('1,2,3', nl)).toBeNaN()
    })

    test('negative numbers, with a hyphen or a minus sign', () => {
        expect(parseNumber('-3,5', nl)).toBe(-3.5)
        expect(parseNumber('−3,5', nl)).toBe(-3.5)
    })

    test('rounds on the digits, not on a float', () => {
        expect(parseNumber('1.005', en, 2)).toBe(1.01)
    })
})

describe('formatNumber', () => {
    test('groups for reading and not for editing', () => {
        expect(formatNumber(1234.5, 'nl-NL')).toBe('1.234,5')
        expect(formatNumber(1234.5, 'nl-NL', {}, false)).toBe('1234,5')
    })

    test('pads to fractionDigits', () => {
        expect(formatNumber(2, 'en-US', {fractionDigits: 2})).toBe('2.00')
    })

    test('round-trips through parseNumber', () => {
        for (const value of [0, 0.1, 1234.567, -98765.4321]) {
            expect(parseNumber(formatNumber(value, 'de-DE'), numberSeparators('de-DE'))).toBe(value)
        }
    })
})
