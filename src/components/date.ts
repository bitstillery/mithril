import m from '../index'
import {FieldComponent, cx} from './core'
import {Button} from './elements'
import {Icon} from './icon'
import {Floating} from './popover'

import type {Children, ComponentVnode as Vnode, Vnode as ElementVnode} from '../render/vnode'
import type {FieldAttrs} from './core'

/*
 * Dates are ISO `YYYY-MM-DD` strings throughout, and every calculation goes through a `Date` at UTC
 * midnight that is only ever read back with the `getUTC*` methods and formatted with `timeZone: 'UTC'`:
 * no local offset can turn the 5th into the 4th.
 */

// ── Date arithmetic ──────────────────────────────────────────────────────────

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/

interface Ymd {
    year: number
    month: number
    day: number
}

function utc(year: number, month: number, day: number): Date {
    const date = new Date(0)
    // `Date.UTC` maps years 0–99 to 1900–1999; `setUTCFullYear` doesn't.
    date.setUTCFullYear(year, month - 1, day)
    return date
}

function fromUtc(date: Date): string {
    const year = String(date.getUTCFullYear()).padStart(4, '0')
    const month = String(date.getUTCMonth() + 1).padStart(2, '0')
    const day = String(date.getUTCDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

export function daysInMonth(year: number, month: number): number {
    return utc(year, month + 1, 0).getUTCDate()
}

function valid(year: number, month: number, day: number): boolean {
    return year >= 1 && year <= 9999 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)
}

function split(iso: string): Ymd | null {
    const match = ISO.exec(iso)
    if (!match) return null
    const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
    return valid(year, month, day) ? {year, month, day} : null
}

/** Whether `value` is a real calendar date written as `YYYY-MM-DD`. */
export function isIsoDate(value: unknown): value is string {
    return typeof value === 'string' && split(value) != null
}

function ymd(iso: string): Ymd {
    return split(iso) ?? {year: 1970, month: 1, day: 1}
}

export function addDays(iso: string, days: number): string {
    const {year, month, day} = ymd(iso)
    return fromUtc(utc(year, month, day + days))
}

/** Moves by whole months, keeping the day where the target month has it: 31 January + 1 is 28 or 29 February. */
export function addMonths(iso: string, months: number): string {
    const {year, month, day} = ymd(iso)
    const total = year * 12 + month - 1 + months
    const toYear = Math.floor(total / 12)
    const toMonth = total - toYear * 12 + 1
    return fromUtc(utc(toYear, toMonth, Math.min(day, daysInMonth(toYear, toMonth))))
}

/** 0 for Sunday to 6 for Saturday. */
export function weekday(iso: string): number {
    const {year, month, day} = ymd(iso)
    return utc(year, month, day).getUTCDay()
}

export function startOfWeek(iso: string, firstDayOfWeek: number): string {
    return addDays(iso, -((weekday(iso) - firstDayOfWeek + 7) % 7))
}

export function clampDate(iso: string, min?: string, max?: string): string {
    if (min != null && iso < min) return min
    if (max != null && iso > max) return max
    return iso
}

/** The local date on this device, which is the user's "today" wherever the server is. */
export function todayIso(): string {
    const now = new Date()
    return fromUtc(utc(now.getFullYear(), now.getMonth() + 1, now.getDate()))
}

/**
 * Where a key pressed in the calendar grid moves the focused day, or `null` for a key it doesn't
 * handle: arrows a day or a week, PageUp/PageDown a month (a year with Shift), Home/End the week's
 * first and last day. In a right-to-left calendar the left and right arrows swap.
 */
export function moveDate(
    iso: string,
    key: string,
    options: {firstDayOfWeek: number; rtl?: boolean; shift?: boolean},
): string | null {
    const back = options.rtl ? 1 : -1
    switch (key) {
        case 'ArrowLeft':
            return addDays(iso, back)
        case 'ArrowRight':
            return addDays(iso, -back)
        case 'ArrowUp':
            return addDays(iso, -7)
        case 'ArrowDown':
            return addDays(iso, 7)
        case 'PageUp':
            return addMonths(iso, options.shift ? -12 : -1)
        case 'PageDown':
            return addMonths(iso, options.shift ? 12 : 1)
        case 'Home':
            return startOfWeek(iso, options.firstDayOfWeek)
        case 'End':
            return addDays(startOfWeek(iso, options.firstDayOfWeek), 6)
        default:
            return null
    }
}

// ── Locale ───────────────────────────────────────────────────────────────────

type DatePart = 'day' | 'month' | 'year'

/** The language the page declares on `<html lang>`, or none, which leaves the choice to the browser. */
export function pageLocale(): string | undefined {
    const lang = typeof document === 'undefined' ? '' : document.documentElement?.lang
    try {
        return lang ? Intl.getCanonicalLocales(lang)[0] : undefined
    } catch {
        return undefined
    }
}

function numeric(locale: string | undefined): Intl.DateTimeFormat {
    // Latin digits, so what the box shows is what `parseDate` reads back.
    return new Intl.DateTimeFormat(locale, {
        day: '2-digit',
        month: '2-digit',
        numberingSystem: 'latn',
        timeZone: 'UTC',
        year: 'numeric',
    })
}

function sampleParts(locale: string | undefined): Intl.DateTimeFormatPart[] {
    return numeric(locale).formatToParts(utc(2024, 3, 5))
}

/** The order the locale writes day, month and year in. */
export function dateOrder(locale?: string): DatePart[] {
    const order: DatePart[] = []
    for (const part of sampleParts(locale)) {
        if (part.type === 'day' || part.type === 'month' || part.type === 'year') order.push(part.type)
    }
    return order.length === 3 ? order : ['year', 'month', 'day']
}

/** The locale's numeric pattern spelled out, as `dd-mm-yyyy` for `nl-NL` or `mm/dd/yyyy` for `en-US`. */
export function datePlaceholder(locale?: string): string {
    const spelled: Record<string, string> = {day: 'dd', month: 'mm', year: 'yyyy'}
    return sampleParts(locale)
        .map((part) => spelled[part.type] ?? (part.type === 'literal' ? part.value : ''))
        .join('')
}

/** An ISO date in the locale's numeric format; anything that isn't one is returned as it is. */
export function formatDate(iso: string, locale?: string): string {
    const parts = split(iso)
    return parts ? numeric(locale).format(utc(parts.year, parts.month, parts.day)) : iso
}

/** A typed year as a number: a two-digit one is the year in the century around `today` at most 50 years ahead of it. */
export function expandYear(digits: string, today: string = todayIso()): number {
    let year = Number(digits)
    if (digits.length === 2) {
        const current = ymd(today).year
        year += Math.floor(current / 100) * 100
        if (year > current + 50) year -= 100
        else if (year <= current - 50) year += 100
    }
    return year
}

/**
 * The ISO date that typed text means, or `null` when it means none. Day, month and year are read in
 * the locale's order, between any non-digits; a leading four-digit year (`2024-03-05`) is read as ISO
 * instead, and eight digits without separators in the locale's order. A two-digit year is the one in
 * the century around `today` that is at most 50 years ahead of it.
 */
export function parseDate(text: string, locale?: string, today: string = todayIso()): string | null {
    const trimmed = text.trim()
    let fields = trimmed.split(/\D+/).filter(Boolean)
    const order = dateOrder(locale)
    if (fields.length === 1 && /^\d{8}$/.test(trimmed)) {
        let at = 0
        fields = order.map((part) => {
            const length = part === 'year' ? 4 : 2
            at += length
            return trimmed.slice(at - length, at)
        })
    }
    if (fields.length !== 3) return null
    const parts: DatePart[] = fields[0]?.length === 4 ? ['year', 'month', 'day'] : order
    const value: Record<DatePart, string> = {day: '', month: '', year: ''}
    parts.forEach((part, i) => {
        value[part] = fields[i] ?? ''
    })
    if (value.day.length > 2 || value.month.length > 2 || (value.year.length !== 2 && value.year.length !== 4)) return null
    const year = expandYear(value.year, today)
    const month = Number(value.month)
    const day = Number(value.day)
    return valid(year, month, day) ? fromUtc(utc(year, month, day)) : null
}

/** The locale's first day of the week, 0 for Sunday; Monday where the runtime can't tell. */
export function weekStart(locale?: string): number {
    const tag = new Intl.DateTimeFormat(locale).resolvedOptions().locale
    const info = new Intl.Locale(tag) as Intl.Locale & {
        getWeekInfo?: () => {firstDay: number}
        weekInfo?: {firstDay: number}
    }
    const firstDay = (info.getWeekInfo?.() ?? info.weekInfo)?.firstDay
    return firstDay == null ? 1 : firstDay % 7
}

// ── FieldDate ────────────────────────────────────────────────────────────────

export interface FieldDateLabels {
    /** The calendar dialog's name. */
    calendar?: string | undefined
    /** The error for text that isn't a date, or is a date that can't be chosen. */
    invalid?: string | undefined
    nextMonth?: string | undefined
    nextYear?: string | undefined
    /** The button that opens the calendar. */
    open?: string | undefined
    previousMonth?: string | undefined
    previousYear?: string | undefined
}

type Labels = Record<keyof FieldDateLabels, string>

const LABELS: Labels = {
    calendar: 'Choose date',
    invalid: 'Enter a valid date',
    nextMonth: 'Next month',
    nextYear: 'Next year',
    open: 'Choose date',
    previousMonth: 'Previous month',
    previousYear: 'Previous year',
}

function labelsWith(given: FieldDateLabels | undefined): Labels {
    const labels = {...LABELS}
    for (const key of Object.keys(labels) as Array<keyof Labels>) labels[key] = given?.[key] ?? LABELS[key]
    return labels
}

export interface FieldDateAttrs extends FieldAttrs<string | null> {
    /** 0 for Sunday to 6 for Saturday; defaults to the locale's. */
    firstDayOfWeek?: number | undefined
    /** Days it returns true for can't be typed or picked, as days outside `min` and `max` can't. */
    isDateDisabled?: ((iso: string) => boolean) | undefined
    labels?: FieldDateLabels | undefined
    /** Defaults to the page's `lang`, else to the browser's. */
    locale?: string | undefined
    /** The last day that can be chosen, `YYYY-MM-DD`. */
    max?: string | undefined
    /** The first day that can be chosen, `YYYY-MM-DD`. */
    min?: string | undefined
    /** Defaults to the locale's pattern, as `dd-mm-yyyy`. */
    placeholder?: string | undefined
}

type Redrawable = Event & {redraw?: boolean}

/**
 * A date, as an ISO `YYYY-MM-DD` string or `null` while the box is empty. It can be typed in the
 * locale's numeric format or picked from a calendar dialog (the WAI-ARIA date picker dialog pattern).
 * Text that isn't a date that can be chosen stays in the box with an error, and writes `null`.
 */
export class FieldDate extends FieldComponent<string | null, FieldDateAttrs> {
    protected override reserveNote = true
    private open = false
    /** The calendar's focused day, which is also the month it shows. */
    private focused = ''
    private focusPending = false
    private returnFocus = false
    /** Text typed that isn't the model formatted: kept while it can't be read as a date. */
    private draft: string | null = null
    private invalid = false
    /** The model value last seen, so a write from elsewhere drops a stale draft. */
    private seen: string | null = null
    /** The button was pressed while the calendar was open: light dismiss closes it, the click must not reopen it. */
    private pressedOpen = false
    private floating = new Floating()
    private box: HTMLElement | null = null
    private button: HTMLElement | null = null
    private panel: HTMLElement | null = null

    override oninit(vnode: Vnode<FieldDateAttrs>): void {
        super.oninit(vnode)
        this.seen = vnode.attrs.model.value
    }

    override onremove(): void {
        this.floating.hide()
    }

    private selectable(attrs: FieldDateAttrs, iso: string): boolean {
        return clampDate(iso, attrs.min, attrs.max) === iso && !attrs.isDateDisabled?.(iso)
    }

    private write(attrs: FieldDateAttrs, value: string | null): void {
        this.seen = value
        if (value !== attrs.model.value) this.commit(attrs, value)
    }

    /** Reads what was typed: empty is `null`, a date that can be chosen is written, anything else is kept. */
    private accept(attrs: FieldDateAttrs, text: string): void {
        const iso = text.trim() ? parseDate(text, attrs.locale ?? pageLocale()) : null
        this.invalid = text.trim() !== '' && (iso == null || !this.selectable(attrs, iso))
        this.draft = this.invalid ? text : null
        this.write(attrs, this.invalid ? null : iso)
    }

    private show(attrs: FieldDateAttrs): void {
        const selected = isIsoDate(attrs.model.value) ? attrs.model.value : null
        this.focused = clampDate(selected ?? todayIso(), attrs.min, attrs.max)
        this.open = true
        this.focusPending = true
    }

    private close(returnFocus: boolean): void {
        this.open = false
        this.returnFocus = returnFocus
    }

    private select(attrs: FieldDateAttrs, iso: string): void {
        if (!this.selectable(attrs, iso)) return
        this.draft = null
        this.invalid = false
        this.close(true)
        this.write(attrs, iso)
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
            this.button.setAttribute('aria-controls', `${this.id}-calendar`)
            if (!this.open && this.returnFocus) this.button.focus()
        }
        this.returnFocus = false
    }

    view({attrs}: Vnode<FieldDateAttrs>): Children {
        if (attrs.model.value !== this.seen) {
            this.seen = attrs.model.value
            this.draft = null
            this.invalid = false
        }
        const labels = labelsWith(attrs.labels)
        const error = this.error(attrs) || (this.invalid ? labels.invalid : null)
        const value = attrs.model.value
        const text = this.draft ?? (value == null ? '' : formatDate(value, attrs.locale ?? pageLocale()))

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
                placeholder: attrs.placeholder ?? datePlaceholder(attrs.locale ?? pageLocale()),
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
                    icon: 'calendar',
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
                'aria-label': labels.calendar,
                'aria-modal': 'false',
                id: `${this.id}-calendar`,
                popover: 'auto',
                role: 'dialog',
                oncreate: ({dom}: ElementVnode) => {
                    this.panel = dom as HTMLElement
                },
                onupdate: () => this.sync(),
                // `beforetoggle` runs synchronously, before the click on the button that caused it.
                onbeforetoggle: (event: Redrawable & {newState?: string}) => {
                    if (event.newState !== 'closed' || !this.open) {
                        event.redraw = false
                        return
                    }
                    // Escape from inside: back to the button, as a closed dialog must not strand focus.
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
                    // Tabbing out closes it; a click outside is light dismiss's to handle.
                    if (to instanceof Node && this.panel && !this.panel.contains(to)) this.close(false)
                    else event.redraw = false
                },
            },
            this.open ? this.calendar(attrs, labels) : null,
        )

        return this.field({...attrs, class: cx('m-date', attrs.class)}, error, [box, panel])
    }

    private calendar(attrs: FieldDateAttrs, labels: Labels): Children {
        const locale = attrs.locale ?? pageLocale()
        const firstDayOfWeek = attrs.firstDayOfWeek ?? weekStart(locale)
        const {year, month} = ymd(this.focused)
        const first = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`
        const last = addDays(addMonths(first, 1), -1)
        const start = startOfWeek(first, firstDayOfWeek)
        const today = todayIso()
        const selected = attrs.model.value
        const atMin = attrs.min != null && first <= attrs.min
        const atMax = attrs.max != null && last >= attrs.max
        const headingId = `${this.id}-heading`

        const long = new Intl.DateTimeFormat(locale, {dateStyle: 'full', timeZone: 'UTC'})
        const weekdayLong = new Intl.DateTimeFormat(locale, {timeZone: 'UTC', weekday: 'long'})
        const weekdayNarrow = new Intl.DateTimeFormat(locale, {timeZone: 'UTC', weekday: 'narrow'})
        const dayNumber = new Intl.DateTimeFormat(locale, {day: 'numeric', timeZone: 'UTC'})
        const heading = new Intl.DateTimeFormat(locale, {month: 'long', timeZone: 'UTC', year: 'numeric'})
        const at = (iso: string) => {
            const parts = ymd(iso)
            return utc(parts.year, parts.month, parts.day)
        }

        const go = (months: number) => {
            this.focused = clampDate(addMonths(this.focused, months), attrs.min, attrs.max)
        }
        const nav = (label: string, icon: Children, months: number, disabled: boolean) =>
            m(Button, {
                'aria-label': label,
                disabled,
                icon,
                iconOnly: true,
                size: 'sm',
                variant: 'ghost',
                onclick: () => go(months),
            })
        const chevrons = (name: string) => m('span.m-date-double', m(Icon, {name}), m(Icon, {name}))

        const weekdays = Array.from({length: 7}, (_, i) => {
            // 7 January 2024 was a Sunday.
            const date = utc(2024, 1, 7 + ((firstDayOfWeek + i) % 7))
            const name = weekdayLong.format(date)
            return m('th.m-date-weekday', {abbr: name, 'aria-label': name, scope: 'col'}, weekdayNarrow.format(date))
        })

        const rows = Array.from({length: 6}, (_, week) =>
            m(
                'tr',
                Array.from({length: 7}, (_, i) => {
                    const iso = addDays(start, week * 7 + i)
                    if (iso < first || iso > last) return m('td')
                    const focused = iso === this.focused
                    const refocus = ({dom}: ElementVnode) => {
                        if (!this.focusPending) return
                        this.focusPending = false
                        ;(dom as HTMLElement).focus()
                    }
                    return m(
                        'td.m-date-day',
                        {
                            'aria-current': iso === today ? 'date' : undefined,
                            'aria-disabled': this.selectable(attrs, iso) ? undefined : 'true',
                            'aria-label': long.format(at(iso)),
                            'aria-selected': iso === selected ? 'true' : undefined,
                            'data-date': iso,
                            tabindex: focused ? 0 : -1,
                            oncreate: focused ? refocus : undefined,
                            onupdate: focused ? refocus : undefined,
                            onclick: () => this.select(attrs, iso),
                        },
                        dayNumber.format(at(iso)),
                    )
                }),
            ),
        )

        return [
            m('div.m-date-head', [
                nav(labels.previousYear, chevrons('chevron-left'), -12, atMin),
                nav(labels.previousMonth, 'chevron-left', -1, atMin),
                m('h2.m-date-heading', {'aria-live': 'polite', id: headingId}, heading.format(at(first))),
                nav(labels.nextMonth, 'chevron-right', 1, atMax),
                nav(labels.nextYear, chevrons('chevron-right'), 12, atMax),
            ]),
            m(
                'table.m-date-grid',
                {
                    'aria-labelledby': headingId,
                    role: 'grid',
                    onkeydown: (event: KeyboardEvent & Redrawable) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            this.select(attrs, this.focused)
                            return
                        }
                        const rtl = getComputedStyle(event.currentTarget as Element).direction === 'rtl'
                        const next = moveDate(this.focused, event.key, {firstDayOfWeek, rtl, shift: event.shiftKey})
                        if (next == null) {
                            event.redraw = false
                            return
                        }
                        event.preventDefault()
                        this.focused = clampDate(next, attrs.min, attrs.max)
                        this.focusPending = true
                    },
                },
                m('thead', m('tr', weekdays)),
                m('tbody', rows),
            ),
        ]
    }
}
