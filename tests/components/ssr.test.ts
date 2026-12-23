import {afterAll, beforeAll, describe, expect, test} from 'bun:test'

import m from '../../src/server'
import {signal} from '../../src/index'
import {runWithContext} from '../../src/ssr/context'
import {
    Alert,
    ColumnPicker,
    DataGrid,
    FieldDateRange,
    FieldMonth,
    FieldNumberRange,
    FieldRadioCards,
    FieldTime,
    FieldWeek,
    FilterBar,
    Link,
    Badge,
    Breadcrumbs,
    Button,
    ButtonGroup,
    Card,
    Collapse,
    ContextMenu,
    Dialog,
    Field,
    FieldCheckbox,
    FieldCombobox,
    FieldCurrency,
    FieldDate,
    FieldMultiSelect,
    FieldNumber,
    FieldRadio,
    FieldSegmented,
    FieldSelect,
    FieldSlider,
    FieldSwitch,
    FieldTags,
    FieldText,
    FieldTextarea,
    FieldUpload,
    Grid,
    Icon,
    Inline,
    Menu,
    NavGroup,
    NavItem,
    Pagination,
    Popover,
    Progress,
    Shell,
    ShellMenuButton,
    Spinner,
    Stack,
    Stepper,
    Table,
    Tabs,
    ThemeSwitch,
    Toaster,
    Tooltip,
} from '../../src/components'

import type {Theme, Toast} from '../../src/components'
import type {SSRAccessContext} from '../../src/ssr/context'
import type {Vnode} from '../../src/render/vnode'

/*
 * Every component renders on the server: no DOM global is touched in a view or a constructor, and the
 * ids `uid()` hands out start from 1 in each request, so a hydrated page gets the ids its HTML has.
 */

const hidden: Record<string, unknown> = {}

beforeAll(() => {
    for (const name of ['window', 'document', 'localStorage']) {
        hidden[name] = (globalThis as Record<string, unknown>)[name]
        delete (globalThis as Record<string, unknown>)[name]
    }
})

afterAll(() => {
    for (const [name, value] of Object.entries(hidden)) {
        if (value !== undefined) (globalThis as Record<string, unknown>)[name] = value
    }
})

function request(): SSRAccessContext {
    return {stateRegistry: new Map()}
}

function render(vnode: Vnode): Promise<string> {
    return runWithContext(request(), async () => (await m.renderToString(vnode)).html)
}

const text = signal('Ada')
const open = signal(true)

