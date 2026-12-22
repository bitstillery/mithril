import m from '../index'
import {Chart, seriesColor} from './chart'
import {position} from './scale'

import type {Children} from '../render/vnode'
import type {ChartAttrs, ChartSeries} from './chart'
import type {Scale} from './scale'

export interface LineChartAttrs extends ChartAttrs {
    /**
     * Zero on the scale whatever the values. Without it, values far from zero get a scale of their own range, which
     * shows their changes but makes a small one look large, and a second line close to zero changes the whole scale.
     */
    fromZero?: boolean | undefined
}

const MAX_END_LABELS = 4
/** In percent of the height: closer than a line of text, names would cover each other. */
const END_LABEL_DISTANCE = 9

/** Shows how values change over periods. The scale starts at zero unless all values are far from it, or `fromZero`. */
export class LineChart extends Chart<LineChartAttrs> {
    private x(attrs: LineChartAttrs, index: number): number {
        return ((index + 0.5) / attrs.categories.length) * 100
    }

    /** A line per run of values, so that a missing one is a gap and not a slope that nobody measured. */
    private path(attrs: LineChartAttrs, scale: Scale, series: ChartSeries): string {
        let isDrawing = false
        return attrs.categories
            .map((_, index) => {
                const value = series.values[index] ?? null
                if (value === null) {
                    isDrawing = false
                    return ''
                }
                const command = isDrawing ? 'L' : 'M'
                isDrawing = true
                return `${command}${this.x(attrs, index).toFixed(3)} ${(100 - position(scale, value)).toFixed(3)}`
            })
            .join('')
    }

    private dots(attrs: LineChartAttrs, scale: Scale, series: ChartSeries, place: number) {
        const last = series.values.findLastIndex((value) => value !== null)
        return attrs.categories.map((_, index) => {
            const value = series.values[index] ?? null
            const isAlone = (series.values[index - 1] ?? null) === null && (series.values[index + 1] ?? null) === null
            if (value === null || !(index === last || index === this.active.value || isAlone)) {
                return null
            }
            return m('div.m-chart-dot', {
                style: {
                    background: seriesColor(place),
                    bottom: `${position(scale, value)}%`,
                    left: `${this.x(attrs, index)}%`,
                },
            })
        })
    }

    /** The names at the ends of the lines, when there are few and their ends are apart. */
    private endLabels(attrs: LineChartAttrs, scale: Scale): Children {
        const ends = attrs.series.map((series) => ({
            bottom: position(scale, series.values[attrs.categories.length - 1] ?? Number.NaN),
            name: series.name,
        }))
        const heights = ends.map((end) => end.bottom).toSorted((a, b) => a - b)
        const areApart = heights.every((height, index) => index === 0 || height - heights[index - 1]! >= END_LABEL_DISTANCE)
        if (ends.length < 2 || ends.length > MAX_END_LABELS || !areApart) {
            return null
        }
        return ends.map((end) => m('span', {style: {bottom: `${end.bottom}%`}, title: end.name}, end.name))
    }

    protected plot(attrs: LineChartAttrs): Children {
        const values = attrs.series.flatMap((series) => series.values.filter((value) => value !== null))
        const lowest = Math.min(...values)
        // One value has nothing to compare with but zero.
        const isFarFromZero = values.length > 1 && lowest > 0 && lowest > Math.max(...values) / 2
        const scale = this.scale(attrs, attrs.fromZero === true || !isFarFromZero)
        const active = this.active.value
        return this.axes(
            attrs,
            scale,
            [
                active !== null && m('div.m-chart-crosshair', {style: {left: `${this.x(attrs, active)}%`}}),
                m(
                    'svg.m-chart-lines',
                    {'aria-hidden': 'true', preserveAspectRatio: 'none', viewBox: '0 0 100 100'},
                    attrs.series.map((series, place) =>
                        m('path', {
                            d: this.path(attrs, scale, series),
                            style: {stroke: seriesColor(place)},
                            'vector-effect': 'non-scaling-stroke',
                        }),
                    ),
                ),
                ...attrs.series.flatMap((series, place) => this.dots(attrs, scale, series, place)),
                m(
                    'div.m-chart-bands',
                    attrs.categories.map((_, index) => m('div.m-chart-band', this.target(attrs, index))),
                ),
            ],
            this.endLabels(attrs, scale),
        )
    }
}
