import {signal, state} from '../../../src/index'
import {storedTheme} from '../../../src/components'
import {email, maxLength, minLength, required, url, validation, validations} from '../../../src/validation'

import type {Range, TableSort, Theme, Toast} from '../../../src/components'

/*
 * Every value the guide's specimens are bound to. A specimen passes `$s.$key` — the signal — as its
 * `model` and prints `$s.key` beside it, so what a component writes shows the moment it writes it.
 */

export type Role = 'admin' | 'editor' | 'viewer'

export interface Account {
    active: boolean
    edits: number
    id: number
    name: string
    role: Role
}

const query = new URLSearchParams(typeof location === 'undefined' ? '' : location.search)

export const $s = state(
    {
        advanced: false,
        autosave: false,
        bio: 'Writes the first program, for a machine nobody has built yet.',
        city: null as string | null,
        confirm: false,
        country: null as string | null,
        dialog: query.has('dialog'),
        email: '',
        faq: false,
        frame: 'desktop',
        menuOpen: false,
        month: '2026-11' as string | null,
        name: 'Ada Lovelace',
        newsletter: true,
        notifications: true,
        opacity: 0.8,
        page: 4,
        password: '',
        pillTab: 'all',
        plan: 'monthly' as string | null,
        popover: false,
        price: 1249.5 as number | null,
        quantity: 3 as number | null,
        role: 'editor' as Role,
        search: '',
        size: 'md',
        start: '2026-11-17' as string | null,
        step: 'address',
        tab: 'overview',
        terms: false,
        time: '09:30' as string | null,
        tip: 2.5 as number | null,
        upload: 42,
        view: 'map',
        volume: 65,
        week: '2026-W47' as string | null,
        weight: 1234.5 as number | null,
    },
    'guide',
)

// Not in `state()`: an array or object there becomes a nested state, and these are replaced whole.
/** The cases filter in the range slider specimen: open at both ends until a thumb moves. */
export const cases = signal<Range<number>>({from: 40, to: null})

export const tags = signal<string[]>(['signals', 'ssr'])
export const languages = signal<string[]>(['nl', 'en'])
export const files = signal<File[]>([])
export const sort = signal<TableSort | null>({dir: 'asc', key: 'name'})
export const toasts = signal<Toast[]>([])
export const priceRange = signal<Range<number>>({from: 10, to: 50})
export const period = signal<Range<string>>({from: '2026-11-01', to: null})
const pinned = query.get('theme')
export const theme = signal<Theme>(pinned === 'light' || pinned === 'dark' ? pinned : storedTheme())

/** The brand seeds the header's controls write onto the document, as an app re-brands. */
export const brand = state(
    {
        brandChroma: 0.12,
        brandHue: 250,
        neutralChroma: 0.012,
        neutralHue: 250,
        preset: 'default',
    },
    'guide.brand',
)

export const accounts: Account[] = [
    {active: true, edits: 42, id: 1, name: 'Ada Lovelace', role: 'admin'},
    {active: true, edits: 17, id: 2, name: 'Charles Babbage', role: 'editor'},
    {active: false, edits: 88, id: 3, name: 'Grace Hopper', role: 'editor'},
    {active: true, edits: 3, id: 4, name: 'Alan Turing', role: 'viewer'},
    {active: true, edits: 0, id: 5, name: 'Katherine Johnson', role: 'viewer'},
]

export const COUNTRIES = [
    {label: 'Belgium', value: 'be'},
    {label: 'Curaçao', value: 'cw'},
    {label: 'Denmark', value: 'dk'},
    {label: 'France', value: 'fr'},
    {label: 'Germany', value: 'de'},
    {label: 'Iceland', value: 'is'},
    {label: 'Japan', value: 'jp'},
    {label: 'Netherlands', value: 'nl'},
    {label: 'Norway', value: 'no'},
    {label: 'Portugal', value: 'pt'},
    {label: 'São Tomé and Príncipe', value: 'st'},
    {label: 'Spain', value: 'es'},
    {label: 'Sweden', value: 'se'},
    {label: 'United Kingdom', value: 'gb'},
    {label: 'United States', value: 'us'},
]

// ── Validation ───────────────────────────────────────────────────────────────

export const $signup = state(
    {
        age: null as number | null,
        confirm: '',
        email: '',
        password: '',
        plan: null as string | null,
        postcode: '',
        terms: false,
        username: '',
        website: '',
    },
    'guide.signup',
)
export const interests = signal<string[]>([])
export const menuPoint = signal<{x: number; y: number} | null>(null)

export const $v = validations({
    age: validation($signup.$age).required().integer().min(16, 'You must be 16 or older').max(130),
    confirm: validation($signup.$confirm).required().matches($signup.$password, 'The passwords differ'),
    email: validation($signup.$email, [required, email]),
    interests: validation(interests).minItems(1).maxItems(5),
    password: validation($signup.$password)
        .required()
        .minLength(10)
        .check((v) => /\d/.test(v) && /[a-z]/i.test(v), 'Mix letters and digits'),
    plan: validation($signup.$plan, [required]),
    postcode: validation($signup.$postcode).pattern(/^\d{4}\s?[A-Z]{2}$/i, 'A postcode like 9711 AB'),
    terms: validation($signup.$terms).required('Accept the terms to continue'),
    username: validation($signup.$username, [required, minLength(3), maxLength(20)]).pattern(
        /^[a-z0-9_]+$/,
        'Lowercase letters, digits and _ only',
    ),
    website: validation($signup.$website, [url]),
})

/** The rules of single fields shown in other specimens. */
export const $demo = validations({
    email: validation($s.$email).required('An email address is required').email(),
    terms: validation($s.$terms).required('Required to continue'),
})

if (query.has('validate')) $v.validate()
