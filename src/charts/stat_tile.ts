import m, {MithrilComponent} from '../index'

import type {Children, ComponentVnode as Vnode} from '../render/vnode'

export interface StatTileAttrs {
    /** The difference with something named: `+12% on last year`. */
    delta?: {direction: 'down' | 'flat' | 'up'; isGood?: boolean | undefined; text: string} | undefined
    label: string
    /** As it has to be read, with its unit. */
    value: string
}

const ARROWS = {down: '▼', flat: '●', up: '▲'}

/** One number, which needs no chart. */
export class StatTile extends MithrilComponent<StatTileAttrs> {
    view({attrs: {delta, label, value}}: Vnode<StatTileAttrs>): Children {
        // Not every rise is good news, so the colour is only there when the caller says what it means.
        const tone = delta?.isGood === undefined ? undefined : delta.isGood ? 'm-stat-good' : 'm-stat-bad'
        return m(
            'div.m-stat',
            m('div.m-stat-label', label),
            m('div.m-stat-value', value),
            delta &&
                m('div.m-stat-delta', m('span', {'aria-hidden': 'true', class: tone}, ARROWS[delta.direction]), ' ', delta.text),
        )
    }
}
