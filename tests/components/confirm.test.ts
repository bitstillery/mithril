import {afterEach, beforeEach, describe, expect, test} from 'bun:test'

import {confirm} from '../../src/components'
import domMock from '../helpers/dom_mock'

let $window: any

beforeEach(() => {
    $window = domMock()
    ;(globalThis as any).window = $window
    ;(globalThis as any).document = $window.document
})

afterEach(() => {
    delete (globalThis as any).document
})

function buttons(): any[] {
    const out: any[] = []
    const walk = (node: any) => {
        if (node.nodeName === 'BUTTON' && (node.className ?? '').includes('m-button')) out.push(node)
        for (const child of node.childNodes ?? []) walk(child)
    }
    walk($window.document.body)
    return out
}

function click(el: any): void {
    const event = $window.document.createEvent('MouseEvents')
    event.initEvent('click', true, true)
    el.dispatchEvent(event)
}

describe('confirm', () => {
    test('resolves true on confirm and removes the dialog', async () => {
        const answer = confirm({message: 'Delete it?', title: 'Delete'})
        const [, ok] = buttons()
        expect(ok.childNodes.map((n: any) => n.nodeValue).join('')).toContain('OK')
        click(ok)
        expect(await answer).toBe(true)
        expect(buttons()).toHaveLength(0)
    })

    test('resolves false on cancel', async () => {
        const answer = confirm({cancelLabel: 'Keep', message: 'Delete it?', title: 'Delete', tone: 'danger'})
        click(buttons()[0])
        expect(await answer).toBe(false)
    })

    test('without cancel there is one button', async () => {
        const answer = confirm({cancel: false, message: 'Saved', title: 'Done'})
        expect(buttons()).toHaveLength(1)
        click(buttons()[0])
        expect(await answer).toBe(true)
    })
})
