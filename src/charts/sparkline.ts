import m, {MithrilComponent} from '../index'
import {seriesColor} from './chart'

import type {Children, ComponentVnode as Vnode} from '../render/vnode'
import type {ChartSeries} from './chart'

export interface SparklineAttrs {
    /** What it shows, in words: a screen reader reads this instead of the lines. */
    label: string
    /** How many points the line spans; more than a series has when it is still filling up, such as this month so far. */
    length?: number | undefined
    /** The first is the line itself; the others are drawn thinner, as what it is compared with. */
    series: readonly ChartSeries[]
    /** What the first and the last point stand for, such as the first and last day of the month; shown under the line. */
    ends?: readonly [string, string] | undefined
    /** False for a value that never nears zero, such as a margin, so its changes are not drawn flat. */
    fromZero?: boolean | undefined
}

/**
 * A trend in the space of a line of text, without axes or numbers; next to a `StatTile` that has them.
 *
 * With more than one series, or with `ends`, a line under it says which line is which and what the width spans:
 * without it, a reader sees two lines and cannot tell what they compare.
 */
export class Sparkline extends MithrilComponent<SparklineAttrs> {
    view({attrs: {ends, fromZero = true, label, length, series}}: Vnode<SparklineAttrs>): Children {
        const points = length ?? Math.max(0, ...series.map((one) => one.values.length))
        const values = series.flatMap((one) => one.values).filter((value): value is number => value !== null)
        const min = fromZero ? Math.min(0, ...values) : Math.min(...values)
        const range = Math.max(fromZero ? 0 : min, ...values) - min || 1
        const x = (index: number): number => (points > 1 ? (index / (points - 1)) * 100 : 50)
        const y = (value: number): number => 100 - ((value - min) / range) * 100
        const line = series[0]?.values ?? []
        const lastIndex = line.findLastIndex((value) => value !== null)
        const last = line[lastIndex] ?? null
        return m(
            'div.m-sparkline',
            m(
                'svg.m-sparkline-plot',
                {'aria-label': label, preserveAspectRatio: 'none', role: 'img', viewBox: '0 0 100 100'},
                series.map((one, place) =>
                    m('path', {
                        class: place > 0 ? 'm-sparkline-compared' : undefined,
                        // A missing value starts a new piece of line: there is no slope where nothing was measured.
                        d: one.values
                            .map((value, index) => {
                                if (value === null) {
                                    return ''
                                }
                                const move = index === 0 || one.values[index - 1] === null ? 'M' : 'L'
                                return `${move}${x(index)},${y(value)}`
                            })
                            .join(''),
                        style: {stroke: seriesColor(place)},
                        'vector-effect': 'non-scaling-stroke',
                    }),
                ),
                // A line of no length with a round cap: a circle would be stretched with the plot.
                last !== null &&
                    m('path.m-sparkline-end', {
                        d: `M${x(lastIndex)},${y(last)}L${x(lastIndex)},${y(last)}`,
                        style: {stroke: seriesColor(0)},
                        'vector-effect': 'non-scaling-stroke',
                    }),
            ),
            (series.length > 1 || ends) &&
                m(
                    'div.m-sparkline-legend',
                    {'aria-hidden': 'true'},
                    m('span', ends?.[0]),
                    series.length > 1 &&
                        m(
                            'ul',
                            series.map((one, place) =>
                                m(
                                    'li',
                                    m('span.m-sparkline-key', {
                                        class: place > 0 ? 'm-sparkline-compared' : undefined,
                                        style: {borderColor: seriesColor(place)},
                                    }),
                                    one.name,
                                ),
                            ),
                        ),
                    m('span', ends?.[1]),
                ),
        )
    }
}
