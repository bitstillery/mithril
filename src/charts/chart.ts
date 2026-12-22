import m, {MithrilComponent, signal} from '../index'
import {niceScale, position} from './scale'

import type {Children, ComponentVnode as Vnode} from '../render/vnode'
import type {Scale} from './scale'

/** The hues that can be told apart, also by someone who is colour blind; a series after these is grey. */
const SERIES_COLORS = 8
const MAX_AXIS_LABELS = 12
/** As many names as fit a narrow chart too. */
const FEW_AXIS_LABELS = 5

export interface ChartSeries {
    name: string
    /** One per category; null where there is none. */
    values: readonly (number | null)[]
}

export interface ChartLabels {
    /** Above the categories in the table. */
    category?: string | undefined
    showChart?: string | undefined
    showTable?: string | undefined
}

export interface ChartAttrs {
    categories: readonly string[]
    /** How a value is written; with the separators of the browser's language by default. */
    format?: ((value: number) => string) | undefined
    /** How a value is written along the axis, where it has less room; compact by default. */
    formatTick?: ((value: number) => string) | undefined
    labels?: ChartLabels | undefined
    /** The category read out on hover or with the arrow keys, and null when none is any more. */
    onactive?: ((index: number | null) => void) | undefined
    /** A fixed order: the colour of a series is that of its place. */
    series: readonly ChartSeries[]
    title?: string | undefined
}

const number = new Intl.NumberFormat(undefined, {maximumFractionDigits: 2})
const compact = new Intl.NumberFormat(undefined, {maximumFractionDigits: 1, notation: 'compact'})

export function seriesColor(index: number): string {
    return index < SERIES_COLORS ? `var(--m-chart-${index + 1})` : 'var(--m-chart-other)'
}

/**
 * What every chart has around its plot: a title, a legend, a readout per category on hover and with the arrow keys,
 * and the same numbers as a table.
 *
 * The plots are laid out in percentages, so they render on the server and follow the width without measuring.
 */
export abstract class Chart<A extends ChartAttrs> extends MithrilComponent<A> {
    protected active = signal<number | null>(null)
    protected table = signal(false)

    protected abstract plot(attrs: A): Children

    protected format(attrs: A, value: number): string {
        return attrs.format ? attrs.format(value) : number.format(value)
    }

    protected formatTick(attrs: A, scale: Scale, value: number): string {
        if (attrs.formatTick) {
            return attrs.formatTick(value)
        }
        // One style per axis, so not 8,000 below 10K.
        return Math.max(Math.abs(scale.min), Math.abs(scale.max)) >= 10_000 ? compact.format(value) : number.format(value)
    }

    protected scale(attrs: A, fromZero: boolean, stacked = false): Scale {
        if (!stacked) {
            return niceScale(
                attrs.series.flatMap((series) => series.values.filter((value) => value !== null)),
                fromZero,
            )
        }
        const totals = attrs.categories.flatMap((_, index) => {
            const values = attrs.series.map((series) => series.values[index] ?? 0)
            return [values, values].map((list, sign) =>
                list.filter((value) => (sign === 0 ? value > 0 : value < 0)).reduce((sum, value) => sum + value, 0),
            )
        })
        return niceScale(totals, fromZero)
    }

    protected activate(attrs: A, index: number | null): void {
        if (this.active.value !== index) {
            this.active.value = index
            attrs.onactive?.(index)
        }
    }

    /** What makes a category readable: it answers to the pointer over all of its room, not only over its marks. */
    protected target(attrs: A, index: number) {
        return {
            onpointerenter: () => {
                this.activate(attrs, index)
            },
        }
    }

    /** One stop for the Tab key per chart; the arrow keys go through the categories. */
    protected group(attrs: A) {
        return {
            'aria-label': attrs.title,
            onblur: () => {
                this.activate(attrs, null)
            },
            onkeydown: (event: KeyboardEvent) => {
                const step = {ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1}[event.key]
                if (event.key === 'Escape') {
                    this.activate(attrs, null)
                } else if (step) {
                    event.preventDefault()
                    const last = attrs.categories.length - 1
                    const from = this.active.value ?? (step > 0 ? -1 : last + 1)
                    this.activate(attrs, Math.min(last, Math.max(0, from + step)))
                }
            },
            onpointerleave: () => {
                this.activate(attrs, null)
            },
            role: 'group',
            tabindex: 0,
        }
    }

