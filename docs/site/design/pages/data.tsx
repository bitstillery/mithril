import m, {signal} from '../../../../src/index'
import {
    Badge,
    Button,
    ColumnPicker,
    DataGrid,
    FilterBar,
    Inline,
    Link,
    NO_SELECTION,
    Stack,
    confirm,
    isSelected,
    toast,
} from '../../../../src/components'

import {Rules, Specimen} from '../frame'
import {toasts} from '../state'

import type {
    FilterDefinition,
    Filters,
    GridColumn,
    GridSelection,
    Range,
    RowKey,
    TableSort,
    Tone,
} from '../../../../src/components'
import type {Children} from '../../../../src/render/vnode'
import type {GuidePage} from '../frame'

type Status = 'draft' | 'open' | 'shipped' | 'cancelled'

interface Order {
    amount: number
    customer: string
    date: string
    id: number
    paid: boolean
    status: Status
}

const CUSTOMERS = ['Northwind', 'Contoso', 'Fabrikam', 'Tailspin', 'Wingtip', 'Litware', 'Adventure Works', 'Proseware']
const STATUSES: Status[] = ['draft', 'open', 'shipped', 'cancelled']
const STATUS_TONE: Record<Status, Tone> = {cancelled: 'danger', draft: 'neutral', open: 'info', shipped: 'success'}

/** A deterministic dataset, so screenshots compare. */
const ORDERS: Order[] = Array.from({length: 240}, (_, i) => {
    const day = 1 + ((i * 7) % 28)
    const month = 1 + ((i * 5) % 11)
    return {
        amount: Math.round(((i * 9301 + 49297) % 233280) / 23.328) / 10,
        customer: CUSTOMERS[i % CUSTOMERS.length]!,
        date: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        id: 1000 + i,
        paid: i % 3 !== 0,
        status: STATUSES[(i * 3) % STATUSES.length]!,
    }
})

const PAGE = 25
const filters = signal<Filters>({})
const sort = signal<TableSort | null>({dir: 'desc', key: 'date'})
const selection = signal<GridSelection>(NO_SELECTION)
const expanded = signal<readonly RowKey[]>([])
const hidden = signal<readonly string[]>([])
const loaded = signal(PAGE)
const loading = signal(false)

const money = new Intl.NumberFormat('en-GB', {currency: 'EUR', style: 'currency'})
const day = new Intl.DateTimeFormat('en-GB', {dateStyle: 'medium', timeZone: 'UTC'})

/** What the server would do: filter, then sort. */
function matching(): Order[] {
    const f = filters.value
    const q = typeof f.q === 'string' ? f.q.toLowerCase() : ''
    const statuses = (f.status as Status[] | undefined) ?? []
    const amount = f.amount as Range<number> | undefined
    const period = f.period as Range<string> | undefined
    const rows = ORDERS.filter(
        (o) =>
            (!q || o.customer.toLowerCase().includes(q) || String(o.id).includes(q)) &&
            (statuses.length === 0 || statuses.includes(o.status)) &&
            (f.paid == null || o.paid === f.paid) &&
            (amount?.from == null || o.amount >= amount.from) &&
            (amount?.to == null || o.amount <= amount.to) &&
            (period?.from == null || o.date >= period.from) &&
            (period?.to == null || o.date <= period.to),
    )
    const by = sort.value
    if (!by) return rows
    const dir = by.dir === 'asc' ? 1 : -1
    return rows.toSorted((a, b) => {
        const x = a[by.key as keyof Order]
        const y = b[by.key as keyof Order]
        return (x < y ? -1 : x > y ? 1 : 0) * dir
    })
}

const FILTERS: FilterDefinition[] = [
    {key: 'q', kind: 'text', label: 'Search', placeholder: 'Customer or order number'},
    {
        key: 'status',
        kind: 'multi',
        label: 'Status',
        options: STATUSES.map((s) => ({label: s[0]!.toUpperCase() + s.slice(1), value: s})),
    },
    {key: 'paid', kind: 'boolean', label: 'Paid'},
    {key: 'amount', kind: 'number-range', label: 'Amount', unit: '€'},
    {key: 'period', kind: 'date-range', label: 'Ordered'},
]

