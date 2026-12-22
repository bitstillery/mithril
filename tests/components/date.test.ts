import {describe, test, expect, beforeEach, afterEach} from 'bun:test'

import m, {signal} from '../../src/index'
import {
    FieldDate,
    addDays,
    addMonths,
    datePlaceholder,
    formatDate,
    isIsoDate,
    moveDate,
    parseDate,
    startOfWeek,
    weekStart,
} from '../../src/components/date'
import domMock from '../helpers/dom_mock'

let $window: any
let root: any

beforeEach(() => {
    $window = domMock()
    root = $window.document.createElement('div')
    ;(globalThis as any).window = $window
    ;(globalThis as any).getComputedStyle = () => ({direction: 'ltr'})
})

afterEach(() => {
    delete (globalThis as any).getComputedStyle
})

function find(node: any, match: (el: any) => boolean): any {
    if (node.nodeType === 1 && match(node)) return node
    for (const child of node.childNodes ?? []) {
        const hit = find(child, match)
        if (hit) return hit
    }
    return null
}

function findAll(node: any, match: (el: any) => boolean, out: any[] = []): any[] {
    if (node.nodeType === 1 && match(node)) out.push(node)
    for (const child of node.childNodes ?? []) findAll(child, match, out)
    return out
}

const byClass = (name: string) => (el: any) => (el.className ?? '').split(' ').includes(name)
const byTag = (tag: string) => (el: any) => el.nodeName === tag.toUpperCase()

function fire(el: any, type: string): void {
    const event = $window.document.createEvent('HTMLEvents')
    event.initEvent(type, true, true)
    el.dispatchEvent(event)
}

function key(el: any, name: string, shiftKey = false): void {
    const event = $window.document.createEvent('KeyboardEvent')
    event.initEvent('keydown', true, true)
    event.key = name
    event.shiftKey = shiftKey
    el.dispatchEvent(event)
}

async function settle(): Promise<void> {
    await m.nextTick()
    await new Promise((resolve) => setTimeout(resolve, 40))
}

function text(node: any): string {
    if (node.nodeType === 3) return node.nodeValue
    return (node.childNodes ?? []).map(text).join('')
}

const TODAY = '2026-11-17'

describe('formatDate and datePlaceholder', () => {
    test('write the locale’s numeric format', () => {
        expect(formatDate('2024-03-05', 'nl-NL')).toBe('05-03-2024')
        expect(formatDate('2024-03-05', 'en-US')).toBe('03/05/2024')
        expect(formatDate('2024-03-05', 'en-GB')).toBe('05/03/2024')
        expect(formatDate('2024-03-05', 'de-DE')).toBe('05.03.2024')
        expect(datePlaceholder('nl-NL')).toBe('dd-mm-yyyy')
        expect(datePlaceholder('en-US')).toBe('mm/dd/yyyy')
        expect(datePlaceholder('en-GB')).toBe('dd/mm/yyyy')
        expect(datePlaceholder('de-DE')).toBe('dd.mm.yyyy')
    })

    test('never shift a day, and pass anything that isn’t a date through', () => {
        expect(formatDate('2024-01-01', 'en-GB')).toBe('01/01/2024')
        expect(formatDate('2024-12-31', 'en-GB')).toBe('31/12/2024')
        expect(formatDate('2024-02-30', 'en-GB')).toBe('2024-02-30')
        expect(formatDate('soon', 'en-GB')).toBe('soon')
    })
})