    /**
     * Every series at the active category, the value before the name: the name is in the legend already.
     *
     * @param center - Where it is, in percent of the width; above its category by default.
     */
    protected readout(attrs: A, center?: number): Children {
        const index = this.active.value
        if (index === null || index >= attrs.categories.length) {
            return null
        }
        center ??= ((index + 0.5) / attrs.categories.length) * 100
        return m(
            'div.m-chart-readout',
            // Against the side it is near to, so it stays within the chart.
            {role: 'status', style: {left: `${center}%`, translate: `${-center}% 0`}},
            m('div.m-chart-readout-title', attrs.categories[index]),
            attrs.series.map((series, place) => {
                const value = series.values[index] ?? null
                return m(
                    'div.m-chart-readout-row',
                    m('span.m-chart-key', {style: {background: seriesColor(place)}}),
                    m('strong', value === null ? '–' : this.format(attrs, value)),
                    attrs.series.length > 1 && m('span', series.name),
                )
            }),
        )
    }

    /** The plot of a chart with its categories from left to right, between its axes. */
    protected axes(attrs: A, scale: Scale, marks: Children, endLabels: Children = null): Children {
        const every = Math.ceil(attrs.categories.length / MAX_AXIS_LABELS)
        const areMany = attrs.categories.length / every > FEW_AXIS_LABELS
        return m(
            'div.m-chart-axes',
            {class: endLabels ? 'm-chart-with-end-labels' : undefined},
            m(
                'div.m-chart-ticks',
                {'aria-hidden': 'true'},
                scale.ticks.map((tick) =>
                    m('span', {style: {bottom: `${position(scale, tick)}%`}}, this.formatTick(attrs, scale, tick)),
                ),
            ),
            m(
                'div.m-chart-plot',
                this.group(attrs),
                scale.ticks.map((tick) =>
                    m('div.m-chart-grid', {
                        class: tick === 0 ? 'm-chart-baseline' : undefined,
                        style: {bottom: `${position(scale, tick)}%`},
                    }),
                ),
                marks,
                this.readout(attrs),
            ),
            endLabels && m('div.m-chart-end-labels', {'aria-hidden': 'true'}, endLabels),
            m(
                'div.m-chart-categories',
                {'aria-hidden': 'true'},
                attrs.categories.map((category, index) => {
                    if (index % every !== 0) {
                        return m('span')
                    }
                    const place = index / every
                    // Which names a narrow chart can do without; the stylesheet knows how narrow it is.
                    const optional = place % 2 ? 'm-chart-category-half' : place % 4 ? 'm-chart-category-quarter' : null
                    return m('span', {class: areMany ? optional : null}, category)
                }),
            ),
        )
    }

    private legend(attrs: A): Children {
        // The title already says what the only series is.
        return (
            attrs.series.length > 1 &&
            m(
                'ul.m-chart-legend',
                attrs.series.map((series, index) =>
                    m('li', m('span.m-chart-key', {style: {background: seriesColor(index)}}), series.name),
                ),
            )
        )
    }

    private values(attrs: A): Children {
        return m(
            'div.m-chart-table',
            m(
                'table',
                m(
                    'thead',
                    m(
                        'tr',
                        m('th', {scope: 'col'}, attrs.labels?.category),
                        attrs.series.map((series) => m('th', {scope: 'col'}, series.name)),
                    ),
                ),
                m(
                    'tbody',
                    attrs.categories.map((category, index) =>
                        m(
                            'tr',
                            m('th', {scope: 'row'}, category),
                            attrs.series.map((series) => {
                                const value = series.values[index] ?? null
                                return m('td', value === null ? '–' : this.format(attrs, value))
                            }),
                        ),
                    ),
                ),
            ),
        )
    }

    view({attrs}: Vnode<A>): Children {
        const {showChart = 'Show chart', showTable = 'Show table'} = attrs.labels ?? {}
        return m(
            'figure.m-chart',
            m(
                'div.m-chart-header',
                m('figcaption', attrs.title),
                m(
                    'button.m-chart-switch',
                    {
                        onclick: () => {
                            this.activate(attrs, null)
                            this.table.value = !this.table.value
                        },
                        type: 'button',
                    },
                    this.table.value ? showChart : showTable,
                ),
            ),
            this.table.value ? this.values(attrs) : this.legend(attrs),
            this.table.value ? null : this.plot(attrs),
        )
    }
}
