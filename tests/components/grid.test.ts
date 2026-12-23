import {beforeEach, describe, expect, test} from 'bun:test'

import m, {signal} from '../../src/index'
import {DataGrid, NO_SELECTION, isActive, isSelected, selectionCount, withFilter} from '../../src/components'
import domMock from '../helpers/dom_mock'

import type {GridSelection, TableSort} from '../../src/components'

let $window: any
let root: any

beforeEach(() => {
    $window = domMock()
    root = $window.document.createElement('div')
    ;(globalThis as any).window = $window
})

function findAll(node: any, match: (el: any) => boolean, out: any[] = []): any[] {
    if (node.nodeType === 1 && match(node)) out.push(node)
    for (const child of node.childNodes ?? []) findAll(child, match, out)
    return out
}

const byClass = (name: string) => (el: any) => (el.className ?? '').split(' ').includes(name)

function fire(el: any, type: string): void {
    const event = $window.document.createEvent('HTMLEvents')
    event.initEvent(type, true, true)
    el.dispatchEvent(event)
}

async function settle(): Promise<void> {
    await m.nextTick()
    await new Promise((resolve) => setTimeout(resolve, 40))
}

interface Row {
    id: number
    name: string
}

const rows: Row[] = [
    {id: 1, name: 'Ada'},
    {id: 2, name: 'Grace'},
    {id: 3, name: 'Edsger'},
]
const columns = [
    {key: 'name', label: 'Name', sortable: true},
    {align: 'end' as const, key: 'id', label: 'Id', sortFirst: 'desc' as const, sortable: true},
]

describe('selection helpers', () => {
    test('all inverts the keys', () => {
        expect(isSelected({all: false, keys: [1]}, 1)).toBe(true)
        expect(isSelected({all: true, keys: [1]}, 1)).toBe(false)
        expect(isSelected({all: true, keys: [1]}, 2)).toBe(true)
    })

    test('count with and without a total', () => {
        expect(selectionCount({all: false, keys: [1, 2]})).toBe(2)
        expect(selectionCount({all: true, keys: [1]}, 10)).toBe(9)
        expect(selectionCount({all: true, keys: []})).toBeNull()
    })
})