describe('parseDate', () => {
    test('reads day, month and year in the locale’s order, with any separators', () => {
        expect(parseDate('5-3-2024', 'nl-NL', TODAY)).toBe('2024-03-05')
        expect(parseDate('05/03/2024', 'en-GB', TODAY)).toBe('2024-03-05')
        expect(parseDate('3/5/2024', 'en-US', TODAY)).toBe('2024-03-05')
        expect(parseDate('5.3.2024', 'de-DE', TODAY)).toBe('2024-03-05')
        expect(parseDate(' 5 . 3 , 2024 ', 'de-DE', TODAY)).toBe('2024-03-05')
    })

    test('accepts ISO in every locale, and eight bare digits in the locale’s order', () => {
        for (const locale of ['nl-NL', 'en-US', 'en-GB', 'de-DE'])
            expect(parseDate('2024-03-05', locale, TODAY)).toBe('2024-03-05')
        expect(parseDate('05032024', 'nl-NL', TODAY)).toBe('2024-03-05')
        expect(parseDate('03052024', 'en-US', TODAY)).toBe('2024-03-05')
    })

    test('reads a two-digit year as at most 50 years ahead', () => {
        expect(parseDate('5-3-24', 'nl-NL', TODAY)).toBe('2024-03-05')
        expect(parseDate('5-3-76', 'nl-NL', TODAY)).toBe('2076-03-05')
        expect(parseDate('5-3-77', 'nl-NL', TODAY)).toBe('1977-03-05')
    })

    test('rejects what isn’t a calendar date', () => {
        expect(parseDate('29-2-2023', 'nl-NL', TODAY)).toBe(null)
        expect(parseDate('29-2-2024', 'nl-NL', TODAY)).toBe('2024-02-29')
        expect(parseDate('31/4/2024', 'en-GB', TODAY)).toBe(null)
        expect(parseDate('13/5/2024', 'en-US', TODAY)).toBe(null)
        expect(parseDate('5-3', 'nl-NL', TODAY)).toBe(null)
        expect(parseDate('5-3-202', 'nl-NL', TODAY)).toBe(null)
        expect(parseDate('tomorrow', 'nl-NL', TODAY)).toBe(null)
        expect(parseDate('', 'nl-NL', TODAY)).toBe(null)
    })
})

describe('date arithmetic', () => {
    test('days cross months, years and leap days', () => {
        expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
        expect(addDays('2023-02-28', 1)).toBe('2023-03-01')
        expect(addDays('2024-12-31', 1)).toBe('2025-01-01')
        expect(addDays('2025-01-01', -1)).toBe('2024-12-31')
        expect(addDays('2024-03-31', -7)).toBe('2024-03-24')
    })

    test('months keep the day where the target month has it', () => {
        expect(addMonths('2024-01-31', 1)).toBe('2024-02-29')
        expect(addMonths('2023-01-31', 1)).toBe('2023-02-28')
        expect(addMonths('2024-12-15', 1)).toBe('2025-01-15')
        expect(addMonths('2024-01-15', -1)).toBe('2023-12-15')
        expect(addMonths('2024-02-29', 12)).toBe('2025-02-28')
        expect(addMonths('2024-02-29', 48)).toBe('2028-02-29')
    })

    test('the week starts on the given day', () => {
        // 2024-03-06 is a Wednesday.
        expect(startOfWeek('2024-03-06', 1)).toBe('2024-03-04')
        expect(startOfWeek('2024-03-06', 0)).toBe('2024-03-03')
        expect(startOfWeek('2024-03-04', 1)).toBe('2024-03-04')
        expect(startOfWeek('2024-03-03', 1)).toBe('2024-02-26')
    })

    test('the grid keys move as the date picker pattern says', () => {
        const at = '2024-02-29'
        const monday = {firstDayOfWeek: 1}
        expect(moveDate(at, 'ArrowRight', monday)).toBe('2024-03-01')
        expect(moveDate(at, 'ArrowLeft', monday)).toBe('2024-02-28')
        expect(moveDate(at, 'ArrowLeft', {...monday, rtl: true})).toBe('2024-03-01')
        expect(moveDate(at, 'ArrowDown', monday)).toBe('2024-03-07')
        expect(moveDate(at, 'ArrowUp', monday)).toBe('2024-02-22')
        expect(moveDate(at, 'PageDown', monday)).toBe('2024-03-29')
        expect(moveDate('2024-03-31', 'PageUp', monday)).toBe('2024-02-29')
        expect(moveDate(at, 'PageDown', {...monday, shift: true})).toBe('2025-02-28')
        expect(moveDate(at, 'PageUp', {...monday, shift: true})).toBe('2023-02-28')
        // 2024-02-29 is a Thursday.
        expect(moveDate(at, 'Home', monday)).toBe('2024-02-26')
        expect(moveDate(at, 'End', monday)).toBe('2024-03-03')
        expect(moveDate(at, 'Home', {firstDayOfWeek: 0})).toBe('2024-02-25')
        expect(moveDate(at, 'Tab', monday)).toBe(null)
    })

    test('the first day of the week follows the locale', () => {
        expect(weekStart('nl-NL')).toBe(1)
        expect(weekStart('de-DE')).toBe(1)
        expect([0, 1]).toContain(weekStart('en-US'))
    })

    test('isIsoDate only accepts real dates', () => {
        expect(isIsoDate('2024-02-29')).toBe(true)
        expect(isIsoDate('2023-02-29')).toBe(false)
        expect(isIsoDate('2024-2-9')).toBe(false)
        expect(isIsoDate(null)).toBe(false)
    })
})

