import {describe, expect, test} from 'bun:test'

import m from '../../src/server'
import {runWithContext} from '../../src/ssr/context'
import {Link, isCurrent, isExternal} from '../../src/components'

import type {Vnode} from '../../src/render/vnode'

function render(vnode: Vnode): Promise<string> {
    return runWithContext({stateRegistry: new Map()}, async () => (await m.renderToString(vnode)).html)
}

describe('isExternal', () => {
    test('a scheme or a protocol-relative URL leaves the app', () => {
        expect(isExternal('https://example.com')).toBe(true)
        expect(isExternal('mailto:a@example.com')).toBe(true)
        expect(isExternal('//cdn.example.com/x.js')).toBe(true)
    })

    test('a path stays in it', () => {
        expect(isExternal('/orders/12')).toBe(false)
        expect(isExternal('orders')).toBe(false)
    })
})

describe('isCurrent', () => {
    test('the same path, ignoring query and hash', () => {
        expect(isCurrent('/orders?page=2', '/orders#top')).toBe(true)
    })

    test('a page below it', () => {
        expect(isCurrent('/orders', '/orders/12')).toBe(true)
        expect(isCurrent('/orders/', '/orders/12')).toBe(true)
    })

    test('not a sibling that shares a prefix', () => {
        expect(isCurrent('/order', '/orders')).toBe(false)
    })

    test('the root only on the root', () => {
        expect(isCurrent('/', '/')).toBe(true)
        expect(isCurrent('/', '/orders')).toBe(false)
    })
})

describe('Link', () => {
    test('an external link is a plain anchor, safe when opened in a new tab', async () => {
        const html = await render(m(Link, {href: 'https://example.com', target: '_blank'}, 'Docs'))
        expect(html).toContain('href="https://example.com"')
        expect(html).toContain('rel="noopener noreferrer"')
        expect(html).not.toContain('aria-current')
    })

    test('active overrides the route match', async () => {
        const html = await render(m(Link, {active: true, href: '/orders?status=open'}, 'Open'))
        expect(html).toContain('aria-current="page"')
        expect(html).toContain('class="m-link"')
    })

    test('a disabled link has no href', async () => {
        const html = await render(m(Link, {disabled: true, href: 'https://example.com'}, 'Docs'))
        expect(html).not.toContain('href=')
        expect(html).toContain('aria-disabled="true"')
    })
})
