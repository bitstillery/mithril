import m, {MithrilComponent, signal} from '../index'
import {cx, uid} from './core'
import {Button} from './elements'
import {Icon} from './icon'
import {Pagination} from './pagination'
import {Popover} from './popover'

import type {Children, ComponentVnode as Vnode, Vnode as ElementVnode} from '../render/vnode'
import type {Model} from './core'
import type {Column, TableSort, Tone} from './elements'

/*
 * The data grid: a collection the user works through — sorted, selected, expanded, loaded page by
 * page. It only draws and reports: the rows it gets are already filtered, sorted and fetched by the
 * app, which reads the models the grid writes and fetches again. `Table` stays for a short, static
 * list that needs none of that.
 */

export type RowKey = string | number

/** A `Table` column, plus what a collection needs. */
export interface GridColumn<R> extends Column<R> {
    /** False keeps the column out of the `ColumnPicker`: the one that names the row, say. */
    hideable?: boolean | undefined
    /** The direction of the first press on the header: `desc` for dates and amounts, newest or largest first. */
    sortFirst?: TableSort['dir'] | undefined
    /** One line, cut with an ellipsis, rather than wrapping. */
    truncate?: boolean | undefined
    /** A CSS width for the column, e.g. `8rem` or `20%`; the rest share what is left. A length is its least width too. */
    width?: string | undefined
}

/**
 * Which rows are selected. With `all` false, `keys` are the selected rows; with `all` true, every row
 * that matches — loaded or not — is selected except `keys`, so "select all 1,240" needs no 1,240 keys.
 */
export interface GridSelection {
    all: boolean
    keys: readonly RowKey[]
}

export const NO_SELECTION: GridSelection = {all: false, keys: []}

export function isSelected(selection: GridSelection, key: RowKey): boolean {
    return selection.all !== selection.keys.includes(key)
}

/** How many rows are selected; null when everything is but the total isn't known. */
export function selectionCount(selection: GridSelection, total?: number | null): number | null {
    if (!selection.all) return selection.keys.length
    return total == null ? null : Math.max(0, total - selection.keys.length)
}

export interface DataGridLabels {
    /** Clears the selection. */
    clearSelection?: string | undefined
    collapse?: ((row: string) => string) | undefined
    /** The footer's count; the default is "25 of 340", or "25 rows" without a total. */
    count?: ((loaded: number, total: number | null) => string) | undefined
    /** The accessible name of the disclosure column's header. */
    details?: string | undefined
    empty?: Children
    expand?: ((row: string) => string) | undefined
    loadMore?: string | undefined
    loading?: string | undefined
    selectAll?: string | undefined
    /** The button that extends a selection of every loaded row to every row there is. */
    selectEverything?: ((total: number) => string) | undefined
    selected?: ((count: number | null) => string) | undefined
    selectRow?: ((row: string) => string) | undefined
}

