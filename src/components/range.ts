import m from '../index'
import {FieldComponent, cx} from './core'
import {FieldDate} from './date'
import {FieldNumber} from './fields'

import type {Children, ComponentVnode as Vnode, Vnode as ElementVnode} from '../render/vnode'
import type {FieldAttrs, Model} from './core'

/** Both ends may be open: `{from: 10, to: null}` is "10 or more". */
export interface Range<T> {
    from: T | null
    to: T | null
}

export interface RangeLabels {
    /** The first box's name for assistive technology. */
    from?: string | undefined
    /** The error when the start lies after the end. */
    order?: string | undefined
    to?: string | undefined
}

interface RangeAttrs<T> extends FieldAttrs<Range<T>> {
    labels?: RangeLabels | undefined
    locale?: string | undefined
    max?: T | undefined
    min?: T | undefined
}

export interface FieldNumberRangeAttrs extends RangeAttrs<number> {
    fractionDigits?: number | undefined
    step?: number | undefined
    unit?: Children
}

export type FieldDateRangeAttrs = RangeAttrs<string>

/**
 * Two boxes bound to one `{from, to}` model, so a filter or a query reads one value. A start after the
 * end is the field's error rather than being swapped: which end the person got wrong is theirs to say.
 */
abstract class FieldRange<T, A extends RangeAttrs<T>> extends FieldComponent<Range<T>, A> {
    protected abstract end(attrs: A, side: 'from' | 'to', model: Model<T | null>, label: Children): ElementVnode

    view({attrs}: Vnode<A>): Children {
        const labels = attrs.labels ?? {}
        const {from, to} = attrs.model.value
        const reversed = from != null && to != null && from > to
        const error = this.error(attrs) || (reversed ? (labels.order ?? 'The start must come before the end') : null)
        const side = (key: 'from' | 'to'): Model<T | null> => ({
            get value() {
                return attrs.model.value[key]
            },
            set value(next: T | null) {
                // Replaced, not mutated, so a `state()` field notifies too.
                commit({...attrs.model.value, [key]: next})
            },
        })
        const commit = (next: Range<T>) => this.commit(attrs, next)
        const hidden = (text: string) => m('span.m-sr-only', text)
        const control = m(
            'div.m-range',
            {
                'aria-describedby': error || attrs.help ? `${this.id}-note` : undefined,
                'aria-invalid': error ? 'true' : undefined,
                'aria-labelledby': attrs.label == null ? undefined : `${this.id}-label`,
                role: 'group',
            },
            [
                this.end(attrs, 'from', side('from'), hidden(labels.from ?? 'From')),
                m('span.m-range-dash', {'aria-hidden': 'true'}, '–'),
                this.end(attrs, 'to', side('to'), hidden(labels.to ?? 'To')),
            ],
        )
        return this.field({...attrs, class: cx('m-range-field', attrs.class)}, error, control, undefined, true)
    }
}

export class FieldNumberRange extends FieldRange<number, FieldNumberRangeAttrs> {
    protected end(
        attrs: FieldNumberRangeAttrs,
        _side: 'from' | 'to',
        model: Model<number | null>,
        label: Children,
    ): ElementVnode {
        return m(FieldNumber, {
            disabled: attrs.disabled,
            fractionDigits: attrs.fractionDigits,
            label,
            locale: attrs.locale,
            max: attrs.max,
            min: attrs.min,
            model,
            plain: true,
            step: attrs.step,
            unit: attrs.unit,
        })
    }
}

export class FieldDateRange extends FieldRange<string, FieldDateRangeAttrs> {
    protected end(attrs: FieldDateRangeAttrs, side: 'from' | 'to', model: Model<string | null>, label: Children): ElementVnode {
        const other = attrs.model.value[side === 'from' ? 'to' : 'from']
        return m(FieldDate, {
            disabled: attrs.disabled,
            label,
            locale: attrs.locale,
            // The calendar of one end can't reach past the other, so the order error rarely arises.
            max: side === 'from' ? (other ?? attrs.max) : attrs.max,
            min: side === 'to' ? (other ?? attrs.min) : attrs.min,
            model,
        })
    }
}

export interface FieldRangeSliderAttrs extends FieldAttrs<Range<number>> {
    /** How the two values read under the track; `false` hides them. */
    format?: ((value: number) => Children) | false | undefined
    labels?: RangeLabels | undefined
    max: number
    min: number
    step?: number | undefined
}

