import {describe, test, expect, beforeEach} from 'bun:test'

import m, {signal} from '../../src/index'
import {FieldCurrency, currencyFormat, formatAmount, parseAmount} from '../../src/components/currency'
import domMock from '../helpers/dom_mock'

let $window: any
let root: any

beforeEach(() => {
    $window = domMock()
    root = $window.document.createElement('div')
    ;(globalThis as any).window = $window
})

function find(node: any, match: (el: any) => boolean): any {
    if (node.nodeType === 1 && match(node)) return node
    for (const child of node.childNodes ?? []) {
        const hit = find(child, match)
        if (hit) return hit
    }
    return null
}

const byClass = (name: string) => (el: any) => (el.className ?? '').split(' ').includes(name)
const byTag = (tag: string) => (el: any) => el.nodeName === tag.toUpperCase()

function fire(el: any, type: string): void {
    const event = $window.document.createEvent('HTMLEvents')
    event.initEvent(type, true, true)
    el.dispatchEvent(event)
}

function findAll(node: any, match: (el: any) => boolean, out: any[] = []): any[] {
    if (node.nodeType === 1 && match(node)) out.push(node)
    for (const child of node.childNodes ?? []) findAll(child, match, out)
    return out
}

function press(el: any, key: string): void {
    const event = $window.document.createEvent('HTMLEvents')
    event.initEvent('keydown', true, true)
    event.key = key
    el.dispatchEvent(event)
}

function text(node: any): string {
    if (node.nodeType === 3) return node.nodeValue
    return (node.childNodes ?? []).map(text).join('')
}

describe('currencyFormat', () => {
    test('reads the symbol, its side and the separators from the locale', () => {
        expect(currencyFormat('EUR', 'nl-NL')).toMatchObject({symbol: '€', symbolFirst: true, decimal: ',', group: '.'})
        expect(currencyFormat('EUR', 'de-DE')).toMatchObject({symbol: '€', symbolFirst: false, decimal: ','})
        expect(currencyFormat('USD', 'en-US')).toMatchObject({symbol: '$', symbolFirst: true, decimal: '.', group: ','})
        expect(currencyFormat('CHF', 'de-CH')).toMatchObject({symbol: 'CHF', decimal: '.'})
    })

    test('takes the decimals from the currency', () => {
        expect(currencyFormat('EUR', 'nl-NL').fractionDigits).toBe(2)
        expect(currencyFormat('JPY', 'ja-JP').fractionDigits).toBe(0)
    })
})

describe('parseAmount', () => {
    test('nl-NL EUR', () => {
        const f = currencyFormat('EUR', 'nl-NL')
        expect(parseAmount('1.234,56', f)).toBe(1234.56)
        expect(parseAmount('€ 1.234,56', f)).toBe(1234.56)
        expect(parseAmount('12,5', f)).toBe(12.5)
        // A dot that can't be grouping is a decimal point.
        expect(parseAmount('12.5', f)).toBe(12.5)
        expect(parseAmount('1.234', f)).toBe(1234)
        expect(parseAmount('1.234.567', f)).toBe(1234567)
        expect(parseAmount('-1.234,5', f)).toBe(-1234.5)
    })

    test('en-US USD', () => {
        const f = currencyFormat('USD', 'en-US')
        expect(parseAmount('$1,234.56', f)).toBe(1234.56)
        expect(parseAmount('1,234', f)).toBe(1234)
        expect(parseAmount('12,5', f)).toBe(12.5)
        // The locale's own decimal point wins when it could be either.
        expect(parseAmount('1.234', f)).toBe(1.23)
        expect(parseAmount('1.234,5', f)).toBe(1234.5)
    })

    test('de-CH CHF', () => {
        const f = currencyFormat('CHF', 'de-CH')
        expect(parseAmount(`1${f.group}234.50`, f)).toBe(1234.5)
        expect(parseAmount("1'234.50", f)).toBe(1234.5)
        expect(parseAmount('1’234.50', f)).toBe(1234.5)
        expect(parseAmount('CHF 12,5', f)).toBe(12.5)
    })

    test('ja-JP JPY has no decimals', () => {
        const f = currencyFormat('JPY', 'ja-JP')
        expect(parseAmount('1,234', f)).toBe(1234)
        expect(parseAmount('￥1,234', f)).toBe(1234)
        expect(parseAmount('1234.6', f)).toBe(1235)
    })

    test('empty is null, nonsense is NaN, and rounding is on the digits', () => {
        const f = currencyFormat('EUR', 'nl-NL')
        expect(parseAmount('  ', f)).toBe(null)
        expect(parseAmount('abc', f)).toBeNaN()
        expect(parseAmount('1,2,3', f)).toBeNaN()
        expect(parseAmount('1,005', f)).toBe(1.01)
        expect(Object.is(parseAmount('-0', f), 0)).toBe(true)
    })
})

