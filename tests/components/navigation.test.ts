import {describe, test, expect, beforeEach} from 'bun:test'

import m, {signal} from '../../src/index'
import {Breadcrumbs, visibleCrumbs} from '../../src/components/breadcrumbs'
import {Pagination, pageRange} from '../../src/components/pagination'
import {NavItem} from '../../src/components/shell'
import {Stepper, stepStates} from '../../src/components/stepper'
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

function text(node: any): string {
    if (node.nodeType === 3) return node.nodeValue
    return (node.childNodes ?? []).map(text).join('')
}

type Key = 'cart' | 'address' | 'payment' | 'done'
const steps: Array<{key: Key; label: string}> = [
    {key: 'cart', label: 'Cart'},
    {key: 'address', label: 'Address'},
    {key: 'payment', label: 'Payment'},
    {key: 'done', label: 'Done'},
]

describe('Stepper', () => {
    test('every step before the current one is complete by default', () => {
        expect(stepStates(steps, 'payment')).toEqual(['complete', 'complete', 'current', 'upcoming'])
    })

    test('an explicit completed list wins, but never over the current step', () => {
        expect(stepStates(steps, 'address', ['cart', 'address', 'payment'])).toEqual([
            'complete',
            'current',
            'complete',
            'upcoming',
        ])
    })

    test('marks the current step and checks the completed ones', () => {
        m.mount(root, {view: () => m(Stepper<Key>, {model: signal<Key>('payment'), steps})})
        const items = findAll(root, byTag('li'))
        expect(items.map((li) => li.getAttribute('aria-current'))).toEqual([null, null, 'step', null])
        expect(find(items[0], (el) => el.nodeName === 'svg' || el.nodeName === 'SVG')).not.toBe(null)
        expect(text(find(items[3], byClass('m-stepper-marker')))).toBe('4')
        expect(find(root, byTag('button'))).toBe(null)
    })

    test('an icon takes the place of the number and stays on a completed step', () => {
        const drawn = [
            {key: 'cart', label: 'Cart', icon: 'edit'},
            {key: 'address', label: 'Address', icon: 'copy'},
        ] as const
        m.mount(root, {view: () => m(Stepper<'cart' | 'address'>, {model: signal<'cart' | 'address'>('address'), steps: drawn})})
        const icons = findAll(root, (el) => el.nodeName.toLowerCase() === 'svg')
        expect(icons.map((icon) => icon.getAttribute('data-icon'))).toEqual(['edit', 'copy'])
    })

    test('clickable makes completed steps buttons that write the model', () => {
        const model = signal<Key>('payment')
        m.mount(root, {
            view: () =>
                m(Stepper<Key>, {
                    clickable: true,
                    model,
                    steps: [steps[0]!, {key: 'address', label: 'Address', disabled: true}, steps[2]!, steps[3]!],
                }),
        })
        const buttons = findAll(root, byTag('button'))
        expect(buttons.length).toBe(1)
        fire(buttons[0], 'click')
        expect(model.value).toBe('cart')
    })
})

