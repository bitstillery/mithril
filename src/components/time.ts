import m from '../index'
import {FieldComponent, cx} from './core'
import {pageLocale} from './date'
import {Button} from './elements'
import {Icon} from './icon'
import {Floating} from './popover'

import type {Children, ComponentVnode as Vnode, Vnode as ElementVnode} from '../render/vnode'
import type {FieldAttrs} from './core'

type Redrawable = Event & {redraw?: boolean}

// ── FieldTime ────────────────────────────────────────────────────────────────

export interface FieldTimeAttrs extends FieldAttrs<string | null> {
    /** The latest time, `HH:MM`. */
    max?: string | undefined
    /** The earliest time, `HH:MM`. */
    min?: string | undefined
    /** Minutes between the times the picker offers; 1 by default. */
    step?: number | undefined
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

export function isTime(value: unknown): value is string {
    return typeof value === 'string' && TIME.test(value)
}

/**
 * A time of day as `HH:MM`, or `null` while empty. The native time input: every evergreen browser has
 * it, it follows the user's 12- or 24-hour clock, and on a phone it is the platform's own picker.
 */
export class FieldTime extends FieldComponent<string | null, FieldTimeAttrs> {
    view({attrs}: Vnode<FieldTimeAttrs>): Children {
        const error = this.error(attrs)
        const control = m(
            'div.m-input',
            m('input.m-input-native', {
                ...this.controlAttrs(attrs, error),
                max: attrs.max,
                min: attrs.min,
                step: attrs.step == null ? undefined : attrs.step * 60,
                type: 'time',
                value: attrs.model.value ?? '',
                onchange: (event: Event) => {
                    const value = (event.currentTarget as HTMLInputElement).value.slice(0, 5)
                    this.commit(attrs, isTime(value) ? value : null)
                },
            }),
        )
        return this.field(attrs, error, control)
    }
}

// ── Months and weeks ─────────────────────────────────────────────────────────

function utcDate(year: number, month: number, day: number): Date {
    const date = new Date(0)
    date.setUTCFullYear(year, month - 1, day)
    return date
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0')

function currentYear(): number {
    return new Date().getFullYear()
}

/** `YYYY-MM`. */
export function isMonth(value: unknown): value is string {
    return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

/** `YYYY-Www`, an ISO 8601 week. */
export function isWeek(value: unknown): value is string {
    if (typeof value !== 'string') return false
    const match = /^(\d{4})-W(\d{2})$/.exec(value)
    return !!match && Number(match[2]) >= 1 && Number(match[2]) <= weeksInYear(Number(match[1]))
}

/** 53 for a year whose 1 January is a Thursday, or a Wednesday in a leap year; 52 otherwise. */
export function weeksInYear(year: number): number {
    const jan1 = utcDate(year, 1, 1).getUTCDay()
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
    return jan1 === 4 || (leap && jan1 === 3) ? 53 : 52
}

/** The ISO week a `YYYY-MM-DD` date falls in; its year can differ from the date's around new year. */
export function isoWeek(iso: string): string {
    const [year, month, day] = iso.split('-').map(Number) as [number, number, number]
    const date = utcDate(year, month, day)
    // The week belongs to the year its Thursday falls in.
    const thursday = new Date(date)
    thursday.setUTCDate(date.getUTCDate() + 3 - ((date.getUTCDay() + 6) % 7))
    const weekYear = thursday.getUTCFullYear()
    const week = Math.floor((thursday.getTime() - utcDate(weekYear, 1, 1).getTime()) / 86_400_000 / 7) + 1
    return `${weekYear}-W${pad(week)}`
}

/** The Monday, `YYYY-MM-DD`, that an ISO week starts on. */
export function weekStartDate(week: string): string {
    const year = Number(week.slice(0, 4))
    const n = Number(week.slice(6))
    // 4 January is always in week 1.
    const jan4 = utcDate(year, 1, 4)
    const monday = utcDate(year, 1, 4 - ((jan4.getUTCDay() + 6) % 7) + (n - 1) * 7)
    return `${pad(monday.getUTCFullYear(), 4)}-${pad(monday.getUTCMonth() + 1)}-${pad(monday.getUTCDate())}`
}

function yearOf(token: string): number | null {
    if (/^\d{4}$/.test(token)) return Number(token)
    return null
}

/**
 * A month as a person types it: `11-2026`, `2026/11`, `nov 2026` or the locale's own month name, and
 * the current year when none is given. `null` when it isn't one.
 */
export function parseMonth(text: string, locale?: string, year = currentYear()): string | null {
    const tokens = text
        .trim()
        .toLocaleLowerCase(locale)
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
    if (tokens.length === 0 || tokens.length > 2) return null
    let month: number | null = null
    let found: number | null = null
    const names = [
        new Intl.DateTimeFormat(locale, {month: 'long', timeZone: 'UTC'}),
        new Intl.DateTimeFormat(locale, {month: 'short', timeZone: 'UTC'}),
    ].map((format) => Array.from({length: 12}, (_, i) => format.format(utcDate(2024, i + 1, 1)).toLocaleLowerCase(locale)))
    for (const token of tokens) {
        const asYear = yearOf(token)
        if (asYear != null && found == null) found = asYear
        else if (/^\d{1,2}$/.test(token) && month == null) month = Number(token)
        else if (/^\p{L}{3,}/u.test(token) && month == null) {
            const at = names.map((list) => list.findIndex((name) => name.replace('.', '').startsWith(token))).find((i) => i >= 0)
            if (at == null) return null
            month = at + 1
        } else return null
    }
    if (month == null || month < 1 || month > 12) return null
    return `${pad(found ?? year, 4)}-${pad(month)}`
}

/** `47 2026`, `2026-W47`, `w47` — a week number and a four-digit year in either order, the current year by default. */
export function parseWeek(text: string, year = currentYear()): string | null {
    const tokens = text
        .trim()
        .toLowerCase()
        .replace(/w(?=\d)/g, ' ')
        .split(/[^\d]+/)
        .filter(Boolean)
    if (tokens.length === 0 || tokens.length > 2) return null
    let week: number | null = null
    let found: number | null = null
    for (const token of tokens) {
        const asYear = yearOf(token)
        if (asYear != null && found == null) found = asYear
        else if (/^\d{1,2}$/.test(token) && week == null) week = Number(token)
        else return null
    }
    const value = week == null ? null : `${pad(found ?? year, 4)}-W${pad(week)}`
    return isWeek(value) ? value : null
}

export function formatMonth(month: string, locale?: string): string {
    const date = utcDate(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1)
    return new Intl.DateTimeFormat(locale, {month: 'long', timeZone: 'UTC', year: 'numeric'}).format(date)
}

export interface PeriodLabels {
    /** The picker's name. */
    dialog?: string | undefined
    /** The error for text that isn't one, or is one that can't be chosen. */
    invalid?: string | undefined
    nextYear?: string | undefined
    /** The button that opens the picker. */
    open?: string | undefined
    previousYear?: string | undefined
}

export interface FieldPeriodAttrs extends FieldAttrs<string | null> {
    labels?: PeriodLabels | undefined
    /** Defaults to the page's `lang`, else to the browser's. */
    locale?: string | undefined
    /** The last one that can be chosen, in the model's format. */
    max?: string | undefined
    /** The first one that can be chosen, in the model's format. */
    min?: string | undefined
    placeholder?: string | undefined
}

interface Cell {
    label: string
    /** The accessible name, when the visible label alone is too short to be one. */
    name: string
    value: string
}

/**
 * A field for a period of a year — a month, a week — typed or picked from a grid of the year's
 * periods. The ISO model values sort as strings, so `min`/`max` compare without parsing.
 */
abstract class FieldPeriod<A extends FieldPeriodAttrs> extends FieldComponent<string | null, A> {
    protected override reserveNote = true
    protected abstract columns: number
    protected abstract defaults: Record<keyof PeriodLabels, string>
    protected abstract icon: string

    protected abstract cells(year: number, locale: string | undefined): Cell[]
    protected abstract format(value: string, attrs: A): string
    protected abstract parse(text: string, attrs: A): string | null
    protected abstract today(): string

    private open = false
    private year = currentYear()
    private focused = ''
    private focusPending = false
    private returnFocus = false
    private draft: string | null = null
    private invalid = false
    private seen: string | null = null
    private pressedOpen = false
    private floating = new Floating()
    private box: HTMLElement | null = null
    private button: HTMLElement | null = null
    private panel: HTMLElement | null = null

    override oninit(vnode: Vnode<A>): void {
        super.oninit(vnode)
        this.seen = vnode.attrs.model.value
    }

    override onremove(): void {
        this.floating.hide()
    }

    private labels(attrs: A): Record<keyof PeriodLabels, string> {
        const given = attrs.labels ?? {}
        return {
            dialog: given.dialog ?? this.defaults.dialog,
            invalid: given.invalid ?? this.defaults.invalid,
            nextYear: given.nextYear ?? this.defaults.nextYear,
            open: given.open ?? this.defaults.open,
            previousYear: given.previousYear ?? this.defaults.previousYear,
        }
    }

    private selectable(attrs: A, value: string): boolean {
        return (attrs.min == null || value >= attrs.min) && (attrs.max == null || value <= attrs.max)
    }

    private write(attrs: A, value: string | null): void {
        this.seen = value
        if (value !== attrs.model.value) this.commit(attrs, value)
    }

    private accept(attrs: A, text: string): void {
        const value = text.trim() ? this.parse(text, attrs) : null
        this.invalid = text.trim() !== '' && (value == null || !this.selectable(attrs, value))
        this.draft = this.invalid ? text : null
        this.write(attrs, this.invalid ? null : value)
    }

    private show(attrs: A): void {
        this.focused = attrs.model.value ?? this.today()
        this.year = Number(this.focused.slice(0, 4))
        this.open = true
        this.focusPending = true
    }

    private close(returnFocus: boolean): void {
        this.open = false
        this.returnFocus = returnFocus
    }

    private select(attrs: A, value: string): void {
        if (!this.selectable(attrs, value)) return
        this.draft = null
        this.invalid = false
        this.close(true)
        this.write(attrs, value)
    }

    private sync(): void {
        const {box, panel} = this
        if (box && panel && typeof panel.showPopover === 'function') {
            if (this.open && !this.floating.open) this.floating.show(box, panel, {placement: 'bottom-end'})
            else if (this.open) this.floating.update()
            else this.floating.hide()
        }
        if (this.button) {
            this.button.setAttribute('aria-expanded', this.open ? 'true' : 'false')
            this.button.setAttribute('aria-haspopup', 'dialog')
            this.button.setAttribute('aria-controls', `${this.id}-picker`)
            if (!this.open && this.returnFocus) this.button.focus()
        }
        this.returnFocus = false
    }

    view({attrs}: Vnode<A>): Children {
        if (attrs.model.value !== this.seen) {
            this.seen = attrs.model.value
            this.draft = null
            this.invalid = false
        }
        const labels = this.labels(attrs)
        const error = this.error(attrs) || (this.invalid ? labels.invalid : null)
        const value = attrs.model.value
        const text = this.draft ?? (value == null ? '' : this.format(value, attrs))

        const box = m(
            'div.m-input',
            {
                oncreate: ({dom}: ElementVnode) => {
                    this.box = dom as HTMLElement
                },
            },
            m('input.m-input-native', {
                ...this.controlAttrs(attrs, error),
                autocomplete: 'off',
                placeholder: attrs.placeholder,
                type: 'text',
                value: text,
                onchange: (event: Event) => this.accept(attrs, (event.currentTarget as HTMLInputElement).value),
                oninput: (event: Redrawable) => {
                    event.redraw = false
                    this.draft = (event.currentTarget as HTMLInputElement).value
                },
                onkeydown: (event: KeyboardEvent & Redrawable) => {
                    if (event.key === 'ArrowDown' && event.altKey && !this.open) {
                        event.preventDefault()
                        this.show(attrs)
                    } else event.redraw = false
                },
            }),
            m(
                'span.m-date-toggle',
                {
                    onpointerdown: (event: Redrawable) => {
                        event.redraw = false
                        this.pressedOpen = this.open
                    },
                    oncreate: ({dom}: ElementVnode) => {
                        this.button = (dom?.firstChild as HTMLElement | null | undefined) ?? null
                        this.sync()
                    },
                },
                m(Button, {
                    'aria-label': labels.open,
                    disabled: attrs.disabled,
                    icon: this.icon,
                    iconOnly: true,
                    size: 'sm',
                    variant: 'ghost',
                    onclick: () => {
                        const pressedOpen = this.pressedOpen
                        this.pressedOpen = false
                        if (pressedOpen && !this.open) return
                        if (this.open) this.close(true)
                        else this.show(attrs)
                    },
                }),
            ),
        )

        const panel = m(
            'div.m-date-panel',
            {
                'aria-label': labels.dialog,
                'aria-modal': 'false',
                id: `${this.id}-picker`,
                popover: 'auto',
                role: 'dialog',
                oncreate: ({dom}: ElementVnode) => {
                    this.panel = dom as HTMLElement
                },
                onupdate: () => this.sync(),
                onbeforetoggle: (event: Redrawable & {newState?: string}) => {
                    if (event.newState !== 'closed' || !this.open) {
                        event.redraw = false
                        return
                    }
                    if (this.panel?.contains(document.activeElement)) this.button?.focus()
                    this.open = false
                },
                onkeydown: (event: KeyboardEvent & Redrawable) => {
                    if (event.key !== 'Escape') {
                        event.redraw = false
                        return
                    }
                    event.preventDefault()
                    event.stopPropagation()
                    this.close(true)
                },
                onfocusout: (event: FocusEvent & Redrawable) => {
                    const to = event.relatedTarget
                    if (to instanceof Node && this.panel && !this.panel.contains(to)) this.close(false)
                    else event.redraw = false
                },
            },
            this.open ? this.picker(attrs, labels) : null,
        )

        return this.field({...attrs, class: cx('m-date', 'm-period', attrs.class)}, error, [box, panel])
    }

    private picker(attrs: A, labels: Record<keyof PeriodLabels, string>): Children {
        const cells = this.cells(this.year, attrs.locale ?? pageLocale())
        const selected = attrs.model.value
        const current = this.today()
        const headingId = `${this.id}-heading`
        if (!cells.some((cell) => cell.value === this.focused)) {
            this.focused = cells.find((cell) => cell.value.slice(5) === this.focused.slice(5))?.value ?? cells[0]!.value
        }
        const atMin = attrs.min != null && cells[0]!.value <= attrs.min
        const atMax = attrs.max != null && cells.at(-1)!.value >= attrs.max
        const goYear = (years: number) => {
            this.year += years
            const at = this.cells(this.year, attrs.locale ?? pageLocale())
            this.focused = at.find((cell) => cell.value.slice(5) === this.focused.slice(5))?.value ?? at.at(-1)!.value
        }
        const nav = (label: string, icon: string, years: number, disabled: boolean) =>
            m(Button, {
                'aria-label': label,
                disabled,
                icon: m(Icon, {name: icon}),
                iconOnly: true,
                size: 'sm',
                variant: 'ghost',
                onclick: () => goYear(years),
            })
        const refocus = ({dom}: ElementVnode) => {
            if (!this.focusPending) return
            this.focusPending = false
            ;(dom as HTMLElement).focus()
        }
        const rows: Cell[][] = []
        for (let i = 0; i < cells.length; i += this.columns) rows.push(cells.slice(i, i + this.columns))

        return [
            m('div.m-date-head', [
                nav(labels.previousYear, 'chevron-left', -1, atMin),
                m('h2.m-date-heading', {'aria-live': 'polite', id: headingId}, String(this.year)),
                nav(labels.nextYear, 'chevron-right', 1, atMax),
            ]),
            m(
                'table.m-period-grid',
                {
                    'aria-labelledby': headingId,
                    'data-columns': this.columns,
                    role: 'grid',
                    onkeydown: (event: KeyboardEvent & Redrawable) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            this.select(attrs, this.focused)
                            return
                        }
                        if (event.key === 'PageUp' || event.key === 'PageDown') {
                            event.preventDefault()
                            goYear(event.key === 'PageUp' ? -1 : 1)
                            this.focusPending = true
                            return
                        }
                        const index = cells.findIndex((cell) => cell.value === this.focused)
                        const rtl = getComputedStyle(event.currentTarget as Element).direction === 'rtl'
                        const moves: Record<string, number> = {
                            ArrowDown: index + this.columns,
                            ArrowLeft: index + (rtl ? 1 : -1),
                            ArrowRight: index + (rtl ? -1 : 1),
                            ArrowUp: index - this.columns,
                            End: cells.length - 1,
                            Home: 0,
                        }
                        const to = moves[event.key]
                        if (to == null) {
                            event.redraw = false
                            return
                        }
                        event.preventDefault()
                        this.focused = cells[Math.max(0, Math.min(cells.length - 1, to))]!.value
                        this.focusPending = true
                    },
                },
                m(
                    'tbody',
                    rows.map((row) =>
                        m(
                            'tr',
                            row.map((cell) => {
                                const focused = cell.value === this.focused
                                return m(
                                    'td.m-period-cell',
                                    {
                                        'aria-current': cell.value === current ? 'date' : undefined,
                                        'aria-disabled': this.selectable(attrs, cell.value) ? undefined : 'true',
                                        'aria-label': cell.name,
                                        'aria-selected': cell.value === selected ? 'true' : undefined,
                                        'data-value': cell.value,
                                        tabindex: focused ? 0 : -1,
                                        oncreate: focused ? refocus : undefined,
                                        onupdate: focused ? refocus : undefined,
                                        onclick: () => this.select(attrs, cell.value),
                                    },
                                    cell.label,
                                )
                            }),
                        ),
                    ),
                ),
            ),
        ]
    }
}

export type FieldMonthAttrs = FieldPeriodAttrs

/** A month, as `YYYY-MM` or `null` while empty: typed as a number or the locale's name, or picked from the year. */
export class FieldMonth extends FieldPeriod<FieldMonthAttrs> {
    protected columns = 3
    protected icon = 'calendar'
    protected defaults = {
        dialog: 'Choose month',
        invalid: 'Enter a valid month',
        nextYear: 'Next year',
        open: 'Choose month',
        previousYear: 'Previous year',
    }

