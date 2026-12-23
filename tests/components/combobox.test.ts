import {describe, test, expect, beforeEach} from 'bun:test'

import m, {signal} from '../../src/index'
import {FieldCombobox, FieldMultiSelect} from '../../src/components/combobox'
import domMock from '../helpers/dom_mock'

import type {ComboboxOption} from '../../src/components/combobox'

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

function findAll(node: any, match: (el: any) => boolean, out: any[] = []): any[] {
    if (node.nodeType === 1 && match(node)) out.push(node)
    for (const child of node.childNodes ?? []) findAll(child, match, out)
    return out
}

const byClass = (name: string) => (el: any) => (el.className ?? '').split(' ').includes(name)
const byTag = (tag: string) => (el: any) => el.nodeName === tag.toUpperCase()
const byRole = (role: string) => (el: any) => el.getAttribute('role') === role

function fire(el: any, type: string): void {
    const event = $window.document.createEvent('HTMLEvents')
    event.initEvent(type, true, true)
    el.dispatchEvent(event)
}

function key(el: any, name: string): any {
    const event = $window.document.createEvent('KeyboardEvent')
    event.initEvent('keydown', true, true)
    event.key = name
    el.dispatchEvent(event)
    return event
}

async function settle(): Promise<void> {
    await m.nextTick()
    await new Promise((resolve) => setTimeout(resolve, 40))
}

function text(node: any): string {
    if (node.nodeType === 3) return node.nodeValue
    return (node.childNodes ?? []).map(text).join('')
}

const input = () => find(root, byTag('input'))
const options = () => findAll(root, byRole('option'))
const labels = () => options().map((el: any) => text(find(el, byClass('m-combobox-label'))))

async function type(value: string): Promise<void> {
    const el = input()
    el.value = value
    fire(el, 'input')
    await settle()
}

const CITIES = ['Amsterdam', 'Zürich', 'Zagreb', 'São Paulo']

