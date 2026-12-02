import {describe, expect, test} from 'bun:test'

import m from '../../src/server'
import {BarChart, LineChart, StatTile} from '../../src/charts'
import {niceScale, position} from '../../src/charts/scale'
import {runWithContext} from '../../src/ssr/context'

import type {Vnode} from '../../src/render/vnode'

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

    test('renders without values', async () => {
        expect(await render(m(LineChart, {categories: ['1'], series: [{name: 'A', values: [null]}]}))).not.toContain('NaN')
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