const SPECIMENS: Record<string, () => Vnode> = {
    Alert: () => m(Alert, {title: 'Heads up', tone: 'info'}, 'Body'),
    Badge: () => m(Badge, {dot: true, tone: 'success'}, 'On'),
    Breadcrumbs: () => m(Breadcrumbs, {items: [{href: '/', label: 'Home'}, {label: 'Here'}]}),
    Button: () => m(Button, {icon: 'plus', tone: 'brand', variant: 'solid'}, 'Add'),
    ButtonGroup: () => m(ButtonGroup, {attached: true}, m(Button, 'One'), m(Button, 'Two')),
    Card: () => m(Card, {footer: 'Foot', title: 'Title'}, 'Body'),
    Collapse: () => m(Collapse, {model: open, title: 'More'}, 'Body'),
    Dialog: () => m(Dialog, {model: open, title: 'Edit'}, 'Body'),
    Field: () => m(Field, {label: 'Custom'}, m('input')),
    FieldCheckbox: () => m(FieldCheckbox, {label: 'Yes', model: signal(true)}),
    FieldCombobox: () =>
        m(FieldCombobox<string>, {
            label: 'Country',
            model: signal<string | null>('nl'),
            options: [{label: 'Netherlands', value: 'nl'}],
        }),
    ColumnPicker: () =>
        m(ColumnPicker<{id: number}>, {columns: [{key: 'id', label: 'Id'}], model: signal<readonly string[]>([])}),
    DataGrid: () =>
        m(DataGrid<{id: number}>, {
            columns: [{key: 'id', label: 'Id', sortable: true}],
            detail: (r) => String(r.id),
            expanded: signal<readonly (string | number)[]>([1]),
            rowKey: (r) => r.id,
            rows: [{id: 1}],
            selection: signal({all: false, keys: [1]}),
            sort: signal(null),
            total: 10,
        }),
    FieldCurrency: () => m(FieldCurrency, {currency: 'EUR', label: 'Price', locale: 'nl-NL', model: signal<number | null>(12.5)}),
    FieldDate: () => m(FieldDate, {label: 'Start', locale: 'nl-NL', model: signal<string | null>('2026-11-17')}),
    FieldDateRange: () => m(FieldDateRange, {label: 'Period', locale: 'nl-NL', model: signal({from: '2026-01-01', to: null})}),
    FieldMonth: () => m(FieldMonth, {label: 'Month', locale: 'nl-NL', model: signal<string | null>('2026-11')}),
    FieldMultiSelect: () => m(FieldMultiSelect<string>, {label: 'Tags', model: signal(['a']), options: ['a', 'b']}),
    FieldNumber: () => m(FieldNumber, {label: 'Count', model: signal<number | null>(3)}),
    FieldNumberRange: () => m(FieldNumberRange, {label: 'Price', locale: 'nl-NL', model: signal({from: 2, to: 1})}),
    FieldRadio: () => m(FieldRadio<string>, {label: 'Role', model: signal('a'), options: ['a', 'b']}),
    FieldRadioCards: () =>
        m(FieldRadioCards<string>, {
            label: 'Plan',
            model: signal('a'),
            options: [{description: 'Small', icon: 'user', label: 'A', value: 'a'}],
        }),
    FieldSegmented: () => m(FieldSegmented<string>, {label: 'Size', model: signal('a'), options: ['a', 'b']}),
    FieldSelect: () => m(FieldSelect<string>, {label: 'Plan', model: signal<string | null>('a'), options: ['a', 'b']}),
    FieldSlider: () => m(FieldSlider, {label: 'Volume', model: signal(50)}),
    FieldSwitch: () => m(FieldSwitch, {label: 'On', model: signal(true)}),
    FieldTags: () => m(FieldTags, {label: 'Tags', model: signal(['x'])}),
    FieldText: () => m(FieldText, {label: 'Name', model: text}),
    FieldTextarea: () => m(FieldTextarea, {label: 'Bio', model: text}),
    FieldTime: () => m(FieldTime, {label: 'At', model: signal<string | null>('09:30')}),
    FieldUpload: () => m(FieldUpload, {label: 'Files', model: signal<File[]>([])}),
    FieldWeek: () => m(FieldWeek, {label: 'Week', model: signal<string | null>('2026-W47')}),
    FilterBar: () =>
        m(FilterBar, {
            filters: [
                {key: 'q', kind: 'text', label: 'Search'},
                {key: 'open', kind: 'boolean', label: 'Open'},
                {key: 'price', kind: 'number-range', label: 'Price'},
            ],
            model: signal({open: true, q: 'gin'}),
        }),
    Grid: () => m(Grid, {min: '10rem'}, m('div', 'a')),
    Icon: () => m(Icon, {name: 'check'}),
    Inline: () => m(Inline, m('span', 'a')),
    Link: () => m(Link, {href: '/orders'}, 'Orders'),
    ContextMenu: () => m(ContextMenu, {items: [{label: 'Edit'}], model: signal<{x: number; y: number} | null>(null)}),
    Menu: () =>
        m(Menu, {items: [{label: 'Edit'}, 'separator', {label: 'Delete', tone: 'danger'}], trigger: m(Button, 'Actions')}),
    NavGroup: () => m(NavGroup, {title: 'Group'}, m(NavItem, {active: true, href: '/'}, 'Home')),
    Pagination: () => m(Pagination, {model: signal(3), pages: 10}),
    Popover: () => m(Popover, {model: open, trigger: m(Button, 'Open')}, 'Body'),
    Progress: () => m(Progress, {label: 'Upload', value: 40}),
    Shell: () => m(Shell, {header: m(ShellMenuButton, {model: signal(false)}), nav: 'Nav'}, 'Main'),
    Spinner: () => m(Spinner),
    Stack: () => m(Stack, m('div', 'a')),
    Stepper: () =>
        m(Stepper<string>, {
            model: signal('b'),
            steps: [
                {key: 'a', label: 'A'},
                {key: 'b', label: 'B'},
            ],
        }),
    Table: () => m(Table<{id: number}>, {columns: [{key: 'id', label: 'Id'}], rowKey: (r) => r.id, rows: [{id: 1}]}),
    Tabs: () => m(Tabs<string>, {model: signal('a'), tabs: [{content: () => 'A', key: 'a', label: 'A'}]}),
    ThemeSwitch: () => m(ThemeSwitch, {model: signal<Theme>('system')}),
    Toaster: () => m(Toaster, {model: signal<Toast[]>([{id: 1, message: 'Saved'}])}),
    Tooltip: () => m(Tooltip, {content: 'Tip'}, m(Button, 'Hover')),
}

describe('components render on the server', () => {
    for (const [name, specimen] of Object.entries(SPECIMENS)) {
        test(name, async () => {
            const html = await render(specimen())
            expect(html.length).toBeGreaterThan(0)
            expect(html).not.toContain('undefined')
        })
    }

    test('each request numbers its ids from 1', async () => {
        const first = await render(m(FieldText, {label: 'Name', model: text}))
        const second = await render(m(FieldText, {label: 'Name', model: text}))
        expect(first).toContain('id="m-1"')
        expect(second).toBe(first)
    })
})