    protected cells(year: number, locale: string | undefined): Cell[] {
        const short = new Intl.DateTimeFormat(locale, {month: 'short', timeZone: 'UTC'})
        return Array.from({length: 12}, (_, i) => {
            const value = `${pad(year, 4)}-${pad(i + 1)}`
            return {label: short.format(utcDate(year, i + 1, 1)), name: formatMonth(value, locale), value}
        })
    }

    protected format(value: string, attrs: FieldMonthAttrs): string {
        return isMonth(value) ? formatMonth(value, attrs.locale ?? pageLocale()) : value
    }

    protected parse(text: string, attrs: FieldMonthAttrs): string | null {
        return parseMonth(text, attrs.locale ?? pageLocale())
    }

    protected today(): string {
        const now = new Date()
        return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}`
    }
}

export interface FieldWeekAttrs extends FieldPeriodAttrs {
    /** How a week reads in the box and to a screen reader; "Week 47, 2026" by default. */
    formatWeek?: ((week: number, year: number) => string) | undefined
}

/**
 * An ISO 8601 week, as `YYYY-Www` or `null` while empty: weeks start on Monday and week 1 holds the
 * year's first Thursday, which is what a planning week means in most of Europe.
 */
export class FieldWeek extends FieldPeriod<FieldWeekAttrs> {
    protected columns = 7
    protected icon = 'calendar'
    protected defaults = {
        dialog: 'Choose week',
        invalid: 'Enter a valid week',
        nextYear: 'Next year',
        open: 'Choose week',
        previousYear: 'Previous year',
    }
    private formatWeek: (week: number, year: number) => string = (week, year) => `Week ${week}, ${year}`

    override view(vnode: Vnode<FieldWeekAttrs>): Children {
        if (vnode.attrs.formatWeek) this.formatWeek = vnode.attrs.formatWeek
        return super.view(vnode)
    }

    protected cells(year: number, locale: string | undefined): Cell[] {
        const range = new Intl.DateTimeFormat(locale, {day: 'numeric', month: 'short', timeZone: 'UTC'})
        return Array.from({length: weeksInYear(year)}, (_, i) => {
            const value = `${pad(year, 4)}-W${pad(i + 1)}`
            const start = weekStartDate(value)
            const from = utcDate(Number(start.slice(0, 4)), Number(start.slice(5, 7)), Number(start.slice(8)))
            const to = new Date(from)
            to.setUTCDate(from.getUTCDate() + 6)
            return {label: String(i + 1), name: `${this.formatWeek(i + 1, year)}: ${range.formatRange(from, to)}`, value}
        })
    }

    protected format(value: string): string {
        return isWeek(value) ? this.formatWeek(Number(value.slice(6)), Number(value.slice(0, 4))) : value
    }

    protected parse(text: string): string | null {
        return parseWeek(text)
    }

    protected today(): string {
        const now = new Date()
        return isoWeek(`${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`)
    }
}