describe('formatAmount', () => {
    test('groups only when asked, without the symbol', () => {
        expect(formatAmount(1234.5, 'EUR', 'nl-NL', true)).toBe('1.234,50')
        expect(formatAmount(1234.5, 'EUR', 'nl-NL', false)).toBe('1234,50')
        expect(formatAmount(1234.5, 'JPY', 'ja-JP', true)).toBe('1,235')
        expect(formatAmount(-5, 'USD', 'en-US', true)).toBe('-5.00')
    })
})

describe('FieldCurrency', () => {
    test('shows the symbol on the locale side, grouped when idle and plain while editing', () => {
        const model = signal<number | null>(1234.5)
        m.mount(root, {view: () => m(FieldCurrency, {model, currency: 'EUR', locale: 'de-DE'})})
        const box = find(root, byClass('m-input'))
        const input = find(root, byTag('input'))
        const last = box.childNodes[box.childNodes.length - 1]
        expect(last.nodeName).toBe('SPAN')
        expect(text(last)).toBe('€')
        expect(input.getAttribute('inputmode')).toBe('decimal')
        expect(input.value).toBe('1.234,50')

        fire(input, 'focus')
        m.redraw.sync()
        expect(input.value).toBe('1234,50')

        input.value = '99,9'
        fire(input, 'input')
        expect(model.value).toBe(99.9)

        fire(input, 'blur')
        m.redraw.sync()
        expect(input.value).toBe('99,90')
    })

    test('clamps to min and max on change, and writes null for an empty box', () => {
        const model = signal<number | null>(null)
        m.mount(root, {view: () => m(FieldCurrency, {model, currency: 'USD', locale: 'en-US', min: 0, max: 100})})
        const input = find(root, byTag('input'))
        fire(input, 'focus')
        input.value = '250'
        fire(input, 'input')
        expect(model.value).toBe(250)
        fire(input, 'change')
        expect(model.value).toBe(100)

        input.value = ''
        fire(input, 'input')
        expect(model.value).toBe(null)
    })

    test('steps by `step` with the buttons and the arrow keys, within min and max, on the decimals', () => {
        const model = signal<number | null>(9.9)
        m.mount(root, {view: () => m(FieldCurrency, {model, currency: 'EUR', locale: 'nl-NL', max: 10.5, min: 0, step: 0.2})})
        const buttons = findAll(root, byTag('button'))
        expect(buttons.map((b: any) => b.getAttribute('aria-label'))).toEqual(['Decrease', 'Increase'])

        fire(buttons[1], 'click')
        expect(model.value).toBe(10.1)
        const input = find(root, byTag('input'))
        press(input, 'ArrowUp')
        press(input, 'ArrowUp')
        expect(model.value).toBe(10.5)
        press(input, 'ArrowDown')
        expect(model.value).toBe(10.3)
    })

    test('has no step buttons and ignores the arrow keys without a step', () => {
        const model = signal<number | null>(5)
        m.mount(root, {view: () => m(FieldCurrency, {model, currency: 'EUR', locale: 'nl-NL'})})
        expect(findAll(root, byTag('button')).length).toBe(0)
        press(find(root, byTag('input')), 'ArrowUp')
        expect(model.value).toBe(5)
    })
})