describe('DataGrid', () => {
    test('a row checkbox writes the selection, replacing it', async () => {
        const selection = signal<GridSelection>(NO_SELECTION)
        m.mount(root, {view: () => m(DataGrid<Row>, {columns, rowKey: (r) => r.id, rows, selection})})
        const boxes = findAll(root, (el) => el.nodeName === 'INPUT')
        // The first is select-all.
        expect(boxes).toHaveLength(4)
        boxes[2].checked = true
        fire(boxes[2], 'change')
        expect(selection.value).toEqual({all: false, keys: [2]})
    })

    test('an app can take over select-all', async () => {
        const selection = signal<GridSelection>(NO_SELECTION)
        let toggled = 0
        const selectAll = {checked: true, ontoggle: () => toggled++}
        m.mount(root, {view: () => m(DataGrid<Row>, {columns, rowKey: (r) => r.id, rows, selectAll, selection})})
        const [box] = findAll(root, byClass('m-checkbox'))
        expect(box.checked).toBe(true)
        fire(box, 'change')
        expect(toggled).toBe(1)
        expect(selection.value).toEqual(NO_SELECTION)
    })

    test('a cell keeps its component when a column before it goes', async () => {
        const removed: number[] = []
        const Cell = {onremove: ({attrs}: any) => removed.push(attrs.id), view: () => 'cell'}
        const extra = {cell: () => 'extra', key: 'extra', label: 'Extra'}
        const own = {cell: (row: Row) => m(Cell as any, {id: row.id}), key: 'own', label: 'Own'}
        const shown = signal(true)
        m.mount(root, {
            view: () => m(DataGrid<Row>, {columns: shown.value ? [extra, own] : [own], rowKey: (r) => r.id, rows}),
        })
        shown.value = false
        await settle()
        expect(findAll(root, byClass('m-data-grid-row'))[0].childNodes).toHaveLength(1)
        expect(removed).toEqual([])
    })

    test('a row takes a class', () => {
        const rowClass = (row: Row) => (row.id === 2 ? 'archived' : undefined)
        m.mount(root, {view: () => m(DataGrid<Row>, {columns, rowClass, rowKey: (r) => r.id, rows})})
        const marked = findAll(root, byClass('m-data-grid-row')).filter(byClass('archived'))
        expect(marked).toHaveLength(1)
    })

    test('select-all selects every loaded row, and again clears them', async () => {
        const selection = signal<GridSelection>(NO_SELECTION)
        m.mount(root, {view: () => m(DataGrid<Row>, {columns, rowKey: (r) => r.id, rows, selection})})
        const all = findAll(root, (el) => el.nodeName === 'INPUT')[0]
        fire(all, 'change')
        expect(selection.value).toEqual({all: false, keys: [1, 2, 3]})
        await settle()
        fire(findAll(root, (el) => el.nodeName === 'INPUT')[0], 'change')
        expect(selection.value).toEqual(NO_SELECTION)
    })

    test('a header press sorts, starting in the column own direction', async () => {
        const sort = signal<TableSort | null>(null)
        m.mount(root, {view: () => m(DataGrid<Row>, {columns, rowKey: (r) => r.id, rows, sort})})
        const buttons = findAll(root, byClass('m-data-grid-sort'))
        fire(buttons[1], 'click')
        expect(sort.value).toEqual({dir: 'desc', key: 'id'})
        await settle()
        fire(findAll(root, byClass('m-data-grid-sort'))[1], 'click')
        expect(sort.value).toEqual({dir: 'asc', key: 'id'})
    })

    test('the detail row shows under its row while expanded', async () => {
        const expanded = signal<readonly (string | number)[]>([])
        m.mount(root, {
            view: () => m(DataGrid<Row>, {columns, detail: (r) => `About ${r.name}`, expanded, rowKey: (r) => r.id, rows}),
        })
        fire(findAll(root, byClass('m-data-grid-toggle'))[1], 'click')
        expect(expanded.value).toEqual([2])
        await settle()
        expect(findAll(root, byClass('m-data-grid-detail'))).toHaveLength(1)
    })

    test('a row without a detail has no toggle and stays closed', async () => {
        const expanded = signal<readonly (string | number)[]>([2])
        m.mount(root, {
            view: () =>
                m(DataGrid<Row>, {
                    columns,
                    detail: (r) => `About ${r.name}`,
                    expanded,
                    rowExpandable: (r) => r.id !== 2,
                    rowKey: (r) => r.id,
                    rows,
                }),
        })
        await settle()
        expect(findAll(root, byClass('m-data-grid-toggle'))).toHaveLength(rows.length - 1)
        expect(findAll(root, byClass('m-data-grid-detail'))).toHaveLength(0)
    })

    test('a virtual grid renders a window of the total, placeholders for rows not loaded, and asks for them', async () => {
        const ranges: [number, number][] = []
        const loaded = rows
        m.mount(root, {
            view: () =>
                m(DataGrid<Row>, {
                    columns,
                    rowKey: (r) => r.id,
                    rows: loaded,
                    total: 10_000,
                    virtual: {onrange: (start, end) => ranges.push([start, end]), rowAt: (index) => loaded[index]},
                }),
        })
        await settle()
        expect(findAll(root, byClass('m-data-grid-row'))).toHaveLength(3)
        const placeholders = findAll(root, byClass('m-data-grid-placeholder'))
        expect(placeholders.length).toBeGreaterThan(0)
        expect(placeholders.length).toBeLessThan(100)
        expect(findAll(root, byClass('m-data-grid-spacer'))).toHaveLength(1)
        expect(ranges[0]?.[0]).toBe(0)
    })

    test('a column keeps a length as its least width, and shares out a percentage', () => {
        const sized = [
            {key: 'name', label: 'Name', width: '14rem'},
            {key: 'stock', label: 'Stock', width: '20%'},
        ]
        m.render(root, m(DataGrid<Row>, {columns: sized, rowKey: (row: Row) => row.id, rows}))
        const [name, stock] = findAll(root, (el) => el.nodeName === 'TH')
        expect(name.getAttribute('style')).toContain('min-inline-size: 14rem')
        expect(stock.getAttribute('style')).toBeNull()
    })

    test('no rows shows the empty text', () => {
        m.mount(root, {view: () => m(DataGrid<Row>, {columns, labels: {empty: 'None'}, rowKey: (r) => r.id, rows: []})})
        expect(findAll(root, byClass('m-data-grid-state'))).toHaveLength(1)
    })
})

describe('filters', () => {
    test('isActive leaves out what narrows nothing', () => {
        expect(isActive('')).toBe(false)
        expect(isActive([])).toBe(false)
        expect(isActive({from: null, to: null})).toBe(false)
        expect(isActive({from: 1, to: null})).toBe(true)
        expect(isActive(false)).toBe(true)
    })

    test('withFilter replaces the object and drops an emptied key', () => {
        const before = {q: 'gin', status: ['open']}
        const after = withFilter(before, 'q', '')
        expect(after).toEqual({status: ['open']})
        expect(before).toEqual({q: 'gin', status: ['open']})
    })
})
