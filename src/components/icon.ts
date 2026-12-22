import m, {MithrilComponent} from '../index'
import {cx} from './core'

import type {Children, ComponentVnode as Vnode} from '../render/vnode'

/*
 * Icons are inline SVG from a registry: a name maps to the path data of a 24 × 24 drawing, stroked
 * in `currentColor`, so an icon takes the colour and the size of the text around it. The library
 * registers the few it draws itself; an app registers its own set — or replaces these — with
 * `registerIcons()`, and every component that shows an icon picks them up.
 */

export interface IconDefinition {
    /** Draw filled instead of stroked: for a glyph designed as solid shapes. */
    fill?: boolean | undefined
    /** One or more `d` attributes. */
    paths: readonly string[]
    viewBox?: string | undefined
}

type IconSource = string | readonly string[] | IconDefinition

const registry = new Map<string, IconDefinition>()

function definition(source: IconSource): IconDefinition {
    if (typeof source === 'string') return {paths: [source]}
    if (Array.isArray(source)) return {paths: source as readonly string[]}
    return source as IconDefinition
}

/** Adds icons by name, replacing any registered under the same name. */
export function registerIcons(icons: Record<string, IconSource>): void {
    for (const [name, source] of Object.entries(icons)) registry.set(name, definition(source))
}

export function hasIcon(name: string): boolean {
    return registry.has(name)
}

/** Every registered name, sorted: for an icon picker, or a page that shows the set. */
export function iconNames(): string[] {
    return [...registry.keys()].toSorted()
}

const CIRCLE = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z'

registerIcons({
    activity: 'M3 12h4l3-8 4 16 3-8h4',
    'alert-circle': [CIRCLE, 'M12 7.5v5.5', 'M12 16.5v.01'],
    'alert-triangle': ['M12 3.5 2.5 20h19z', 'M12 10v4.5', 'M12 17.5v.01'],
    'arrow-left': ['M19 12H5', 'M11 6l-6 6 6 6'],
    'arrow-right': ['M5 12h14', 'M13 6l6 6-6 6'],
    calendar: ['M4 6h16v14H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4'],
    check: 'M5 12.5l4.5 4.5L19 7.5',
    'check-circle': [CIRCLE, 'M8 12.5l2.5 2.5L16 9.5'],
    'check-square': ['M4 4h16v16H4z', 'M8 12.5l2.5 2.5L16 9.5'],
    'chevron-down': 'M6 9l6 6 6-6',
    'chevron-left': 'M15 6l-6 6 6 6',
    'chevron-right': 'M9 6l6 6-6 6',
    'chevron-up': 'M6 15l6-6 6 6',
    'chevrons-left': ['M11 6l-6 6 6 6', 'M18 6l-6 6 6 6'],
    'chevrons-right': ['M6 6l6 6-6 6', 'M13 6l6 6-6 6'],
    close: ['M6 6l12 12', 'M18 6 6 18'],
    copy: ['M9 9h11v11H9z', 'M5 15H4V4h11v1'],
    download: ['M12 4v11', 'M7 10l5 5 5-5', 'M4 17v3h16v-3'],
    edit: ['M4 20h4L19 9l-4-4L4 16z', 'M14 6l4 4'],
    'external-link': ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v6H4V6h6'],
    eye: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
    'eye-off': [
        'M9.9 5.7A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.6 3.3',
        'M6.3 7.4A15.6 15.6 0 0 0 2.5 12S6 18.5 12 18.5a9.3 9.3 0 0 0 4.5-1.2',
        'M10 10a3 3 0 0 0 4 4.2',
        'M4 4l16 16',
    ],
    file: ['M6 3h8l5 5v13H6z', 'M14 3v5h5'],
    filter: 'M4 5h16l-6 7.5V19l-4 1.5v-8z',
    form: ['M4 5h16v4H4z', 'M4 13h16v4H4z'],
    grid: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'],
    home: ['M4 11 12 4l8 7', 'M6 9.5V20h12V9.5'],
    info: [CIRCLE, 'M12 11v6', 'M12 7.5v.01'],
    layers: ['M12 3 2.5 8 12 13l9.5-5z', 'M2.5 12 12 17l9.5-5', 'M2.5 16 12 21l9.5-5'],
    layout: ['M4 4h16v16H4z', 'M9 4v16', 'M9 9h11'],
    menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
    minus: 'M5 12h14',
    monitor: ['M3 4h18v12H3z', 'M8 20h8', 'M12 16v4'],
    moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
    more: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'],
    navigation: ['M4 6h16', 'M4 12h10', 'M4 18h6'],
    palette: [
        'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.5-4-8-9-8z',
        'M7.5 11.5h.01',
        'M10 7.5h.01',
        'M15 7.5h.01',
    ],
    plus: ['M12 5v14', 'M5 12h14'],
    ruler: ['M3 15 15 3l6 6L9 21z', 'M7 11l2 2', 'M10 8l2 2', 'M13 5l2 2'],
    search: ['M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14z', 'M20 20l-4-4'],
    settings: [
        'M18.7 9.3 21.4 10v4l-2.7.7 1.4 2.5-2.9 2.9-2.4-1.5-.7 2.8h-4l-.7-2.7-2.4 1.5-2.9-2.9 1.5-2.4-2.8-.7v-4l2.7-.7-1.5-2.4 2.9-2.9 2.4 1.5.7-2.8h4l.7 2.7 2.4-1.5 2.9 2.9z',
        'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z',
    ],
    sliders: ['M4 7h9', 'M17 7h3', 'M15 5v4', 'M4 17h3', 'M11 17h9', 'M9 15v4', 'M4 12h14', 'M18 12h2'],
    square: 'M4 4h16v16H4z',
    sun: [
        'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z',
        'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
    ],
    table: ['M4 5h16v14H4z', 'M4 10h16', 'M10 10v9'],
    trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13'],
    type: ['M5 6V4h14v2', 'M12 4v16', 'M9 20h6'],
    upload: ['M12 16V4', 'M7 9l5-5 5 5', 'M4 17v3h16v-3'],
    user: ['M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8z', 'M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6'],
})

export interface IconAttrs {
    class?: string | undefined
    /** Announced instead of hidden: give it one when the icon is the only content of a control. */
    label?: string | undefined
    name: string
    /** `sm`, `md` and `lg` follow the icon tokens; leave it out to follow the font size. */
    size?: 'sm' | 'md' | 'lg' | undefined
}

export class Icon extends MithrilComponent<IconAttrs> {
    view({attrs}: Vnode<IconAttrs>): Children {
        const icon = registry.get(attrs.name)
        return m(
            'svg',
            {
                'aria-hidden': attrs.label ? undefined : 'true',
                'aria-label': attrs.label,
                class: cx('m-icon', attrs.class),
                'data-icon': attrs.name,
                'data-size': attrs.size,
                fill: icon?.fill ? 'currentColor' : 'none',
                focusable: 'false',
                role: attrs.label ? 'img' : undefined,
                stroke: icon?.fill ? 'none' : 'currentColor',
                'stroke-linecap': 'round',
                'stroke-linejoin': 'round',
                'stroke-width': 2,
                viewBox: icon?.viewBox ?? '0 0 24 24',
                xmlns: 'http://www.w3.org/2000/svg',
            },
            icon?.paths.map((d) => m('path', {d})),
        )
    }
}
