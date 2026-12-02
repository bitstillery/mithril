import {describe, expect, test} from 'bun:test'

import m from '../../src/server'
import {signal} from '../../src/index'
import {runWithContext} from '../../src/ssr/context'
import {FieldNumberRange, FieldRangeSlider} from '../../src/components'

import type {Vnode} from '../../src/render/vnode'

function render(vnode: Vnode): Promise<string> {
    return runWithContext({stateRegistry: new Map()}, async () => (await m.renderToString(vnode)).html)
}

describe('FieldNumberRange', () => {
    test('a start after the end is the field error', async () => {
        const html = await render(m(FieldNumberRange, {label: 'Price', model: signal({from: 5, to: 2})}))
        expect(html).toContain('The start must come before the end')
        expect(html).toContain('role="group"')
    })

    test('an open end is no error', async () => {
        const html = await render(m(FieldNumberRange, {label: 'Price', model: signal({from: 5, to: null})}))
        expect(html).not.toContain('The start must come before the end')
    })
})

describe('FieldRangeSlider', () => {
    test('open ends sit at the bounds', async () => {
        const html = await render(m(FieldRangeSlider, {label: 'Cases', max: 500, min: 0, model: signal({from: null, to: null})}))
        expect(html).toContain('--m-range-from: 0; --m-range-to: 1')
        expect(html).toContain('<span>0</span><span class="m-sr-only"> – </span><span>500</span>')
    })

    test('the ends show where they are', async () => {
        const html = await render(
            m(FieldRangeSlider, {
                format: (v: number) => `${v} cs`,
                label: 'Cases',
                max: 200,
                min: 0,
                model: signal({from: 50, to: 150}),
            }),
        )
        expect(html).toContain('--m-range-from: 0.25; --m-range-to: 0.75')
        expect(html).toContain('<span>50 cs</span><span class="m-sr-only"> – </span><span>150 cs</span>')
        expect(html).toContain('aria-label="From"')
    })

    test('a range with one value has nothing to slide', async () => {
        const html = await render(m(FieldRangeSlider, {label: 'Cases', max: 7, min: 7, model: signal({from: null, to: null})}))
        expect(html).toContain('disabled')
    })
})
