import {describe, expect, test} from 'bun:test'

import m from '../../src/server'
import {BarChart, LineChart, Sparkline, StatTile} from '../../src/charts'
import {niceScale, position} from '../../src/charts/scale'
import {runWithContext} from '../../src/ssr/context'

import type {Vnode} from '../../src/render/vnode'
import domMock from '../helpers/dom_mock'
import mBrowser from '../../src/index'

function render(vnode: Vnode): Promise<string> {
    return runWithContext({stateRegistry: new Map()}, async () => (await m.renderToString(vnode)).html)
}

const months = {categories: ['Jan', 'Feb', 'Mar'], series: [{name: 'This year', values: [10, 20, 40]}]}

describe('niceScale', () => {
    test('has round ticks around the values', () => {
        expect(niceScale([3, 87]).ticks).toEqual([0, 25, 50, 75, 100])
        expect(niceScale([0.12, 0.31]).ticks).toEqual([0, 0.1, 0.2, 0.3, 0.4])
    })

    test('has zero on it for negative values too', () => {
        const scale = niceScale([-30, 80])
        expect(scale.ticks).toContain(0)
        expect(scale.min).toBeLessThanOrEqual(-30)
        expect(scale.max).toBeGreaterThanOrEqual(80)
    })

    test('can leave zero out', () => {
        expect(niceScale([101, 104], false).min).toBeGreaterThan(90)
    })

    test('has a range without values, with only zeros and with one value', () => {
        for (const values of [[], [0, 0], [5], [-5]]) {
            const scale = niceScale(values)
            expect(scale.max).toBeGreaterThan(scale.min)
            expect(Number.isFinite(position(scale, 0))).toBe(true)
        }
    })
})

describe('BarChart', () => {
    test('writes the value of a single series at its bar, and has no legend', async () => {
        const html = await render(m(BarChart, {...months, format: (value: number) => `${value} cases`, title: 'Sales'}))
        expect(html).toContain('40 cases')
        expect(html).not.toContain('m-chart-legend')
    })

    test('has a legend with more series, in the order of the colours', async () => {
        const series = [...months.series, {name: 'Last year', values: [5, 5, 5]}]
        const html = await render(m(BarChart, {...months, series}))
        expect(html).toContain('var(--m-chart-2)')
        expect(html.indexOf('This year')).toBeLessThan(html.indexOf('Last year'))
    })

    test('stacks onto a scale for the totals', async () => {
        const series = [
            {name: 'A', values: [60, 10]},
            {name: 'B', values: [40, 10]},
        ]
        const html = await render(m(BarChart, {categories: ['x', 'y'], direction: 'vertical', series, stacked: true}))
        expect(html).toContain('bottom: 60%; height: 40%')
    })

    test('a name from data is text', async () => {
        const html = await render(m(BarChart, {categories: ['<img src=x>'], series: [{name: 'A', values: [1]}]}))
        expect(html).not.toContain('<img')
    })
})

describe('LineChart', () => {
    test('a missing value is a gap in the line', async () => {
        const html = await render(
            m(LineChart, {categories: ['1', '2', '3', '4'], series: [{name: 'A', values: [1, 2, null, 4]}]}),
        )
        const path = /d="([^"]+)"/.exec(html)?.[1] ?? ''
        expect(path.match(/M/g)).toHaveLength(2)
    })

    test('names the lines at their ends only when those are apart', async () => {
        const lines = (last: number) =>
            render(
                m(LineChart, {
                    categories: ['1', '2'],
                    series: [
                        {name: 'A', values: [0, 100]},
                        {name: 'B', values: [0, last]},
                    ],
                }),
            )
        expect(await lines(20)).toContain('m-chart-end-labels')
        expect(await lines(98)).not.toContain('m-chart-end-labels')
    })

    test('values far from zero get their own range, unless the scale is asked to start at zero', async () => {
        const chart = (fromZero?: boolean) =>
            render(m(LineChart, {categories: ['1', '2'], fromZero, series: [{name: 'A', values: [40, 48]}]}))
        expect(await chart()).not.toContain('<span style="bottom: 0%">0</span>')
        expect(await chart(true)).toContain('<span style="bottom: 0%">0</span>')
    })

    test('renders without values', async () => {
        expect(await render(m(LineChart, {categories: ['1'], series: [{name: 'A', values: [null]}]}))).not.toContain('NaN')
    })
})

