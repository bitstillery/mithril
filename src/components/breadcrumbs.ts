import m, {MithrilComponent} from '../index'
import {cx} from './core'
import {Icon} from './icon'

import type {Children, ComponentVnode as Vnode, Vnode as ElementVnode} from '../render/vnode'

export interface BreadcrumbItem {
    href?: string | undefined
    label: Children
}

export interface BreadcrumbsAttrs {
    class?: string | undefined
    /** The accessible name of the "…" button that shows the collapsed items. */
    expandLabel?: string | undefined
    items: ReadonlyArray<BreadcrumbItem>
    /** The `<nav>`'s accessible name. */
    label?: string | undefined
    /** Past this many items, the ones after the first collapse into "…", keeping the last `max - 1`. */
    max?: number | undefined
}

/** The indexes of the items to show, with `'more'` where the collapsed ones were. */
export function visibleCrumbs(count: number, max?: number): Array<number | 'more'> {
    const all = Array.from({length: count}, (_, i) => i)
    if (max == null || count <= max) return all
    const tail = Math.max(1, max - 1)
    // Collapsing a single item into "…" would save nothing.
    if (count - 1 - tail < 2) return all
    return [0, 'more', ...all.slice(count - tail)]
}

/** Where the page sits in the site's hierarchy; the last item is the page itself. */
export class Breadcrumbs extends MithrilComponent<BreadcrumbsAttrs> {
    private expanded = false
    /** Expanding removes the "…" button that had focus, so the first revealed link takes it. */
    private refocus = false

    view({attrs}: Vnode<BreadcrumbsAttrs>): Children {
        const count = attrs.items.length
        const shown = this.expanded ? visibleCrumbs(count) : visibleCrumbs(count, attrs.max)
        const takeFocus = (vnode: ElementVnode) => {
            if (!this.refocus) return
            this.refocus = false
            ;(vnode.dom as HTMLElement).focus()
        }
        const separator = () => m('span.m-breadcrumbs-separator', m(Icon, {name: 'chevron-right'}))
        return m('nav', {class: cx('m-breadcrumbs', attrs.class), 'aria-label': attrs.label ?? 'Breadcrumb'}, [
            m(
                'ol.m-breadcrumbs-list',
                shown.map((at, n) => {
                    if (at === 'more') {
                        return m('li.m-breadcrumbs-item', {key: 'more'}, [
                            separator(),
                            m(
                                'button.m-breadcrumbs-more',
                                {
                                    type: 'button',
                                    'aria-label': attrs.expandLabel ?? 'Show all breadcrumbs',
                                    onclick: () => {
                                        this.expanded = true
                                        this.refocus = true
                                    },
                                },
                                '…',
                            ),
                        ])
                    }
                    const item = attrs.items[at]!
                    const last = at === count - 1
                    const revealed = at === 1 && this.refocus
                    const content = last
                        ? m('span.m-breadcrumbs-current', {'aria-current': 'page'}, item.label)
                        : item.href == null
                          ? m(
                                'span.m-breadcrumbs-text',
                                {tabindex: revealed ? -1 : undefined, oncreate: revealed ? takeFocus : undefined},
                                item.label,
                            )
                          : m('a.m-breadcrumbs-link', {href: item.href, oncreate: revealed ? takeFocus : undefined}, item.label)
                    return m('li.m-breadcrumbs-item', {key: at}, [n === 0 ? null : separator(), content])
                }),
            ),
        ])
    }
}
