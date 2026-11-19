import m, {MithrilComponent} from '../index'
import {Button} from './elements'
import {cx} from './core'

import type {Children, ComponentVnode as Vnode, Vnode as ElementVnode} from '../render/vnode'
import type {Model} from './core'

export interface PaginationLabels {
    /** The `<nav>`'s accessible name. */
    nav?: string | undefined
    next?: string | undefined
    /** A page button's accessible name. */
    page?: ((page: number) => string) | undefined
    previous?: string | undefined
}

export interface PaginationAttrs {
    class?: string | undefined
    labels?: PaginationLabels | undefined
    /** The current page, from 1. */
    model: Model<number>
    pages: number
    /** Pages shown on each side of the current one, besides the first and the last. */
    siblings?: number | undefined
    size?: 'sm' | 'md' | undefined
}

export type PageItem = number | 'gap-start' | 'gap-end'

/**
 * The pages to show: the first, the last, the current with `siblings` either side, and a gap for the
 * rest. Always the same count once there are more pages than fit, so the buttons don't shift under
 * the pointer while paging; a gap stands for two pages or more, since one page fits in its place.
 */
export function pageRange(current: number, pages: number, siblings = 1): PageItem[] {
    const span = (from: number, to: number) => Array.from({length: to - from + 1}, (_, i) => from + i)
    const slots = 2 * siblings + 5
    if (pages <= slots) return span(1, pages)
    const page = Math.min(pages, Math.max(1, current))
    const left = Math.max(page - siblings, 1)
    const right = Math.min(page + siblings, pages)
    const gapStart = left > 3
    const gapEnd = right < pages - 2
    if (!gapStart) return [...span(1, slots - 2), 'gap-end', pages]
    if (!gapEnd) return [1, 'gap-start', ...span(pages - slots + 3, pages)]
    return [1, 'gap-start', ...span(left, right), 'gap-end', pages]
}

/** Page buttons with previous and next, in a `<nav>`. The current page is the model. */
export class Pagination extends MithrilComponent<PaginationAttrs> {
    /** Previous or next was pressed into an end, which disables it: the focus moves to the current page. */
    private refocus = false

    view({attrs}: Vnode<PaginationAttrs>): Children {
        if (attrs.pages < 1) return null
        const labels = attrs.labels ?? {}
        const pages = attrs.pages
        const current = Math.min(pages, Math.max(1, Math.round(attrs.model.value)))
        const size = attrs.size ?? 'md'
        const go = (page: number, edge: boolean) => {
            if (edge) this.refocus = true
            attrs.model.value = page
        }
        const focusCurrent = (vnode: ElementVnode) => {
            if (!this.refocus) return
            this.refocus = false
            ;(vnode.dom as HTMLElement).focus()
        }
        const items = pageRange(current, pages, attrs.siblings ?? 1).map((item) =>
            typeof item === 'number'
                ? m(
                      'li',
                      {key: item},
                      m(
                          'button.m-button.m-pagination-page',
                          {
                              type: 'button',
                              'aria-current': item === current ? 'page' : undefined,
                              'aria-label': labels.page?.(item) ?? `Page ${item}`,
                              'data-size': size,
                              'data-tone': item === current ? 'brand' : 'neutral',
                              'data-variant': item === current ? 'solid' : 'ghost',
                              onclick: () => go(item, false),
                              onupdate: item === current ? focusCurrent : undefined,
                          },
                          String(item),
                      ),
                  )
                : m('li', {key: item}, m('span.m-pagination-gap', {'aria-hidden': 'true'}, '…')),
        )
        return m('nav', {class: cx('m-pagination', attrs.class), 'aria-label': labels.nav ?? 'Pagination'}, [
            m('ul.m-pagination-list', [
                m(
                    'li',
                    {key: 'previous'},
                    m(Button, {
                        'aria-label': labels.previous ?? 'Previous page',
                        disabled: current <= 1,
                        icon: 'chevron-left',
                        iconOnly: true,
                        onclick: () => go(current - 1, current - 1 <= 1),
                        size,
                        variant: 'ghost',
                    }),
                ),
                ...items,
                m(
                    'li',
                    {key: 'next'},
                    m(Button, {
                        'aria-label': labels.next ?? 'Next page',
                        disabled: current >= pages,
                        icon: 'chevron-right',
                        iconOnly: true,
                        onclick: () => go(current + 1, current + 1 >= pages),
                        size,
                        variant: 'ghost',
                    }),
                ),
            ]),
        ])
    }
}