const COLUMNS: GridColumn<Order>[] = [
    {cell: (o) => <strong>#{o.id}</strong>, hideable: false, key: 'id', label: 'Order', sortable: true, width: '7rem'},
    {key: 'customer', label: 'Customer', sortable: true, truncate: true},
    {cell: (o) => day.format(new Date(`${o.date}T00:00:00Z`)), key: 'date', label: 'Ordered', sortFirst: 'desc', sortable: true},
    {cell: (o) => <Badge tone={STATUS_TONE[o.status]}>{o.status}</Badge>, key: 'status', label: 'Status'},
    {align: 'end', cell: (o) => money.format(o.amount), key: 'amount', label: 'Amount', sortFirst: 'desc', sortable: true},
    {
        cell: (o) =>
            o.paid ? (
                <Badge dot tone='success'>
                    Paid
                </Badge>
            ) : (
                <Badge dot tone='warning'>
                    Due
                </Badge>
            ),
        key: 'paid',
        label: 'Payment',
    },
]

/** The page size grows like an infinite list's: a fresh query starts at one page again. */
function loadMore(): void {
    loading.value = true
    setTimeout(() => {
        loaded.value += PAGE
        loading.value = false
    }, 500)
}

let lastQuery = ''
function grid(): Children {
    const query = JSON.stringify([filters.value, sort.value])
    if (query !== lastQuery) {
        lastQuery = query
        loaded.value = PAGE
        selection.value = NO_SELECTION
    }
    const rows = matching()
    const shown = rows.slice(0, loaded.value)
    return (
        <Stack gap={5}>
            <Specimen
                code={`<FilterBar filters={FILTERS} model={filters} />\n<DataGrid columns={COLUMNS} detail={…} expanded={expanded} hasMore={…} hidden={hidden}\n    onloadmore={loadMore} rowKey={(o) => o.id} rows={shown} selection={selection} sort={sort} total={rows.length} />`}
                models={{filters: () => filters.value, selection: () => selection.value, sort: () => sort.value}}
                subtitle='The grid draws and reports: filtering, sorting and fetching stay the app’s, which reads the models the grid writes. Scroll to the end to load the next page.'
                title='Data grid'
            >
                <Stack gap={3}>
                    <Inline align='end' gap={3} justify='between'>
                        <FilterBar filters={FILTERS} locale='nl-NL' model={filters} />
                        <ColumnPicker columns={COLUMNS} model={hidden} />
                    </Inline>
                    <DataGrid<Order>
                        columns={COLUMNS}
                        detail={(o) => (
                            <span>
                                {o.customer} ordered on {day.format(new Date(`${o.date}T00:00:00Z`))};{' '}
                                {o.paid ? 'paid' : 'not paid yet'}.
                            </span>
                        )}
                        expanded={expanded}
                        hasMore={shown.length < rows.length}
                        height='28rem'
                        hidden={hidden}
                        label='Orders'
                        loading={loading.value}
                        onloadmore={loadMore}
                        rowKey={(o) => o.id}
                        rowLabel={(o) => `order ${o.id}`}
                        rowTone={(o) => (o.status === 'cancelled' ? 'danger' : undefined)}
                        rows={shown}
                        selection={selection}
                        selectionActions={
                            <Button
                                onclick={async () => {
                                    const count = selection.value.all
                                        ? rows.filter((o) => isSelected(selection.value, o.id)).length
                                        : selection.value.keys.length
                                    const yes = await confirm({
                                        confirmLabel: 'Cancel orders',
                                        message: `Cancel ${count} orders? Their customers are told.`,
                                        title: 'Cancel orders',
                                        tone: 'danger',
                                    })
                                    if (yes) toast(toasts, {message: `${count} orders cancelled`, tone: 'success'})
                                }}
                                size='sm'
                                tone='danger'
                                variant='soft'
                            >
                                Cancel orders
                            </Button>
                        }
                        sort={sort}
                        total={rows.length}
                    />
                </Stack>
            </Specimen>
            <Rules
                do={[
                    'Keep filters, sort and selection in models, so a link or a reload can restore them.',
                    'Give rows a name with rowLabel: “Select order 1042” beats “Select row 3”.',
                ]}
                dont={[
                    'Sort or filter rows in the grid: the server knows rows the grid hasn’t loaded.',
                    'Use the grid for a short static list — that is Table.',
                ]}
            />
        </Stack>
    )
}

function links(): Children {
    return (
        <Stack gap={5}>
            <Specimen
                code={`<Link href='/design/overview'>Overview</Link>\n<Link href='https://example.com' target='_blank'>Elsewhere</Link>`}
                subtitle='A route path routes inside the app and marks itself aria-current while its page shows; a URL with a scheme is a plain anchor.'
                title='Link'
            >
                <Inline gap={5}>
                    <Link href='/link'>This page</Link>
                    <Link href='/overview'>Overview</Link>
                    <Link href='https://example.com' target='_blank'>
                        example.com
                    </Link>
                    <Link href='/overview' tone='danger'>
                        A danger link
                    </Link>
                    <Link disabled href='/overview'>
                        Disabled
                    </Link>
                </Inline>
            </Specimen>
            <Specimen
                code={`if (await confirm({message: 'It can’t be undone.', title: 'Delete project?', tone: 'danger'})) …`}
                subtitle='A question in a dialog, answered with a promise. A destructive one starts on Cancel, so a reflexive Enter doesn’t do it.'
                title='confirm()'
            >
                <Inline gap={3}>
                    <Button
                        onclick={async () => {
                            const yes = await confirm({
                                confirmLabel: 'Delete',
                                message: 'The project and its 12 files are deleted. This can’t be undone.',
                                title: 'Delete project?',
                                tone: 'danger',
                            })
                            toast(toasts, {message: yes ? 'Deleted' : 'Kept', tone: yes ? 'danger' : 'info'})
                        }}
                        tone='danger'
                    >
                        Delete…
                    </Button>
                    <Button onclick={() => confirm({cancel: false, message: 'Your changes are saved.', title: 'Saved'})}>
                        Acknowledge
                    </Button>
                </Inline>
            </Specimen>
        </Stack>
    )
}

export const DATA: GuidePage[] = [
    {
        icon: 'table',
        intro: 'A collection to work through: filter, sort, select, load more.',
        slug: 'data-grid',
        title: 'Data grid',
        view: grid,
    },
    {icon: 'external-link', intro: 'Navigation and asking before acting.', slug: 'link', title: 'Link and confirm', view: links},
]
