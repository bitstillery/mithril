import {describe, expect, test} from 'bun:test'

import m from '../../src/server'
import {signal} from '../../src/index'
import {runWithContext} from '../../src/ssr/context'
import {FieldNumberRange} from '../../src/components'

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