/**
 * Two thumbs on one track for a `{from, to}` range: two native range inputs over each other, so the
 * keyboard and assistive technology work as on any slider. A thumb at its bound writes `null`, so the
 * range stays open at that end, as a filter wants. The model is written when a thumb is let go, not
 * while it moves: a filter then refetches once per choice instead of once per pixel.
 */
export class FieldRangeSlider extends FieldComponent<Range<number>, FieldRangeSliderAttrs> {
    /** The ends while a thumb is being dragged, before they are committed. */
    private draft: Range<number> | null = null
    /** The thumb a press on the track took hold of, until it is let go. */
    private dragging: 'from' | 'to' | null = null

    view({attrs}: Vnode<FieldRangeSliderAttrs>): Children {
        const {max, min} = attrs
        const labels = attrs.labels ?? {}
        const error = this.error(attrs)
        const range = this.draft ?? attrs.model.value
        const from = Math.max(min, range.from ?? min)
        const to = Math.min(max, range.to ?? max)
        const span = max - min
        const share = (value: number) => (span > 0 ? (value - min) / span : 0)
        // Thumbs can't pass each other; at a bound an end is open again.
        const next = (side: 'from' | 'to', raw: number): Range<number> => {
            const value = side === 'from' ? Math.min(raw, to) : Math.max(raw, from)
            const open = side === 'from' ? value <= min : value >= max
            return {...attrs.model.value, ...this.draft, [side]: open ? null : value}
        }
        const thumb = (side: 'from' | 'to', value: number, label: string) =>
            m('input.m-range-slider-native', {
                'aria-label': label,
                'aria-valuetext': attrs.format ? undefined : String(value),
                disabled: attrs.disabled || span <= 0,
                id: side === 'from' ? this.id : `${this.id}-to`,
                max,
                min,
                step,
                type: 'range',
                value,
                oninput: (event: Event) => {
                    this.draft = next(side, Number((event.currentTarget as HTMLInputElement).value))
                },
                onchange: (event: Event) => {
                    const value = next(side, Number((event.currentTarget as HTMLInputElement).value))
                    this.draft = null
                    this.commit(attrs, value)
                },
            })
        const step = attrs.step ?? 1
        // A press on the track takes the nearer thumb there and drags it until the pointer is let go.
        const valueAt = (event: PointerEvent): number => {
            const track = (event.currentTarget as HTMLElement).querySelector('.m-range-slider-track')
            const rect = track?.getBoundingClientRect()
            if (!rect || rect.width === 0) return from
            const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
            return Math.min(max, min + Math.round((ratio * span) / step) * step)
        }
        const press = (event: PointerEvent) => {
            if (attrs.disabled || span <= 0 || event.button !== 0) return
            if ((event.target as Element).nodeName === 'INPUT') return
            const value = valueAt(event)
            const side = value < from ? 'from' : value > to ? 'to' : value - from <= to - value ? 'from' : 'to'
            ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
            this.dragging = side
            this.draft = next(side, value)
            ;(event.currentTarget as HTMLElement)
                .querySelector<HTMLInputElement>(
                    side === 'from' ? '.m-range-slider-native' : '.m-range-slider-native + .m-range-slider-native',
                )
                ?.focus()
        }
        const release = () => {
            if (!this.dragging) return
            const value = this.draft
            this.dragging = null
            this.draft = null
            if (value) this.commit(attrs, value)
        }
        const shown = (value: number) => (attrs.format ? attrs.format(value) : String(value))
        const control = m(
            'div.m-range-slider',
            {
                'aria-describedby': error || attrs.help ? `${this.id}-note` : undefined,
                'aria-invalid': error ? 'true' : undefined,
                'aria-labelledby': attrs.label == null ? undefined : `${this.id}-label`,
                role: 'group',
                style: `--m-range-from: ${share(from)}; --m-range-to: ${share(to)}`,
                onpointerdown: press,
                onpointermove: (event: PointerEvent) => {
                    if (this.dragging) this.draft = next(this.dragging, valueAt(event))
                },
                onpointerup: release,
                onpointercancel: release,
            },
            [
                m('div.m-range-slider-track', {'aria-hidden': 'true'}, m('div.m-range-slider-fill')),
                thumb('from', from, labels.from ?? 'From'),
                thumb('to', to, labels.to ?? 'To'),
                attrs.format === false
                    ? null
                    : m('output.m-range-slider-value', [
                          m('span', shown(from)),
                          m('span.m-sr-only', ' – '),
                          m('span', shown(to)),
                      ]),
            ],
        )
        return this.field({...attrs, class: cx('m-range-field', attrs.class)}, error, control, undefined, true)
    }
}
