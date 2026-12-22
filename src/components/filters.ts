import m, {MithrilComponent, signal} from '../index'
import {FieldMultiSelect} from './combobox'
import {cx} from './core'
import {FieldDate, pageLocale} from './date'
import {Badge, Button} from './elements'
import {FieldSegmented, FieldSelect, FieldText} from './fields'
import {Icon} from './icon'
import {formatNumber} from './number'
import {Popover} from './popover'
import {FieldDateRange, FieldNumberRange} from './range'

import type {Children, ComponentVnode as Vnode} from '../render/vnode'
import type {ComboboxOption} from './combobox'
import type {Model, Option} from './core'
import type {Range} from './range'

/*
 * Filters are data: the app describes them, the bar draws a field per filter and writes one `filters`
 * object, which the app sends with its query. A filter with nothing in it is left out of the object,
 * so the object says exactly what narrows the list.
 */

export type Filters = Readonly<Record<string, unknown>>

interface FilterBase {
    key: string
    label: string
    /** The chip's text for a value; each kind has a default. */
    summary?: ((value: never) => string) | undefined
}

export interface TextFilter extends FilterBase {
    kind: 'text'
    placeholder?: string | undefined
}

export interface SelectFilter<T = unknown> extends FilterBase {
    kind: 'select'
    options: ReadonlyArray<Option<T>>
}

export interface MultiFilter<T = unknown> extends FilterBase {
    kind: 'multi'
    options?: ReadonlyArray<ComboboxOption<T>> | undefined
    search?: ((query: string) => Promise<ReadonlyArray<ComboboxOption<T>>>) | undefined
}

/** Yes, no, or either: `true`, `false`, or left out. */
export interface BooleanFilter extends FilterBase {
    kind: 'boolean'
}

export interface DateFilter extends FilterBase {
    kind: 'date'
}

export interface NumberRangeFilter extends FilterBase {
    kind: 'number-range'
    unit?: Children
}

export interface DateRangeFilter extends FilterBase {
    kind: 'date-range'
}

/** Anything else: the app draws the field, bound to the model it is given. */
export interface CustomFilter extends FilterBase {
    kind: 'custom'
    field: (model: Model<unknown>) => Children
}

export type FilterDefinition =
    | TextFilter
    | SelectFilter
    | MultiFilter
    | BooleanFilter
    | DateFilter
    | NumberRangeFilter
    | DateRangeFilter
    | CustomFilter

/** Whether a filter's value narrows anything: not empty, not an empty list, not a range open at both ends. */
export function isActive(value: unknown): boolean {
    if (value == null || value === '') return false
    if (Array.isArray(value)) return value.length > 0
    if (typeof value === 'object' && 'from' in value && 'to' in value) {
        const range = value as Range<unknown>
        return range.from != null || range.to != null
    }
    return true
}

/** `filters` with `key` set to `value`, or without `key` when the value narrows nothing. */
export function withFilter(filters: Filters, key: string, value: unknown): Filters {
    const next = {...filters}
    if (isActive(value)) next[key] = value
    else delete next[key]
    return next
}

export interface FilterBarLabels {
    any?: string | undefined
    /** The button that opens the panel with the filters that aren't inline. */
    filters?: string | undefined
    no?: string | undefined
    /** A chip's remove button; gets the chip's text. */
    remove?: ((chip: string) => string) | undefined
    reset?: string | undefined
    yes?: string | undefined
}

export interface FilterBarAttrs {
    class?: string | undefined
    filters: readonly FilterDefinition[]
    /** Keys of the filters drawn in the bar itself; the rest go in the panel. The first text filter by default. */
    inline?: readonly string[] | undefined
    labels?: FilterBarLabels | undefined
    locale?: string | undefined
    model: Model<Filters>
}

/**
 * A row of inline filters, a panel with the rest, and a chip per active filter that removes it. Every
 * field writes through `withFilter`, replacing the object, so the app can watch one signal and refetch.
 */
export class FilterBar extends MithrilComponent<FilterBarAttrs> {
    private open = signal(false)

    view({attrs}: Vnode<FilterBarAttrs>): Children {
        const labels = attrs.labels ?? {}
        const filters = attrs.model.value
        const inlineKeys =
            attrs.inline ??
            attrs.filters
                .filter((filter) => filter.kind === 'text')
                .slice(0, 1)
                .map((f) => f.key)
        const inline = attrs.filters.filter((filter) => inlineKeys.includes(filter.key))
        const panel = attrs.filters.filter((filter) => !inlineKeys.includes(filter.key))
        const panelActive = panel.filter((filter) => isActive(filters[filter.key])).length
        const chips = attrs.filters.filter((filter) => isActive(filters[filter.key]))

        return m('div', {class: cx('m-filter-bar', attrs.class), role: 'search'}, [
            m('div.m-filter-bar-row', [
                ...inline.map((filter) => m('div.m-filter-bar-inline', this.field(attrs, filter, labels))),
                panel.length === 0
                    ? null
                    : m(Popover, {
                          children: m(
                              'div.m-filter-bar-panel',
                              panel.map((filter) => m('div', this.field(attrs, filter, labels))),
                          ),
                          label: labels.filters ?? 'Filters',
                          model: this.open,
                          placement: 'bottom-start',
                          role: 'dialog',
                          trigger: m(
                              Button,
                              {icon: 'filter', pressed: panelActive > 0 ? true : undefined, size: 'md'},
                              labels.filters ?? 'Filters',
                              panelActive > 0 ? m(Badge, {tone: 'brand'}, String(panelActive)) : null,
                          ),
                      }),
            ]),
            chips.length === 0
                ? null
                : m('div.m-filter-bar-chips', [
                      ...chips.map((filter) => {
                          const text = `${filter.label}: ${this.summary(attrs, filter, filters[filter.key], labels)}`
                          return m('span.m-filter-chip', {key: filter.key}, [
                              m('span.m-filter-chip-text', text),
                              m(
                                  'button.m-filter-chip-remove',
                                  {
                                      'aria-label': labels.remove?.(text) ?? `Remove ${text}`,
                                      type: 'button',
                                      onclick: () => (attrs.model.value = withFilter(attrs.model.value, filter.key, null)),
                                  },
                                  m(Icon, {name: 'close', size: 'sm'}),
                              ),
                          ])
                      }),
                      m(
                          Button,
                          {key: 'reset', onclick: () => (attrs.model.value = {}), size: 'sm', variant: 'link'},
                          labels.reset ?? 'Clear filters',
                      ),
                  ]),
        ])
    }