describe('FieldDate', () => {
    function mount(value: string | null, attrs: Record<string, unknown> = {}) {
        const model = signal<string | null>(value)
        const changes: Array<string | null> = []
        m.mount(root, {
            view: () => m(FieldDate, {label: 'Due', locale: 'nl-NL', model, onchange: (v) => changes.push(v), ...attrs}),
        })
        return {model, changes, input: () => find(root, byClass('m-input-native'))}
    }

    function type(input: any, value: string): void {
        input.value = value
        fire(input, 'input')
        fire(input, 'change')
    }

    test('shows the model in the locale’s format, with its pattern as placeholder', () => {
        const {input} = mount('2024-03-05')
        expect(input().value).toBe('05-03-2024')
        expect(input().getAttribute('placeholder')).toBe('dd-mm-yyyy')
        expect(find(root, byClass('m-date'))).not.toBe(null)
    })

    test('without a locale it follows the language of the page', () => {
        ;(globalThis as any).document = {documentElement: {lang: 'en-GB'}}
        try {
            expect(mount('2024-03-05', {locale: undefined}).input().value).toBe('05/03/2024')
        } finally {
            delete (globalThis as any).document
        }
    })

    test('typing a date writes it as ISO and shows it formatted', async () => {
        const {model, changes, input} = mount(null)
        type(input(), '5-3-24')
        expect(model.value).toBe('2024-03-05')
        expect(changes).toEqual(['2024-03-05'])
        await settle()
        expect(input().value).toBe('05-03-2024')
    })

    test('emptying the box writes null', async () => {
        const {model, input} = mount('2024-03-05')
        type(input(), '  ')
        expect(model.value).toBe(null)
        await settle()
        expect(input().value).toBe('')
    })

    test('text that isn’t a date stays, with the invalid message, and writes null', async () => {
        const {model, input} = mount('2024-03-05', {labels: {invalid: 'Geen geldige datum'}})
        type(input(), '31-2-2024')
        expect(model.value).toBe(null)
        await settle()
        expect(input().value).toBe('31-2-2024')
        expect(input().getAttribute('aria-invalid')).toBe('true')
        expect(text(find(root, byClass('m-field-note')))).toBe('Geen geldige datum')
    })

    test('a date outside min and max, or one isDateDisabled rejects, is invalid', async () => {
        const sunday = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay() === 0
        const {model, input} = mount(null, {min: '2024-01-01', max: '2024-12-31', isDateDisabled: sunday})
        type(input(), '31-12-2023')
        expect(model.value).toBe(null)
        await settle()
        expect(input().getAttribute('aria-invalid')).toBe('true')
        type(input(), '3-3-2024')
        expect(model.value).toBe(null)
        type(input(), '1-1-2025')
        expect(model.value).toBe(null)
        type(input(), '31-12-2024')
        expect(model.value).toBe('2024-12-31')
        await settle()
        expect(input().getAttribute('aria-invalid')).toBe(null)
    })

    test('an explicit error wins over the invalid message', async () => {
        const {input} = mount(null, {error: 'Server says no'})
        type(input(), 'nope')
        await settle()
        expect(text(find(root, byClass('m-field-note')))).toBe('Server says no')
    })

    test('a write from elsewhere replaces a draft', async () => {
        const {model, input} = mount(null)
        type(input(), 'nope')
        await settle()
        model.value = '2025-06-01'
        await settle()
        expect(input().value).toBe('01-06-2025')
        expect(input().getAttribute('aria-invalid')).toBe(null)
    })

    test('the calendar opens on the selected day, moves by keyboard and selects with Enter', async () => {
        const {model} = mount('2024-02-28', {firstDayOfWeek: 1})
        const button = find(root, byClass('m-button'))
        expect(button.getAttribute('aria-expanded')).toBe('false')
        expect(button.getAttribute('aria-label')).toBe('Choose date')
        expect(find(root, byClass('m-date-grid'))).toBe(null)

        fire(button, 'click')
        await settle()
        const grid = find(root, byClass('m-date-grid'))
        expect(grid.getAttribute('role')).toBe('grid')
        expect(button.getAttribute('aria-expanded')).toBe('true')
        const days = findAll(root, byClass('m-date-day'))
        expect(days.length).toBe(29)
        const focused = find(root, (el) => el.getAttribute?.('tabindex') === '0' || el.tabIndex === 0)
        expect(focused.getAttribute('data-date')).toBe('2024-02-28')
        expect($window.document.activeElement).toBe(focused)
        expect(focused.getAttribute('aria-selected')).toBe('true')
        expect(findAll(grid, byTag('th')).map((th: any) => th.getAttribute('aria-label'))[0]).toBe('maandag')

        key(grid, 'ArrowRight')
        key(grid, 'ArrowRight')
        await settle()
        const moved = $window.document.activeElement
        expect(moved.getAttribute('data-date')).toBe('2024-03-01')
        expect(text(find(root, byClass('m-date-heading')))).toBe('maart 2024')

        key(find(root, byClass('m-date-grid')), 'Enter')
        expect(model.value).toBe('2024-03-01')
        await settle()
        expect(find(root, byClass('m-date-grid'))).toBe(null)
        expect($window.document.activeElement).toBe(button)
        expect(button.getAttribute('aria-expanded')).toBe('false')
    })

    test('the calendar keeps focus within min and max, and won’t select a disabled day', async () => {
        const {model} = mount(null, {min: '2024-03-10', max: '2024-03-20', firstDayOfWeek: 1})
        fire(find(root, byClass('m-button')), 'click')
        await settle()
        expect($window.document.activeElement.getAttribute('data-date')).toBe('2024-03-20')
        key(find(root, byClass('m-date-grid')), 'PageDown')
        await settle()
        expect($window.document.activeElement.getAttribute('data-date')).toBe('2024-03-20')
        const early = find(root, (el) => el.getAttribute?.('data-date') === '2024-03-09')
        expect(early.getAttribute('aria-disabled')).toBe('true')
        fire(early, 'click')
        expect(model.value).toBe(null)
        // Previous and next month are both out of range.
        const nav = findAll(find(root, byClass('m-date-head')), byClass('m-button'))
        expect(nav.map((b: any) => b.getAttribute('disabled') != null)).toEqual([true, true, true, true])
    })

    test('Escape closes the calendar and returns focus to the button', async () => {
        mount('2024-02-28')
        const button = find(root, byClass('m-button'))
        fire(button, 'click')
        await settle()
        // The mock doesn't bubble: dispatch where the handler sits.
        key(find(root, byClass('m-date-panel')), 'Escape')
        await settle()
        expect(find(root, byClass('m-date-grid'))).toBe(null)
        expect($window.document.activeElement).toBe(button)
    })
})