describe('reading out a category', () => {
    function find(node: any, matches: (node: any) => boolean): any[] {
        const found = matches(node) ? [node] : []
        return found.concat(...Array.from(node.childNodes ?? [], (child) => find(child, matches)))
    }

    function fire($window: any, node: any, kind: string): void {
        const event = $window.document.createEvent('Events')
        event.initEvent(kind, false, true)
        node.dispatchEvent(event)
    }

    test('tells which one, once per change, and none when the pointer leaves', () => {
        const $window = domMock()
        const root = $window.document.createElement('div') as unknown as Element
        const read: (number | null)[] = []
        mBrowser.mount(root, {view: () => mBrowser(LineChart, {...months, onactive: (index) => read.push(index)})})
        const bands = find(root, (node) => String(node.className).split(' ').includes('m-chart-band'))
        const [group] = find(root, (node) => node.getAttribute?.('role') === 'group')
        fire($window, bands[1], 'pointerenter')
        fire($window, bands[1], 'pointerenter')
        fire($window, bands[2], 'pointerenter')
        fire($window, group, 'pointerleave')
        expect(read).toEqual([1, 2, null])
        mBrowser.mount(root, null)
    })
})

describe('the names along the axis', () => {
    const chart = (count: number) => {
        const categories = Array.from({length: count}, (_, index) => `C${index}`)
        return render(m(LineChart, {categories, series: [{name: 'A', values: categories.map((_, index) => index)}]}))
    }

    test('some can go in a narrow chart when there are many, and none when there are few', async () => {
        expect(await chart(12)).toContain('m-chart-category-half')
        expect(await chart(4)).not.toContain('m-chart-category-half')
    })

    test('a line of one value starts at zero', async () => {
        const html = await render(m(LineChart, {categories: ['Dec'], series: [{name: 'A', values: [47]}]}))
        expect(html).toContain('<span style="bottom: 0%">0</span>')
    })
})

describe('StatTile', () => {
    test('only colours a difference that the caller judged', async () => {
        const tile = (isGood?: boolean) =>
            render(m(StatTile, {delta: {direction: 'up', isGood, text: '+12% on last year'}, label: 'Turnover', value: '€ 1.2M'}))
        expect(await tile()).not.toContain('m-stat-good')
        expect(await tile(true)).toContain('m-stat-good')
        expect(await tile(false)).toContain('m-stat-bad')
    })
})

describe('Sparkline', () => {
    test('draws a line per series, the others as what the first is compared with', async () => {
        const html = await render(
            m(Sparkline, {
                label: 'Turnover this month against last month',
                series: [
                    {name: 'This month', values: [1, 3]},
                    {name: 'Last month', values: [2, 2, 4]},
                ],
            }),
        )
        expect(html).toContain('aria-label="Turnover this month against last month"')
        // A line per series and the mark where the first is now.
        expect(html.match(/<path/g)?.length).toBe(3)
        expect(html).toContain('m-sparkline-compared')
    })

    test('spans the length it is given, so a series still filling up ends early', async () => {
        const html = await render(m(Sparkline, {label: 'So far', length: 5, series: [{name: 'Now', values: [0, 4]}]}))
        expect(html).toContain('d="M0,100L25,0"')
    })

    test('breaks the line where a value is missing', async () => {
        const html = await render(m(Sparkline, {label: 'Gap', series: [{name: 'Now', values: [1, null, 1]}]}))
        expect(html).toContain('d="M0,0M100,0"')
    })

    test('says under the line which line is which and what the width spans', async () => {
        const html = await render(
            m(Sparkline, {
                ends: ['1 Dec', '31 Dec'],
                label: 'Turnover',
                series: [
                    {name: 'This month', values: [1, 3]},
                    {name: 'Last month', values: [2, 2, 4]},
                ],
            }),
        )
        expect(html).toContain('This month')
        expect(html).toContain('Last month')
        expect(html).toContain('1 Dec')
        expect(html).toContain('31 Dec')
    })

    test('has no line under it for a single series without ends', async () => {
        const html = await render(m(Sparkline, {label: 'Alone', series: [{name: 'Now', values: [1, 2]}]}))
        expect(html).not.toContain('m-sparkline-legend')
    })

    test('marks where the line is now', async () => {
        const html = await render(m(Sparkline, {label: 'Now', length: 3, series: [{name: 'Now', values: [0, 4]}]}))
        expect(html).toContain('d="M50,0L50,0"')
    })

    test('can span only its values, for one that never nears zero', async () => {
        const html = await render(m(Sparkline, {fromZero: false, label: 'Margin', series: [{name: 'Now', values: [15, 16]}]}))
        expect(html).toContain('d="M0,100L100,0"')
    })
})