describe('FieldCombobox', () => {
    test('filters on the label ignoring case and accents', async () => {
        m.mount(root, {view: () => m(FieldCombobox<string>, {model: signal<string | null>(null), options: CITIES})})
        expect(options()).toEqual([])
        await type('ZUR')
        expect(labels()).toEqual(['Zürich'])
        await type('sao')
        expect(labels()).toEqual(['São Paulo'])
        await type('xyz')
        expect(labels()).toEqual([])
        expect(text(find(root, byClass('m-combobox-status')))).toBe('No results')
    })

    test('renders a description and links the input to the list', async () => {
        const opts: ComboboxOption<number>[] = [{value: 1, label: 'One', description: 'The first'}]
        m.mount(root, {view: () => m(FieldCombobox<number>, {model: signal<number | null>(null), options: opts, label: 'N'})})
        await type('o')
        const el = input()
        const list = find(root, byRole('listbox'))
        expect(el.getAttribute('role')).toBe('combobox')
        expect(el.getAttribute('aria-expanded')).toBe('true')
        expect(el.getAttribute('aria-controls')).toBe(list.getAttribute('id'))
        expect(text(find(root, byClass('m-combobox-description')))).toBe('The first')
        // Typing makes the first match active, so Enter picks it.
        expect(el.getAttribute('aria-activedescendant')).toBe(options()[0].getAttribute('id'))
    })

    test('arrow keys open and move through the list, wrapping, and Enter writes the model', async () => {
        const model = signal<string | null>(null)
        m.mount(root, {view: () => m(FieldCombobox<string>, {model, options: CITIES})})
        const el = input()
        key(el, 'ArrowDown')
        await settle()
        expect(labels()).toEqual(CITIES)
        const active = () => options().findIndex((o: any) => o.getAttribute('data-active') === '')
        expect(active()).toBe(0)

        key(el, 'ArrowUp')
        await settle()
        expect(active()).toBe(3)
        key(el, 'ArrowDown')
        key(el, 'ArrowDown')
        await settle()
        expect(active()).toBe(1)
        key(el, 'End')
        await settle()
        expect(active()).toBe(3)
        key(el, 'Home')
        await settle()
        expect(active()).toBe(0)
        key(el, 'ArrowDown')

        const enter = key(el, 'Enter')
        expect(enter.defaultPrevented).toBe(true)
        expect(model.value).toBe('Zürich')
        await settle()
        expect(options()).toEqual([])
        expect(input().value).toBe('Zürich')
        expect(input().getAttribute('aria-expanded')).toBe('false')
    })

    test('Escape closes the list, a second puts the selected label back', async () => {
        const model = signal<string | null>('Zagreb')
        m.mount(root, {view: () => m(FieldCombobox<string>, {model, options: CITIES})})
        expect(input().value).toBe('Zagreb')
        await type('am')
        expect(labels()).toEqual(['Amsterdam'])
        key(input(), 'Escape')
        await settle()
        expect(options()).toEqual([])
        expect(input().value).toBe('am')
        const second = key(input(), 'Escape')
        await settle()
        expect(second.defaultPrevented).toBe(true)
        expect(input().value).toBe('Zagreb')
        expect(model.value).toBe('Zagreb')
    })

    test('Tab and blur select nothing and restore the label', async () => {
        const model = signal<string | null>('Zagreb')
        m.mount(root, {view: () => m(FieldCombobox<string>, {model, options: CITIES})})
        await type('nothing like it')
        key(input(), 'Tab')
        fire(input(), 'blur')
        await settle()
        expect(model.value).toBe('Zagreb')
        expect(input().value).toBe('Zagreb')
        expect(options()).toEqual([])
    })

    test('clicking an option selects it', async () => {
        const model = signal<string | null>(null)
        m.mount(root, {view: () => m(FieldCombobox<string>, {model, options: CITIES})})
        await type('a')
        expect(labels()).toEqual(['Amsterdam', 'Zagreb', 'São Paulo'])
        fire(options()[1], 'click')
        expect(model.value).toBe('Zagreb')
    })

    test('clearable adds a button that writes null', async () => {
        const model = signal<string | null>('Zagreb')
        const seen: Array<string | null> = []
        m.mount(root, {
            view: () => m(FieldCombobox<string>, {model, options: CITIES, clearable: true, onchange: (v) => seen.push(v)}),
        })
        const clear = find(root, byClass('m-combobox-clear'))
        expect(clear.getAttribute('aria-label')).toBe('Clear')
        fire(clear, 'click')
        expect(model.value).toBe(null)
        expect(seen).toEqual([null])
        await settle()
        expect(find(root, byClass('m-combobox-clear'))).toBe(null)
        expect(input().value).toBe('')
    })

    test('disabled options are skipped and cannot be chosen', async () => {
        const model = signal<number | null>(null)
        const opts = [
            {value: 1, label: 'One', disabled: true},
            {value: 2, label: 'Two'},
        ]
        m.mount(root, {view: () => m(FieldCombobox<number>, {model, options: opts})})
        key(input(), 'ArrowDown')
        await settle()
        expect(options()[0].getAttribute('aria-disabled')).toBe('true')
        expect(options()[1].getAttribute('data-active')).toBe('')
        fire(options()[0], 'click')
        expect(model.value).toBe(null)
    })

    test('caps the list and says to refine', async () => {
        const many = Array.from({length: 150}, (_, i) => `Item ${i}`)
        m.mount(root, {
            view: () => m(FieldCombobox<string>, {model: signal<string | null>(null), options: many, refineText: 'Type more'}),
        })
        await type('item')
        expect(options().length).toBe(100)
        expect(text(find(root, byClass('m-combobox-status')))).toBe('Type more')
    })
})

/** A promise to settle by hand, per query, in any order. */
function controllable() {
    const calls: Array<{query: string; resolve: (options: ComboboxOption<number>[]) => void}> = []
    const search = (query: string) =>
        new Promise<ReadonlyArray<ComboboxOption<number>>>((resolve) => {
            calls.push({query, resolve})
        })
    return {calls, search}
}

