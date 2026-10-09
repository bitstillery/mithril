import {signal, state} from '../../src/index'
import {storedTheme} from '../../src/components'

import type {TableSort, Theme, Toast} from '../../src/components'

export type Role = 'admin' | 'builder' | 'player'

export interface Account {
    id: number
    name: string
    role: Role
    builds: number
    active: boolean
}

/**
 * Every value the sandbox's components are bound to, in one named state. Each specimen passes
 * `$s.$key` — the raw signal — as its `model`, and prints `$s.key` beside it, so what the component
 * wrote is visible the moment it writes it.
 */
export const $s = state(
    {
        name: 'Ada Lovelace',
        email: '',
        password: '',
        search: '',
        bio: 'Writes the first program, for a machine nobody has built yet.',
        notes: '',
        quantity: 3 as number | null,
        price: 12.5 as number | null,
        newsletter: true,
        terms: false,
        notifications: true,
        autosave: false,
        role: 'builder' as Role,
        plan: 'monthly' as string | null,
        city: null as string | null,
        view: 'map',
        size: 'md',
        volume: 65,
        opacity: 0.8,
        tab: 'overview',
        pillTab: 'all',
        advanced: false,
        faq: false,
        // `?dialog` opens it on load, for a screenshot of it.
        dialog: new URLSearchParams(location.search).has('dialog'),
        confirm: false,
        upload: 42,
    },
    'sandbox',
)

// Not in `state()`: an array or object there becomes a nested state, and these are replaced whole.
export const tags = signal<string[]>(['mithril', 'signals'])
export const sort = signal<TableSort | null>({key: 'name', dir: 'asc'})
export const toasts = signal<Toast[]>([])
// `?theme=dark` pins a theme for one visit, as a link to a screenshot wants.
const pinned = new URLSearchParams(location.search).get('theme')
export const theme = signal<Theme>(pinned === 'light' || pinned === 'dark' ? pinned : storedTheme())

export const accounts: Account[] = [
    {id: 1, name: 'Ada Lovelace', role: 'admin', builds: 42, active: true},
    {id: 2, name: 'Charles Babbage', role: 'builder', builds: 17, active: true},
    {id: 3, name: 'Grace Hopper', role: 'builder', builds: 88, active: false},
    {id: 4, name: 'Alan Turing', role: 'player', builds: 3, active: true},
    {id: 5, name: 'Katherine Johnson', role: 'player', builds: 0, active: true},
]