export interface DataGridAttrs<R> {
    /** The row the app shows in detail, in a context panel say: a press on a row makes it the active one. */
    active?: Model<RowKey | null> | undefined
    /** Load more when the end of the list scrolls into view, besides the button; true by default. */
    autoLoad?: boolean | undefined
    class?: string | undefined
    columns: ReadonlyArray<GridColumn<R>>
    /** The content of a row's expanded detail; gives each row a disclosure button. */
    detail?: ((row: R) => Children) | undefined
    /** Shown instead of the rows: why they couldn't be loaded. */
    error?: Children
    /** Keys of the rows whose detail is open. */
    expanded?: Model<readonly RowKey[]> | undefined
    /** Opening one row's detail closes the others. */
    expandOne?: boolean | undefined
    /** More rows exist after the last one; with `onloadmore`, the grid asks for them. */
    hasMore?: boolean | undefined
    /** A CSS height: the grid scrolls inside it, both ways. Without one the page scrolls it. */
    height?: string | undefined
    /** Keys of the hidden columns, as a `ColumnPicker` writes them. */
    hidden?: Model<readonly string[]> | undefined
    /** The table's accessible name. */
    label?: string | undefined
    labels?: DataGridLabels | undefined
    /** Rows are being fetched: a first load shows a loading row in place of the rows, a next one below them. */
    loading?: boolean | undefined
    locale?: string | undefined
    onloadmore?: (() => void) | undefined
    /** A press on a row, or Enter on it. Presses on a link, button or input inside it are their own. */
    onrowclick?: ((row: R, event: Event) => void) | undefined
    /** The current page, from 1; with `pages`, the footer shows a `Pagination`. */
    page?: Model<number> | undefined
    pages?: number | undefined
    /** Names a row for a screen reader in its checkbox and disclosure labels; the row number by default. */
    rowLabel?: ((row: R, index: number) => string) | undefined
    rowKey: (row: R) => RowKey
    rows: readonly R[]
    /** Whether a row has a detail to open; a row without one gets no disclosure button. */
    rowExpandable?: ((row: R) => boolean) | undefined
    /** Whether a row may be selected; a row that can't shows a disabled checkbox. */
    rowSelectable?: ((row: R) => boolean) | undefined
    /** A class on a row, for a state the tones don't cover. */
    rowClass?: ((row: R) => string | undefined) | undefined
    rowTone?: ((row: R) => Tone | undefined) | undefined
    /** Replaces what the header's checkbox does, for an app that selects matching rows it hasn't loaded. */
    selectAll?: SelectAll | undefined
    /** Selected rows, with a checkbox per row and a select-all in the header. */
    selection?: Model<GridSelection> | undefined
    /** Shown beside the selected count while rows are selected: the bulk actions. */
    selectionActions?: Children
    /** Which column the rows are sorted by. Sorting `rows` is the app's. */
    sort?: Model<TableSort | null> | undefined
    /** The number of rows there are, loaded or not; shows the count in the footer. Null when unknown. */
    total?: number | null | undefined
    /**
     * Window the rows over `total`: the scrollbar spans the whole list from the start, only the rows
     * in view are rendered, and the grid asks for the ones it lacks. `rows` stays the loaded rows,
     * for the selection.
     */
    virtual?: GridWindow<R> | undefined
}

export interface SelectAll {
    checked: boolean
    ontoggle: () => void
}

/** A list of known length that the app loads as it scrolls into view; every row has one height. */
export interface GridWindow<R> {
    /** The rows in view, `[start, end)` with the overscan: load the ones not loaded yet. */
    onrange: (start: number, end: number) => void
    /** Rows rendered beyond each edge of the view; 10 by default. */
    overscan?: number | undefined
    /** The row at an index of the whole list, once loaded. */
    rowAt: (index: number) => R | undefined
    /** A row's height in px until the first rendered row is measured; 36 by default. */
    rowHeight?: number | undefined
}

/** Rows a window renders before it knows the viewport. */
const INITIAL_WINDOW = 40

/** The part of the viewport where `el` can show: the window, clipped by every ancestor that scrolls or clips. */
function visibleBand(el: HTMLElement): {bottom: number; top: number} {
    let top = 0
    let bottom = window.innerHeight
    let node = el.parentElement
    for (let depth = 0; node && depth < 64; depth++) {
        if (getComputedStyle(node).overflowY !== 'visible') {
            const rect = node.getBoundingClientRect()
            top = Math.max(top, rect.top)
            bottom = Math.min(bottom, rect.bottom)
        }
        node = node.parentElement
    }
    return {bottom, top}
}