describe('search', () => {
    test('ignores a response to an earlier query', async () => {
        const {calls, search} = controllable()
        const model = signal<number | null>(null)
        m.mount(root, {view: () => m(FieldCombobox<number>, {model, search, debounce: 0})})
        await type('a')
        await type('ab')
        expect(calls.map((c) => c.query)).toEqual(['a', 'ab'])
        expect(find(root, byClass('m-spinner'))).not.toBe(null)

        calls[1]!.resolve([{value: 2, label: 'ab result'}])
        await settle()
        calls[0]!.resolve([{value: 1, label: 'a result'}])
        await settle()
        expect(labels()).toEqual(['ab result'])
        expect(find(root, byClass('m-spinner'))).toBe(null)
    })

    test('a pending keystroke cancels the call for the one before it', async () => {
        const {calls, search} = controllable()
        m.mount(root, {view: () => m(FieldCombobox<number>, {model: signal<number | null>(null), search, debounce: 20})})
        const el = input()
        el.value = 'a'
        fire(el, 'input')
        el.value = 'ab'
        fire(el, 'input')
        await settle()
        expect(calls.map((c) => c.query)).toEqual(['ab'])
    })

    test('waits for minChars and shows labelFor for a selection not among the results', async () => {
        const {calls, search} = controllable()
        const model = signal<number | null>(7)
        m.mount(root, {
            view: () => m(FieldCombobox<number>, {model, search, debounce: 0, labelFor: (v) => `#${v}`, minChars: 2}),
        })
        expect(input().value).toBe('#7')
        await type('a')
        expect(calls).toEqual([])
        expect(input().getAttribute('aria-expanded')).toBe('false')
        await type('ab')
        calls[0]!.resolve([{value: 3, label: 'Three'}])
        await settle()
        key(input(), 'Enter')
        expect(model.value).toBe(3)
        await settle()
        expect(input().value).toBe('Three')
    })
})

describe('FieldMultiSelect', () => {
    test('Enter toggles the active option and keeps the list open', async () => {
        const model = signal<string[]>([])
        m.mount(root, {view: () => m(FieldMultiSelect<string>, {model, options: CITIES})})
        const before = model.value
        await type('z')
        expect(labels()).toEqual(['Zürich', 'Zagreb'])
        key(input(), 'ArrowDown')
        key(input(), 'Enter')
        expect(model.value).toEqual(['Zagreb'])
        expect(model.value).not.toBe(before)
        await settle()
        expect(labels()).toEqual(['Zürich', 'Zagreb'])
        expect(find(root, byRole('listbox')).getAttribute('aria-multiselectable')).toBe('true')
        expect(options().map((o: any) => o.getAttribute('aria-selected'))).toEqual(['false', 'true'])
        expect(find(options()[1], byClass('m-icon'))).not.toBe(null)
        expect(text(find(root, byClass('m-tag')))).toBe('Zagreb')

        key(input(), 'Enter')
        expect(model.value).toEqual([])
    })

    test('a summary stands in for the chips, and Backspace leaves the choice it cannot show', async () => {
        const model = signal(['Amsterdam', 'Zagreb'])
        const summary = (values: readonly string[]) => `${values.length} selected`
        m.mount(root, {view: () => m(FieldMultiSelect<string>, {model, options: CITIES, placeholder: 'Pick', summary})})
        expect(find(root, byClass('m-tag'))).toBe(null)
        expect(input().getAttribute('placeholder')).toBe('2 selected')
        key(input(), 'Backspace')
        expect(model.value).toEqual(['Amsterdam', 'Zagreb'])
        model.value = []
        await settle()
        expect(input().getAttribute('placeholder')).toBe('Pick')
    })

    test('Backspace in an empty input removes the last chip, and a chip button removes its own', async () => {
        const model = signal(['Amsterdam', 'Zürich', 'Zagreb'])
        m.mount(root, {view: () => m(FieldMultiSelect<string>, {model, options: CITIES})})
        key(input(), 'Backspace')
        expect(model.value).toEqual(['Amsterdam', 'Zürich'])
        await settle()
        const [first] = findAll(root, byClass('m-tag-remove'))
        expect(first.getAttribute('aria-label')).toBe('Remove Amsterdam')
        fire(first, 'click')
        expect(model.value).toEqual(['Zürich'])

        await type('a')
        key(input(), 'Backspace')
        expect(model.value).toEqual(['Zürich'])
    })

    test('max disables the options not yet chosen', async () => {
        const model = signal(['Amsterdam'])
        m.mount(root, {view: () => m(FieldMultiSelect<string>, {model, options: CITIES, max: 1})})
        key(input(), 'ArrowDown')
        await settle()
        expect(options().map((o: any) => o.getAttribute('aria-disabled'))).toEqual([null, 'true', 'true', 'true'])
        fire(options()[1], 'click')
        expect(model.value).toEqual(['Amsterdam'])
        fire(options()[0], 'click')
        expect(model.value).toEqual([])
    })
})
