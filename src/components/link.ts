import m, {MithrilComponent} from '../index'
import {cx} from './core'

import type {RouteOptions} from '../index'
import type {Children, ComponentVnode as Vnode} from '../render/vnode'
import type {Tone} from './elements'

export interface LinkAttrs {
    /**
     * Overrides the route match, for links that share a path and differ only in their query, where the
     * path alone would mark every one of them current.
     */
    active?: boolean | undefined
    class?: string | undefined
    disabled?: boolean | undefined
    /** A route path (`/orders/12`), or a URL with a scheme, which leaves the app. */
    href: string
    onclick?: ((event: MouseEvent) => unknown) | undefined
    /** Passed to `m.route.set` for a route path: `replace`, `state`, `title`. */
    options?: RouteOptions | undefined
    /** Fills `:name` parts of a route path. */
    params?: Record<string, unknown> | undefined
    target?: string | undefined
    title?: string | undefined
    /** The colour; the brand's by default, `inherit` for the text around it (a link that is a whole card or row). */
    tone?: Tone | 'inherit' | undefined
}

const SCHEME = /^([a-z][a-z\d+.-]*:|\/\/)/i

/** Whether `href` leaves the app: anything with a scheme (`https:`, `mailto:`) or protocol-relative. */
export function isExternal(href: string): boolean {
    return SCHEME.test(href)
}

function pathOf(href: string): string {
    return href.split(/[?#]/)[0] ?? ''
}

/** Whether the route at `current` is the page `href` leads to, or a page below it. */
export function isCurrent(href: string, current: string): boolean {
    const target = pathOf(href)
    const here = pathOf(current)
    if (!target) return false
    if (target === '/') return here === '/'
    return here === target || here.startsWith(`${target.replace(/\/$/, '')}/`)
}

function currentRoute(): string {
    try {
        return m.route.get() ?? ''
    } catch {
        return ''
    }
}

/**
 * An anchor that routes inside the app and leaves it otherwise. A route link marks itself
 * `aria-current="page"` while its route — or one below it — is showing, which is what navigation
 * styles a current item by; a link with a scheme is a plain anchor, opened in a new tab only when
 * `target` says so, since a link that moves the reader to a tab they didn't ask for is a WCAG failure
 * (3.2.5) for little gain.
 */
export class Link extends MithrilComponent<LinkAttrs> {
    view({attrs, children}: Vnode<LinkAttrs>): Children {
        const external = isExternal(attrs.href)
        const common = {
            class: cx('m-link', attrs.class),
            'data-tone': attrs.tone,
            rel: attrs.target === '_blank' ? 'noopener noreferrer' : undefined,
            target: attrs.target,
            title: attrs.title,
        }
        if (external) {
            return m(
                'a',
                {
                    ...common,
                    'aria-disabled': attrs.disabled ? 'true' : undefined,
                    href: attrs.disabled ? undefined : attrs.href,
                    onclick: attrs.onclick,
                },
                children,
            )
        }
        const active = attrs.active ?? isCurrent(attrs.href, currentRoute())
        return m(
            m.route.Link,
            {
                ...common,
                'aria-current': active ? 'page' : undefined,
                disabled: attrs.disabled,
                href: attrs.href,
                onclick: attrs.onclick,
                options: attrs.options,
                params: attrs.params,
            },
            children,
        )
    }
}