describe('pageRange', () => {
    test('shows every page when they fit', () => {
        expect(pageRange(1, 1)).toEqual([1])
        expect(pageRange(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
    })

    test('puts a gap on the far side near either end', () => {
        expect(pageRange(1, 20)).toEqual([1, 2, 3, 4, 5, 'gap-end', 20])
        expect(pageRange(4, 20)).toEqual([1, 2, 3, 4, 5, 'gap-end', 20])
        expect(pageRange(20, 20)).toEqual([1, 'gap-start', 16, 17, 18, 19, 20])
        expect(pageRange(17, 20)).toEqual([1, 'gap-start', 16, 17, 18, 19, 20])
    })

    test('puts gaps on both sides in the middle, keeping the count', () => {
        expect(pageRange(10, 20)).toEqual([1, 'gap-start', 9, 10, 11, 'gap-end', 20])
        expect(pageRange(5, 20)).toEqual([1, 'gap-start', 4, 5, 6, 'gap-end', 20])
        expect(pageRange(10, 20, 2)).toEqual([1, 'gap-start', 8, 9, 10, 11, 12, 'gap-end', 20])
        expect(pageRange(10, 20, 0)).toEqual([1, 'gap-start', 10, 'gap-end', 20])
    })

    test('a gap never stands for a single page', () => {
        for (let current = 1; current <= 9; current++) {
            const range = pageRange(current, 9)
            expect(range.length).toBe(7)
            const pages = range.filter((p) => typeof p === 'number')
            for (let i = 1; i < range.length - 1; i++) {
                if (typeof range[i] !== 'number') expect(range[i + 1] as number).toBeGreaterThan((range[i - 1] as number) + 2)
            }
            expect(pages).toContain(current)
        }
    })
})

describe('Pagination', () => {
    test('marks the current page and disables previous on the first', () => {
        const model = signal(1)
        m.mount(root, {view: () => m(Pagination, {model, pages: 10})})
        const current = find(root, (el) => el.getAttribute?.('aria-current') === 'page')
        expect(text(current)).toBe('1')
        expect(current.getAttribute('aria-label')).toBe('Page 1')
        const previous = findAll(root, byClass('m-button')).find((b) => b.getAttribute('aria-label') === 'Previous page')
        expect(previous.disabled || previous.getAttribute('disabled') != null).toBe(true)
        expect(find(root, byTag('nav')).getAttribute('aria-label')).toBe('Pagination')
    })

    test('page buttons and next write the model', () => {
        const model = signal(1)
        m.mount(root, {view: () => m(Pagination, {model, pages: 10, labels: {page: (n: number) => `Pagina ${n}`}})})
        const five = findAll(root, byClass('m-pagination-page')).find((b) => b.getAttribute('aria-label') === 'Pagina 5')
        fire(five, 'click')
        expect(model.value).toBe(5)
        m.redraw.sync()
        const next = findAll(root, byClass('m-button')).find((b) => b.getAttribute('aria-label') === 'Next page')
        fire(next, 'click')
        expect(model.value).toBe(6)
        m.redraw.sync()
        expect(findAll(root, byClass('m-pagination-gap')).length).toBe(2)
    })
})

describe('Breadcrumbs', () => {
    const items = ['Home', 'Library', 'Books', 'Fiction', 'Novel'].map((label, i) => ({label, href: `/${i}`}))

    test('collapses the middle past max, keeping the first and the last ones', () => {
        expect(visibleCrumbs(5)).toEqual([0, 1, 2, 3, 4])
        expect(visibleCrumbs(5, 5)).toEqual([0, 1, 2, 3, 4])
        expect(visibleCrumbs(5, 3)).toEqual([0, 'more', 3, 4])
        expect(visibleCrumbs(6, 2)).toEqual([0, 'more', 5])
        // Hiding one item behind "…" saves nothing.
        expect(visibleCrumbs(5, 4)).toEqual([0, 1, 2, 3, 4])
    })

    test('the last item is the current page and not a link; the others are', () => {
        m.mount(root, {view: () => m(Breadcrumbs, {items})})
        expect(find(root, byTag('nav')).getAttribute('aria-label')).toBe('Breadcrumb')
        expect(findAll(root, byTag('a')).length).toBe(4)
        const current = find(root, byClass('m-breadcrumbs-current'))
        expect(current.getAttribute('aria-current')).toBe('page')
        expect(text(current)).toBe('Novel')
        // A separator between each pair, hidden from assistive tech.
        const separators = findAll(root, byClass('m-breadcrumbs-separator'))
        expect(separators.length).toBe(4)
        expect(find(separators[0], (el) => el.getAttribute?.('aria-hidden') === 'true')).not.toBe(null)
    })

    test('an item with a press and no href is a button', () => {
        let pressed = 0
        const path = [
            {label: 'Root', onclick: () => pressed++},
            {label: 'Folder', onclick: () => pressed++},
        ]
        m.mount(root, {view: () => m(Breadcrumbs, {items: path})})
        const buttons = findAll(root, byTag('button'))
        expect(buttons.map(text)).toEqual(['Root'])
        fire(buttons[0], 'click')
        expect(pressed).toBe(1)
    })

    test('the "…" button expands the collapsed items', () => {
        m.mount(root, {view: () => m(Breadcrumbs, {items, max: 3})})
        expect(findAll(root, byTag('li')).map(text)).toEqual(['Home', '…', 'Fiction', 'Novel'])
        fire(find(root, byClass('m-breadcrumbs-more')), 'click')
        m.redraw.sync()
        expect(findAll(root, byTag('li')).map(text)).toEqual(['Home', 'Library', 'Books', 'Fiction', 'Novel'])
        expect($window.document.activeElement.nodeName).toBe('A')
        expect(text($window.document.activeElement)).toBe('Library')
    })
})

describe('NavItem', () => {
    test('a route path routes inside the app; a fragment and a URL are left to the browser', () => {
        const routed: string[] = []
        const Link = m.route.Link
        ;(m.route as any).Link = {
            view: ({attrs, children}: any) => {
                routed.push(attrs.href)
                return m('a', attrs, children)
            },
        }
        try {
            m.mount(root, {
                view: () =>
                    ['/orders', '#top', 'https://example.com'].map((href) =>
                        m(NavItem, {active: href === '/orders', href}, href),
                    ),
            })
        } finally {
            ;(m.route as any).Link = Link
        }
        expect(routed).toEqual(['/orders'])
        expect(findAll(root, byTag('a')).map((el) => el.getAttribute('aria-current'))).toEqual(['page', null, null])
    })
})