/** Elements inside a row that handle their own press; a press on them doesn't press the row. */
const OWN_PRESS = new Set(['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'LABEL', 'SUMMARY'])

function ownPress(target: EventTarget | null, row: Element): boolean {
    let node = target as Element | null
    for (let depth = 0; node && node !== row && depth < 32; depth++) {
        if (OWN_PRESS.has(node.nodeName) || node.getAttribute?.('data-grid-own-press') != null) return true
        node = node.parentNode as Element | null
    }
    return false
}

/** The next or previous data row, skipping detail rows. */
function siblingRow(row: Element, step: 1 | -1): HTMLElement | null {
    let node = step === 1 ? row.nextElementSibling : row.previousElementSibling
    for (let guard = 0; node && guard < 2; guard++) {
        if (node.classList.contains('m-data-grid-row')) return node as HTMLElement
        node = step === 1 ? node.nextElementSibling : node.previousElementSibling
    }
    return null
}

/** Mithril redraws after every event handler unless the handler sets this to false. */
interface Redrawable {
    redraw?: boolean
}

/**
 * A list of records as a table, with sorting, selection, expandable detail, column visibility and
 * loading more, each bound to a model the app owns. Native table semantics, not the ARIA grid pattern:
 * see the component notes.
 */
export class DataGrid<R> extends MithrilComponent<DataGridAttrs<R>> {
    private id = ''
    private observer: IntersectionObserver | null = null
    /** A virtual grid's rendered rows, `[start, end)`, and the range last reported to the app. */
    private range = {end: 0, start: 0}
    private reported = ''
    private rowHeight = 0
    private dom: HTMLElement | null = null
    private listening = false
    private frame = 0
    private readonly onscroll = (): void => {
        if (this.frame) return
        this.frame = requestAnimationFrame(() => {
            this.frame = 0
            this.sync()
        })
    }

    override oninit(): void {
        this.id = uid('grid')
    }

    override oncreate(vnode: Vnode<DataGridAttrs<R>>): void {
        this.dom = vnode.dom as HTMLElement
        this.sync()
    }

    override onupdate(vnode: Vnode<DataGridAttrs<R>>): void {
        this.dom = vnode.dom as HTMLElement
        this.sync()
    }

    override onremove(): void {
        this.observer?.disconnect()
        this.detach()
    }

    private detach(): void {
        if (!this.listening) return
        document.removeEventListener('scroll', this.onscroll, {capture: true})
        window.removeEventListener('resize', this.onscroll)
        this.listening = false
        if (this.frame) cancelAnimationFrame(this.frame)
        this.frame = 0
    }

    /*
     * A virtual grid's rows follow the scroll, wherever it happens: in the grid's own box with a
     * height, or in any container around it (scroll events are caught on the document). The window is
     * the tbody's overlap with the visible band in row heights, measured on the first real row, so the
     * spacers keep the scroll height at total × row height. A changed window redraws; the app hears
     * each new range once.
     */
    private sync(): void {
        const attrs = this.latest
        const virtual = attrs?.virtual
        const total = attrs?.total
        if (!virtual || total == null || !this.dom) {
            this.detach()
            return
        }
        // Without layout (a server render, a test DOM) the first rows stand and are reported.
        const body =
            typeof this.dom.querySelector === 'function' && typeof getComputedStyle === 'function'
                ? this.dom.querySelector('tbody')
                : null
        if (body) {
            if (!this.listening) {
                document.addEventListener('scroll', this.onscroll, {capture: true, passive: true})
                window.addEventListener('resize', this.onscroll)
                this.listening = true
            }
            const measured = body.querySelector('tr.m-data-grid-row')?.getBoundingClientRect().height
            if (measured) this.rowHeight = measured
            const height = this.rowHeight || virtual.rowHeight || 36
            const view = visibleBand(body)
            const top = body.getBoundingClientRect().top
            const overscan = virtual.overscan ?? 10
            const start = Math.min(total, Math.max(0, Math.floor((view.top - top) / height) - overscan))
            const end = Math.min(total, Math.max(start, Math.ceil((view.bottom - top) / height) + overscan))
            if (start !== this.range.start || end !== this.range.end) {
                this.range = {end, start}
                m.redraw()
            }
        }
        const {start, end} = this.window(total)
        const range = `${start}:${end}`
        if (range !== this.reported) {
            this.reported = range
            virtual.onrange(start, end)
        }
    }

    /** The rows to render: the measured window, or the first rows until there is one. */
    private window(total: number): {end: number; start: number} {
        if (this.range.end === 0) return {end: Math.min(total, INITIAL_WINDOW), start: 0}
        return {end: Math.min(total, this.range.end), start: Math.min(total, this.range.start)}
    }

    /*
     * The sentinel exists only while more can be loaded and nothing is loading, so each load observes
     * a new element. Observing reports the current intersection at once, so a first page too short to
     * fill the view asks for the next without a scroll.
     */
    private watch(vnode: ElementVnode, scroller: boolean): void {
        if (typeof IntersectionObserver === 'undefined') return
        const sentinel = vnode.dom as HTMLElement
        this.observer?.disconnect()
        this.observer = new IntersectionObserver(
            (entries) => {
                if (!entries.some((entry) => entry.isIntersecting)) return
                this.observer?.disconnect()
                this.latest?.onloadmore?.()
            },
            {root: scroller ? sentinel.closest('.m-data-grid-scroll') : null, rootMargin: '0px 0px 320px 0px'},
        )
        this.observer.observe(sentinel)
    }

    /** The attrs of the last render: the observer outlives the view that made it. */
    private latest: DataGridAttrs<R> | null = null

    view({attrs}: Vnode<DataGridAttrs<R>>): Children {
        this.latest = attrs
        const labels = attrs.labels ?? {}
        const hidden = attrs.hidden?.value ?? []
        const columns = attrs.columns.filter((column) => !hidden.includes(column.key))
        const selection = attrs.selection
        const expandable = !!attrs.detail && !!attrs.expanded
        const span = columns.length + (selection ? 1 : 0) + (expandable ? 1 : 0)
        const number = new Intl.NumberFormat(attrs.locale)
        const name = (row: R, index: number) => attrs.rowLabel?.(row, index) ?? `row ${index + 1}`

        const head = m(
            'thead',
            m(
                'tr',
                [
                    selection
                        ? m('th.m-data-grid-control', {key: 'm:select', scope: 'col'}, this.selectAll(attrs, labels))
                        : null,
                    expandable
                        ? m(
                              'th.m-data-grid-control',
                              {key: 'm:details', scope: 'col'},
                              m('span.m-sr-only', labels.details ?? 'Details'),
                          )
                        : null,
                    ...columns.map((column) => this.header(attrs, column)),
                ].filter((cell) => cell !== null),
            ),
        )

        const body = this.body(attrs, columns, span, name)

        const total = attrs.total
        const loadMore =
            attrs.onloadmore && attrs.hasMore
                ? m('div.m-data-grid-more', [
                      attrs.autoLoad !== false && !attrs.loading
                          ? m('div.m-data-grid-sentinel', {
                                'aria-hidden': 'true',
                                oncreate: (vnode: ElementVnode) => this.watch(vnode, !!attrs.height),
                                onremove: () => this.observer?.disconnect(),
                            })
                          : null,
                      m(
                          Button,
                          {loading: attrs.loading, onclick: () => attrs.onloadmore?.(), size: 'sm', variant: 'ghost'},
                          labels.loadMore ?? 'Load more',
                      ),
                  ])
                : null
        const count =
            total === undefined
                ? null
                : m(
                      'span.m-data-grid-count',
                      labels.count?.(attrs.rows.length, total) ??
                          (total == null
                              ? `${number.format(attrs.rows.length)} rows`
                              : attrs.virtual
                                ? `${number.format(total)} rows`
                                : `${number.format(attrs.rows.length)} of ${number.format(total)}`),
                  )
        const pager =
            attrs.page && attrs.pages != null && attrs.pages > 1
                ? m(Pagination, {model: attrs.page, pages: attrs.pages, size: 'sm'})
                : null
        const foot = count || pager ? m('div.m-data-grid-foot', [count, pager]) : null

        return m('div', {class: cx('m-data-grid', attrs.class)}, [
            selection ? this.selectionBar(attrs, labels, number) : null,
            m(
                'div.m-data-grid-scroll',
                {
                    'data-height': attrs.height ? '' : undefined,
                    style: attrs.height ? `max-block-size: ${attrs.height}` : undefined,
                },
                [
                    m(
                        'table.m-data-grid-table',
                        {
                            'aria-busy': attrs.loading ? 'true' : undefined,
                            'aria-label': attrs.label,
                            'data-clickable': attrs.onrowclick || attrs.active ? '' : undefined,
                            id: this.id,
                        },
                        [
                            m('colgroup', [
                                selection ? m('col.m-data-grid-control-col') : null,
                                expandable ? m('col.m-data-grid-control-col') : null,
                                ...columns.map((column) =>
                                    m('col', {style: column.width ? `inline-size: ${column.width}` : undefined}),
                                ),
                            ]),
                            head,
                            body,
                        ],
                    ),
                    loadMore,
                ],
            ),
            foot,
        ])
    }

    private header(attrs: DataGridAttrs<R>, column: GridColumn<R>): ElementVnode {
        const sort = attrs.sort?.value ?? null
        const active = sort?.key === column.key
        const label =
            column.sortable && attrs.sort
                ? m(
                      'button.m-data-grid-sort',
                      {
                          type: 'button',
                          'data-dir': active ? sort.dir : undefined,
                          onclick: () => {
                              const first = column.sortFirst ?? 'asc'
                              const dir = active ? (sort.dir === 'asc' ? 'desc' : 'asc') : first
                              attrs.sort!.value = {dir, key: column.key}
                          },
                      },
                      column.label,
                      m(Icon, {name: active && sort.dir === 'asc' ? 'chevron-up' : 'chevron-down', size: 'sm'}),
                  )
                : column.label
        return m(
            'th',
            {
                'aria-sort': active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined,
                'data-align': column.align,
                key: column.key,
                scope: 'col',
                // Without it a column shrinks to its longest word in a table wider than its box.
                style: column.width && !column.width.endsWith('%') ? `min-inline-size: ${column.width}` : undefined,
            },
            label,
        )
    }

    private selectAll(attrs: DataGridAttrs<R>, labels: DataGridLabels): ElementVnode {
        const model = attrs.selection!
        const selection = model.value
        const keys = attrs.rows.filter((row) => attrs.rowSelectable?.(row) ?? true).map(attrs.rowKey)
        const on = keys.filter((key) => isSelected(selection, key)).length
        const checked = attrs.selectAll?.checked ?? (keys.length > 0 && on === keys.length)
        return m('input.m-checkbox', {
            'aria-label': labels.selectAll ?? 'Select all rows',
            checked,
            disabled: keys.length === 0,
            indeterminate: on > 0 && !checked,
            type: 'checkbox',
            onchange: () => {
                if (attrs.selectAll) {
                    attrs.selectAll.ontoggle()
                    return
                }
                const rest = selection.keys.filter((key) => !keys.includes(key))
                if (checked) model.value = selection.all ? NO_SELECTION : {all: false, keys: rest}
                else model.value = selection.all ? {all: true, keys: rest} : {all: false, keys: [...rest, ...keys]}
            },
        })
    }

    private selectionBar(attrs: DataGridAttrs<R>, labels: DataGridLabels, number: Intl.NumberFormat): ElementVnode {
        const model = attrs.selection!
        const selection = model.value
        const count = selectionCount(selection, attrs.total)
        const keys = attrs.rows.filter((row) => attrs.rowSelectable?.(row) ?? true).map(attrs.rowKey)
        const everyLoaded = keys.length > 0 && keys.every((key) => isSelected(selection, key))
        const total = attrs.total
        const offerEverything = !selection.all && everyLoaded && total != null && total > keys.length
        const any = selection.all || selection.keys.length > 0
        const said = labels.selected?.(count) ?? (count == null ? 'All selected' : `${number.format(count)} selected`)
        // The live region stays in the tree while nothing is selected, so its first change is announced.
        return m.fragment(null, [
            m('span.m-sr-only', {'aria-live': 'polite', role: 'status'}, any ? said : ''),
            any
                ? m('div.m-data-grid-selection', [
                      m('span.m-data-grid-selected', {'aria-hidden': 'true'}, said),
                      offerEverything
                          ? m(
                                Button,
                                {onclick: () => (model.value = {all: true, keys: []}), size: 'sm', variant: 'link'},
                                labels.selectEverything?.(total) ?? `Select all ${number.format(total)}`,
                            )
                          : null,
                      m(
                          Button,
                          {onclick: () => (model.value = NO_SELECTION), size: 'sm', variant: 'link'},
                          labels.clearSelection ?? 'Clear selection',
                      ),
                      attrs.selectionActions == null ? null : m('div.m-data-grid-actions', attrs.selectionActions),
                  ])
                : null,
        ])
    }

    private body(
        attrs: DataGridAttrs<R>,
        columns: ReadonlyArray<GridColumn<R>>,
        span: number,
        name: (row: R, index: number) => string,
    ): ElementVnode {
        const labels = attrs.labels ?? {}
        const loadingRow = m(
            'tr.m-data-grid-state',
            {key: 'loading'},
            m(
                'td',
                {colspan: span},
                m('span.m-data-grid-loading', [
                    m('span.m-spinner', {'aria-hidden': 'true', 'data-size': 'sm'}),
                    labels.loading ?? 'Loading…',
                ]),
            ),
        )
        if (attrs.error != null) {
            return m(
                'tbody',
                m(
                    'tr.m-data-grid-state',
                    {key: 'error'},
                    m('td', {colspan: span, 'data-tone': 'danger', role: 'alert'}, attrs.error),
                ),
            )
        }
        const virtual = attrs.virtual && attrs.total != null ? attrs.virtual : null
        if (virtual ? attrs.total === 0 : attrs.rows.length === 0) {
            return m(
                'tbody',
                attrs.loading
                    ? loadingRow
                    : m('tr.m-data-grid-state', {key: 'empty'}, m('td', {colspan: span}, labels.empty ?? 'Nothing here yet')),
            )
        }

        const selection = attrs.selection
        const expanded = attrs.expanded
        const expandable = !!attrs.detail && !!expanded
        const active = attrs.active?.value ?? null
        const clickable = !!attrs.onrowclick || !!attrs.active
        const rows: ElementVnode[] = []

        const render = (row: R, index: number): void => {
            const key = attrs.rowKey(row)
            const openable = expandable && (attrs.rowExpandable?.(row) ?? true)
            const open = openable && expanded.value.includes(key)
            const detailId = `${this.id}-detail-${index}`
            const press = (event: Event) => {
                if (attrs.active) attrs.active.value = key
                attrs.onrowclick?.(row, event)
            }
            const cells: ElementVnode[] = []
            if (selection) {
                const selectable = attrs.rowSelectable?.(row) ?? true
                const checked = isSelected(selection.value, key)
                cells.push(
                    m(
                        'td.m-data-grid-control',
                        {key: 'm:select'},
                        m('input.m-checkbox', {
                            'aria-label': labels.selectRow?.(name(row, index)) ?? `Select ${name(row, index)}`,
                            checked,
                            disabled: !selectable,
                            type: 'checkbox',
                            onchange: () => {
                                const current = selection.value
                                const keys = current.keys.includes(key)
                                    ? current.keys.filter((k) => k !== key)
                                    : [...current.keys, key]
                                selection.value = {all: current.all, keys}
                            },
                        }),
                    ),
                )
            }
            if (expandable) {
                cells.push(
                    m(
                        'td.m-data-grid-control',
                        {key: 'm:details'},
                        !openable
                            ? null
                            : m(
                                  'button.m-button.m-data-grid-toggle',
                                  {
                                      'aria-controls': open ? detailId : undefined,
                                      'aria-expanded': open ? 'true' : 'false',
                                      'aria-label': open
                                          ? (labels.collapse?.(name(row, index)) ?? `Hide details of ${name(row, index)}`)
                                          : (labels.expand?.(name(row, index)) ?? `Show details of ${name(row, index)}`),
                                      'data-icon-only': '',
                                      'data-size': 'sm',
                                      'data-tone': 'neutral',
                                      'data-variant': 'ghost',
                                      type: 'button',
                                      onclick: () => {
                                          const keys = expanded.value
                                          expanded.value = open
                                              ? keys.filter((k) => k !== key)
                                              : attrs.expandOne
                                                ? [key]
                                                : [...keys, key]
                                      },
                                  },
                                  m(Icon, {name: 'chevron-right', size: 'sm'}),
                              ),
                    ),
                )
            }
            for (const column of columns) {
                cells.push(
                    m(
                        'td',
                        // Keyed, so a cell keeps its component when a column before it comes or goes.
                        {'data-align': column.align, 'data-truncate': column.truncate ? '' : undefined, key: column.key},
                        column.cell ? column.cell(row) : String((row as Record<string, unknown>)[column.key] ?? ''),
                    ),
                )
            }
            rows.push(
                m(
                    'tr.m-data-grid-row',
                    {
                        'aria-current': active === key ? 'true' : undefined,
                        class: attrs.rowClass?.(row),
                        'data-selected': selection && isSelected(selection.value, key) ? '' : undefined,
                        'data-tone': attrs.rowTone?.(row),
                        key,
                        tabindex: clickable ? 0 : undefined,
                        onclick: clickable
                            ? (event: MouseEvent & Redrawable) => {
                                  if (ownPress(event.target, event.currentTarget as Element)) {
                                      event.redraw = false
                                      return
                                  }
                                  press(event)
                              }
                            : undefined,
                        onkeydown: clickable
                            ? (event: KeyboardEvent & Redrawable) => {
                                  const tr = event.currentTarget as HTMLElement
                                  if (event.target === tr && event.key === 'Enter') {
                                      event.preventDefault()
                                      press(event)
                                      return
                                  }
                                  event.redraw = false
                                  if (event.target !== tr) return
                                  const rows = () => [
                                      ...(tr.parentElement?.querySelectorAll<HTMLElement>(':scope > .m-data-grid-row') ?? []),
                                  ]
                                  const to =
                                      event.key === 'ArrowDown'
                                          ? siblingRow(tr, 1)
                                          : event.key === 'ArrowUp'
                                            ? siblingRow(tr, -1)
                                            : event.key === 'Home'
                                              ? rows()[0]
                                              : event.key === 'End'
                                                ? rows().at(-1)
                                                : null
                                  if (to) {
                                      event.preventDefault()
                                      to.focus()
                                  }
                              }
                            : undefined,
                    },
                    cells,
                ),
            )
            if (open) {
                rows.push(
                    m(
                        'tr.m-data-grid-detail',
                        {id: detailId, key: `${key}-detail`},
                        m('td', {colspan: span}, attrs.detail!(row)),
                    ),
                )
            }
        }
        if (!virtual) {
            attrs.rows.forEach(render)
            if (attrs.loading) rows.push(loadingRow)
            return m('tbody', rows)
        }

        const {start, end} = this.window(attrs.total ?? 0)
        const height = this.rowHeight || virtual.rowHeight || 36
        const spacer = (key: string, count: number) =>
            count > 0
                ? m(
                      'tr.m-data-grid-spacer',
                      {'aria-hidden': 'true', key},
                      m('td', {colspan: span, style: `height: ${count * height}px`}),
                  )
                : null
        const controls = (selection ? 1 : 0) + (expandable ? 1 : 0)
        const top = spacer('spacer-start', start)
        if (top) rows.push(top)
        for (let index = start; index < end; index++) {
            const row = virtual.rowAt(index)
            if (row !== undefined) {
                render(row, index)
                continue
            }
            rows.push(
                m(
                    'tr.m-data-grid-placeholder',
                    {'aria-hidden': 'true', key: `placeholder-${index}`, style: `height: ${height}px`},
                    [
                        ...Array.from({length: controls}, () => m('td.m-data-grid-control')),
                        ...columns.map((column) => m('td', {'data-align': column.align}, m('span.m-data-grid-skeleton'))),
                    ],
                ),
            )
        }
        const bottom = spacer('spacer-end', (attrs.total ?? 0) - end)
        if (bottom) rows.push(bottom)
        return m('tbody', rows)
    }
}

// ── Column picker ────────────────────────────────────────────────────────────

export interface ColumnPickerAttrs<R> {
    class?: string | undefined
    columns: ReadonlyArray<GridColumn<R>>
    labels?: {button?: string | undefined; reset?: string | undefined} | undefined
    /** Keys of the hidden columns; the same model the `DataGrid` reads. */
    model: Model<readonly string[]>
}

/** A button with a checkbox per column, writing which ones are hidden. The app persists the model if it wants to. */
export class ColumnPicker<R> extends MithrilComponent<ColumnPickerAttrs<R>> {
    private open = signal(false)

    view({attrs}: Vnode<ColumnPickerAttrs<R>>): Children {
        const labels = attrs.labels ?? {}
        const hidden = attrs.model.value
        return m(Popover, {
            class: cx('m-column-picker', attrs.class),
            label: labels.button ?? 'Columns',
            model: this.open,
            placement: 'bottom-end',
            trigger: m(Button, {icon: 'table', size: 'sm', variant: 'ghost'}, labels.button ?? 'Columns'),
            children: m('div.m-column-picker-list', [
                ...attrs.columns.map((column) =>
                    m(
                        'label.m-column-picker-item',
                        m('input.m-checkbox', {
                            checked: !hidden.includes(column.key),
                            disabled: column.hideable === false,
                            type: 'checkbox',
                            onchange: () => {
                                const current = attrs.model.value
                                attrs.model.value = current.includes(column.key)
                                    ? current.filter((key) => key !== column.key)
                                    : [...current, column.key]
                            },
                        }),
                        m('span', column.label),
                    ),
                ),
                m(
                    Button,
                    {disabled: hidden.length === 0, onclick: () => (attrs.model.value = []), size: 'sm', variant: 'link'},
                    labels.reset ?? 'Show all',
                ),
            ]),
        })
    }
}
