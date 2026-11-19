import m, {MithrilComponent} from '../index'
import {cx} from './core'

import type {Children, ComponentVnode as Vnode} from '../render/vnode'

/*
 * Layout primitives: the spacing between things belongs to the container that holds them, not to
 * the things, so a component never carries an outer margin and composes into any layout. Gaps are
 * steps of the space scale (`--m-space-*`).
 */

export type Gap = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

interface FlowAttrs {
    align?: 'start' | 'center' | 'end' | 'stretch' | 'baseline' | undefined
    /** The element to render; `div` by default, `ul`/`ol` for a list. */
    as?: string | undefined
    class?: string | undefined
    gap?: Gap | undefined
}

export type StackAttrs = FlowAttrs

/** Children one under the other, `gap` apart. */
export class Stack extends MithrilComponent<StackAttrs> {
    view({attrs, children}: Vnode<StackAttrs>): Children {
        return m(
            attrs.as ?? 'div',
            {class: cx('m-stack', attrs.class), 'data-align': attrs.align, 'data-gap': attrs.gap ?? 4},
            children,
        )
    }
}

export interface InlineAttrs extends FlowAttrs {
    justify?: 'start' | 'center' | 'end' | 'between' | undefined
    /** Keep everything on one line instead of wrapping. */
    nowrap?: boolean | undefined
}

/** Children side by side, wrapping onto the next line when they run out of room. */
export class Inline extends MithrilComponent<InlineAttrs> {
    view({attrs, children}: Vnode<InlineAttrs>): Children {
        return m(
            attrs.as ?? 'div',
            {
                class: cx('m-inline', attrs.class),
                'data-align': attrs.align ?? 'center',
                'data-gap': attrs.gap ?? 2,
                'data-justify': attrs.justify,
                'data-nowrap': attrs.nowrap ? '' : undefined,
            },
            children,
        )
    }
}

export interface GridAttrs extends FlowAttrs {
    /** The narrowest a column may get, as a CSS length; the grid fits as many columns as it can. */
    min?: string | undefined
}

/** As many equal columns as fit, each at least `min` wide: responsive without a breakpoint. */
export class Grid extends MithrilComponent<GridAttrs> {
    view({attrs, children}: Vnode<GridAttrs>): Children {
        return m(
            attrs.as ?? 'div',
            {
                class: cx('m-grid', attrs.class),
                'data-align': attrs.align,
                'data-gap': attrs.gap ?? 4,
                style: attrs.min ? `--m-grid-min: ${attrs.min}` : undefined,
            },
            children,
        )
    }
}
