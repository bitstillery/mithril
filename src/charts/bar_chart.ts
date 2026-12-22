import m from '../index'
import {Chart, seriesColor} from './chart'
import {position} from './scale'

import type {Children} from '../render/vnode'
import type {ChartAttrs} from './chart'
import type {Scale} from './scale'

export interface BarChartAttrs extends ChartAttrs {
    /** `horizontal` has room for long names, `vertical` is for periods; horizontal by default. */
    direction?: 'horizontal' | 'vertical' | undefined
    /** The series on top of each other, for parts that add up to a whole. */
    stacked?: boolean | undefined
}

interface Bar {
    color: string
    end: number
    /** Whether it has the rounded end: in a stack only the outer part does. */
    isOuter: boolean
    start: number
}

/** Compares amounts. Bars start at zero, because their length is what is compared. */
export class BarChart extends Chart<BarChartAttrs> {
    /** The bars of a category, per place beside each other. */
    private bars(attrs: BarChartAttrs, index: number): Bar[][] {
        const bars = attrs.series.map((series, place) => {
            const value = series.values[index] ?? 0
            return {color: seriesColor(place), end: value, isOuter: true, start: 0}
        })
        if (!attrs.stacked) {
            return bars.map((bar) => [bar])
        }
        const total = {negative: 0, positive: 0}
        const stack = bars.filter((bar) => bar.end !== 0)
        return [
            stack.map((bar, place) => {
                const side = bar.end < 0 ? 'negative' : 'positive'
                const start = total[side]
                total[side] += bar.end
                const isOuter = !stack.slice(place + 1).some((other) => other.end < 0 === bar.end < 0)
                return {color: bar.color, end: total[side], isOuter, start}
            }),
        ]
    }

    private bar(scale: Scale, bar: Bar, isHorizontal: boolean): Children {
        const from = position(scale, Math.min(bar.start, bar.end))
        const size = position(scale, Math.max(bar.start, bar.end)) - from
        return m('div.m-chart-bar', {
            class: [bar.isOuter && 'm-chart-bar-outer', bar.end < 0 && 'm-chart-bar-negative'].filter(Boolean).join(' '),
            style: {
                background: bar.color,
                ...(isHorizontal ? {left: `${from}%`, width: `${size}%`} : {bottom: `${from}%`, height: `${size}%`}),
            },
        })
    }

    private columns(attrs: BarChartAttrs, scale: Scale): Children {
        return this.axes(
            attrs,
            scale,
            m(
                'div.m-chart-bands',
                attrs.categories.map((_, index) =>
                    m(
                        'div.m-chart-band',
                        {...this.target(attrs, index), class: this.active.value === index ? 'm-chart-active' : undefined},
                        this.bars(attrs, index).map((place) =>
                            m(
                                'div.m-chart-slot',
                                place.map((bar) => this.bar(scale, bar, false)),
                            ),
                        ),
                    ),
                ),
            ),
        )
    }

    private rows(attrs: BarChartAttrs, scale: Scale): Children {
        // With one series each value fits at the end of its bar, and then the axis says nothing more.
        const single = attrs.series.length === 1 ? attrs.series[0] : undefined
        return m(
            'div.m-chart-rows',
            {...this.group(attrs), class: single ? 'm-chart-with-values' : undefined},
            attrs.categories.map((category, index) => {
                const value = single?.values[index] ?? null
                return m(
                    'div.m-chart-row',
                    {...this.target(attrs, index), class: this.active.value === index ? 'm-chart-active' : undefined},
                    m('span.m-chart-row-label', {title: category}, category),
                    m(
                        'div.m-chart-track',
                        (single ? [0] : scale.ticks).map((tick) =>
                            m('div.m-chart-grid', {
                                class: tick === 0 ? 'm-chart-baseline' : undefined,
                                style: {left: `${position(scale, tick)}%`},
                            }),
                        ),
                        this.bars(attrs, index).map((place) =>
                            m(
                                'div.m-chart-slot',
                                place.map((bar) => this.bar(scale, bar, true)),
                            ),
                        ),
                        single &&
                            m(
                                'span.m-chart-value',
                                {style: {left: `${position(scale, Math.max(value ?? 0, 0))}%`}},
                                value === null ? '–' : this.format(attrs, value),
                            ),
                        !single && this.active.value === index && this.readout(attrs, 50),
                    ),
                )
            }),
            !single &&
                m(
                    'div.m-chart-row.m-chart-row-ticks',
                    {'aria-hidden': 'true'},
                    m('span'),
                    m(
                        'div.m-chart-track',
                        scale.ticks.map((tick) =>
                            m('span', {style: {left: `${position(scale, tick)}%`}}, this.formatTick(attrs, scale, tick)),
                        ),
                    ),
                ),
        )
    }

    protected plot(attrs: BarChartAttrs): Children {
        const scale = this.scale(attrs, true, attrs.stacked)
        return attrs.direction === 'vertical' ? this.columns(attrs, scale) : this.rows(attrs, scale)
    }
}