    private model<T>(attrs: FilterBarAttrs, key: string, empty: T): Model<T> {
        return {
            get value() {
                return (attrs.model.value[key] as T | undefined) ?? empty
            },
            set value(next: T) {
                attrs.model.value = withFilter(attrs.model.value, key, next)
            },
        }
    }

    private field(attrs: FilterBarAttrs, filter: FilterDefinition, labels: FilterBarLabels): Children {
        const {key, label} = filter
        const locale = attrs.locale
        switch (filter.kind) {
            case 'text':
                return m(FieldText, {
                    label,
                    lazy: true,
                    model: this.model(attrs, key, ''),
                    placeholder: filter.placeholder,
                    prefix: m(Icon, {name: 'search'}),
                    type: 'search',
                })
            case 'select':
                return m(FieldSelect<unknown>, {
                    label,
                    model: this.model<unknown>(attrs, key, null),
                    options: filter.options,
                    placeholder: labels.any ?? 'Any',
                })
            case 'multi':
                return m(FieldMultiSelect<unknown>, {
                    label,
                    model: this.model<unknown[]>(attrs, key, []),
                    options: filter.options,
                    search: filter.search,
                })
            case 'boolean': {
                const model = this.model<boolean | null>(attrs, key, null)
                return m(FieldSegmented<string>, {
                    label,
                    model: {
                        get value() {
                            return model.value == null ? 'any' : model.value ? 'yes' : 'no'
                        },
                        set value(next: string) {
                            model.value = next === 'any' ? null : next === 'yes'
                        },
                    },
                    options: [
                        {label: labels.any ?? 'Any', value: 'any'},
                        {label: labels.yes ?? 'Yes', value: 'yes'},
                        {label: labels.no ?? 'No', value: 'no'},
                    ],
                    size: 'sm',
                })
            }
            case 'date':
                return m(FieldDate, {label, locale, model: this.model<string | null>(attrs, key, null)})
            case 'number-range':
                return m(FieldNumberRange, {
                    label,
                    locale,
                    model: this.model<Range<number>>(attrs, key, {from: null, to: null}),
                    unit: filter.unit,
                })
            case 'date-range':
                return m(FieldDateRange, {label, locale, model: this.model<Range<string>>(attrs, key, {from: null, to: null})})
            default:
                return m('div.m-field', [m('span.m-field-label', label), filter.field(this.model<unknown>(attrs, key, null))])
        }
    }

    private summary(attrs: FilterBarAttrs, filter: FilterDefinition, value: unknown, labels: FilterBarLabels): string {
        if (filter.summary) return (filter.summary as (value: unknown) => string)(value)
        const locale = attrs.locale
        const text = (v: unknown) => String(v)
        const labelOf = (options: ReadonlyArray<unknown> | undefined, v: unknown) => {
            const option = options?.find((o) => (typeof o === 'object' && o !== null && 'value' in o ? o.value : o) === v)
            const shown = typeof option === 'object' && option !== null && 'label' in option ? option.label : undefined
            return typeof shown === 'string' ? shown : text(v)
        }
        const date = (iso: string) =>
            new Intl.DateTimeFormat(locale ?? pageLocale(), {dateStyle: 'medium', timeZone: 'UTC'}).format(
                new Date(`${iso}T00:00:00Z`),
            )
        const range = (r: Range<unknown>, show: (v: never) => string) => {
            const from = r.from == null ? null : show(r.from as never)
            const to = r.to == null ? null : show(r.to as never)
            if (from != null && to != null) return `${from} – ${to}`
            return from != null ? `≥ ${from}` : `≤ ${to}`
        }
        switch (filter.kind) {
            case 'select':
                return labelOf(filter.options, value)
            case 'multi':
                return (value as unknown[]).map((v) => labelOf(filter.options, v)).join(', ')
            case 'boolean':
                return value ? (labels.yes ?? 'Yes') : (labels.no ?? 'No')
            case 'date':
                return date(value as string)
            case 'number-range':
                return range(value as Range<number>, (n: number) => formatNumber(n, locale))
            case 'date-range':
                return range(value as Range<string>, date)
            default:
                return text(value)
        }
    }
}
