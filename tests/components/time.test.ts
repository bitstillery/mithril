import {describe, expect, test} from 'bun:test'

import {formatMonth, isWeek, isoWeek, parseMonth, parseWeek, weekStartDate, weeksInYear} from '../../src/components/time'

describe('ISO weeks', () => {
    test('a date near new year can belong to the other year', () => {
        expect(isoWeek('2026-01-01')).toBe('2026-W01')
        expect(isoWeek('2027-01-01')).toBe('2026-W53')
        expect(isoWeek('2024-12-30')).toBe('2025-W01')
    })

    test('53-week years', () => {
        expect(weeksInYear(2026)).toBe(53)
        expect(weeksInYear(2020)).toBe(53)
        expect(weeksInYear(2025)).toBe(52)
        expect(isWeek('2025-W53')).toBe(false)
    })

    test('a week starts on its Monday', () => {
        expect(weekStartDate('2026-W47')).toBe('2026-11-16')
        expect(weekStartDate('2025-W01')).toBe('2024-12-30')
        expect(isoWeek(weekStartDate('2026-W53'))).toBe('2026-W53')
    })

    test('parseWeek takes the number and year in either order', () => {
        expect(parseWeek('47 2026')).toBe('2026-W47')
        expect(parseWeek('2026-W47')).toBe('2026-W47')
        expect(parseWeek('Week 47, 2026')).toBe('2026-W47')
        expect(parseWeek('w3', 2026)).toBe('2026-W03')
        expect(parseWeek('54 2026')).toBeNull()
        expect(parseWeek('soon')).toBeNull()
    })
})

describe('months', () => {
    test('parseMonth reads numbers and the locale names', () => {
        expect(parseMonth('11-2026')).toBe('2026-11')
        expect(parseMonth('2026/3')).toBe('2026-03')
        expect(parseMonth('november 2026', 'nl-NL')).toBe('2026-11')
        expect(parseMonth('mrt 2026', 'nl-NL')).toBe('2026-03')
        expect(parseMonth('Feb', 'en-US', 2026)).toBe('2026-02')
        expect(parseMonth('13 2026')).toBeNull()
        expect(parseMonth('later')).toBeNull()
    })

    test('formatMonth round-trips through parseMonth', () => {
        expect(parseMonth(formatMonth('2026-11', 'de-DE'), 'de-DE')).toBe('2026-11')
        expect(parseMonth(formatMonth('2026-05', 'en-GB'), 'en-GB')).toBe('2026-05')
    })
})
