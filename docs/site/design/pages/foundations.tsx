import m, {MithrilComponent} from '../../../../src/index'
import {Badge, Card, Grid, Icon, Inline, Stack, iconNames} from '../../../../src/components'

import {contrast, resolveToken} from '../color'
import {Rules, Specimen} from '../frame'

import type {Children} from '../../../../src/render/vnode'
import type {GuidePage} from '../frame'

// ── Overview ─────────────────────────────────────────────────────────────────

function overview(): Children {
    return (
        <Stack gap={5}>
            <Grid gap={4} min='16rem'>
                <Card title='One model per component'>
                    Every component that holds state takes it as <code>model</code>, a signal. Write the signal to open a dialog,
                    switch a tab or fill a field from anywhere; the component and the app can never disagree.
                </Card>
                <Card title='Seeds, not palettes'>
                    A brand is four numbers: the hue and chroma of the brand colour and of the neutrals. Surfaces, ink and tones
                    are derived from them in OKLCH, for light and dark at once.
                </Card>
                <Card title='The platform first'>
                    Dialogs are <code>&lt;dialog&gt;</code>, menus and tooltips are <code>[popover]</code>, selects are native on
                    a phone. Focus trapping, the top layer and Escape are the browser's.
                </Card>
                <Card title='Accessible by default'>
                    WAI-ARIA patterns with full keyboard support, focus rings that survive forced colours, and contrast measured
                    against WCAG AA in both themes.
                </Card>
                <Card title='Yours to override'>
                    The library's CSS lives in the <code>mithril.*</code> cascade layers, so any unlayered rule of the app wins
                    without a specificity fight. Classes are prefixed <code>m-</code>.
                </Card>
                <Card title='Server-rendered'>
                    Components render on the server and hydrate: no DOM access in a view, ids that match between server and
                    browser.
                </Card>
            </Grid>
            <Specimen
                code={`
@import '@bitstillery/mithril/components.css';
@import '@bitstillery/mithril/components/base.css'; /* optional page baseline */

:root {
    --m-hue-brand: 195;
    --m-chroma-brand: 0.1;
    --m-font-sans: 'Inter', system-ui, sans-serif;
}
`}
                subtitle='Import the stylesheet once, then set your seeds.'
                title='Getting started'
            >
                <pre class='guide-code'>{`import {Button, FieldText} from '@bitstillery/mithril/components'

const $form = state({name: ''}, 'form')

m(FieldText, {label: 'Name', model: $form.$name})
m(Button, {tone: 'brand', variant: 'solid'}, 'Save')`}</pre>
            </Specimen>
        </Stack>
    )
}

// ── Colour ───────────────────────────────────────────────────────────────────

const SURFACES = [
    ['--m-surface-sunken', 'Wells and inset areas', '--m-shadow-inset'],
    ['--m-surface-page', 'The app floor', null],
    ['--m-surface-card', 'Resting content', '--m-shadow-1'],
    ['--m-surface-raised', 'Sticky bars and panels', '--m-shadow-2'],
    ['--m-surface-overlay', 'Menus, popovers, dialogs', '--m-shadow-3'],
] as const

const INKS = [
    ['--m-ink-strong', 'Headings, emphasis'],
    ['--m-ink', 'Body text'],
    ['--m-ink-muted', 'Secondary text, labels'],
    ['--m-ink-subtle', 'Placeholders and decoration only'],
    ['--m-border-strong', 'Control outlines'],
    ['--m-border', 'Dividers'],
] as const

const TONES = ['brand', 'info', 'success', 'warning', 'danger', 'neutral'] as const

/** [foreground, background, minimum] — the pairs the token system promises. */
const PAIRS: Array<[string, string, number]> = [
    ...(['sunken', 'page', 'card', 'raised', 'overlay'] as const).flatMap(
        (s): Array<[string, string, number]> => [
            ['--m-ink', `--m-surface-${s}`, 4.5],
            ['--m-ink-muted', `--m-surface-${s}`, 4.5],
            ['--m-border-strong', `--m-surface-${s}`, 3],
        ],
    ),
    ...(['brand', 'info', 'success', 'warning', 'danger'] as const).flatMap(
        (t): Array<[string, string, number]> => [
            [`--m-${t}-ink`, '--m-surface-card', 4.5],
            [`--m-${t}-ink`, `--m-${t}-soft`, 4.5],
            [`--m-on-${t}`, `--m-${t}`, 4.5],
        ],
    ),
]

class ContrastTable extends MithrilComponent {
    private rows: Array<{bg: string; fg: string; min: number; ratio: number | null}> = []
    private key = ''

    override oncreate(): void {
        this.measure()
    }

    override onupdate(): void {
        this.measure()
    }

    /** After the render, because the theme switch applies its choice to the document only then. */
    private measure(): void {
        const rows = PAIRS.map(([fg, bg, min]) => {
            const a = resolveToken(fg)
            const b = resolveToken(bg)
            return {bg, fg, min, ratio: a && b ? contrast(a, b) : null}
        })
        const key = rows.map((r) => r.ratio?.toFixed(2)).join()
        if (key === this.key) return
        this.key = key
        this.rows = rows
        m.redraw()
    }

    view(): Children {
        const failing = this.rows.filter((r) => r.ratio != null && r.ratio < r.min).length
        return (
            <Stack gap={3}>
                <Inline gap={2}>
                    {failing === 0 ? (
                        <Badge dot tone='success'>
                            Every pair passes
                        </Badge>
                    ) : (
                        <Badge dot tone='danger'>
                            {failing} below the minimum
                        </Badge>
                    )}
                    <span class='guide-note'>Measured live, in the current theme and brand.</span>
                </Inline>
                <div class='guide-contrast'>
                    {this.rows.map((row) => (
                        <div class='guide-contrast-row' data-fail={row.ratio != null && row.ratio < row.min ? '' : undefined}>
                            <span
                                class='guide-contrast-sample'
                                style={`background: var(${row.bg}); color: var(${row.fg}); border-color: var(${row.fg})`}
                            >
                                Aa
                            </span>
                            <code>{row.fg}</code>
                            <span class='guide-note'>on</span>
                            <code>{row.bg}</code>
                            <b>{row.ratio == null ? '—' : row.ratio.toFixed(2)}</b>
                            <span class='guide-note'>≥ {row.min}</span>
                        </div>
                    ))}
                </div>
            </Stack>
        )
    }
}

function colour(): Children {
    return (
        <Stack gap={5}>
            <Specimen subtitle='Back to front. Elevation is a surface and its shadow, set together.' title='Surfaces'>
                <div class='guide-ladder'>
                    {SURFACES.map(([token, use, shadow]) => (
                        <div
                            class='guide-ladder-step'
                            style={`background: var(${token}); box-shadow: ${shadow ? `var(${shadow})` : 'none'}`}
                        >
                            <code>{token}</code>
                            <span>{use}</span>
                            {shadow && <code class='guide-note'>+ {shadow}</code>}
                        </div>
                    ))}
                </div>
            </Specimen>
            <Specimen subtitle='Ink for text, lines for structure.' title='Ink and lines'>
                <Grid gap={3} min='14rem'>
                    {INKS.map(([token, use]) => (
                        <div class='guide-swatch'>
                            <span class='guide-swatch-chip' style={`background: var(${token})`} />
                            <code>{token}</code>
                            <span class='guide-note'>{use}</span>
                        </div>
                    ))}
                </Grid>
            </Specimen>
            <Specimen
                subtitle='Each tone has a solid fill, the colour on it, an ink for text, a soft fill and a border.'
                title='Tones'
            >
                <div class='guide-tones'>
                    {TONES.map((tone) => (
                        <div class='guide-tone'>
                            <b>{tone}</b>
                            {['', '-ink', '-soft', '-border'].map((part) => (
                                <span
                                    class='guide-tone-chip'
                                    style={`background: var(--m-${tone}${part})`}
                                    title={`--m-${tone}${part}`}
                                />
                            ))}
                            <span class='guide-tone-chip' style={`background: var(--m-${tone}); color: var(--m-on-${tone})`}>
                                Aa
                            </span>
                        </div>
                    ))}
                </div>
            </Specimen>
            <Specimen subtitle='WCAG 2: 4.5 for text, 3 for a control outline.' title='Contrast'>
                <ContrastTable />
            </Specimen>
            <Rules
                do={[
                    'Use a tone for meaning — success, warning, danger — and the brand for the one main action.',
                    <>
                        Pin a region's theme with <code>data-theme</code> on it: a dark band in a light page.
                    </>,
                    'Re-brand with the seeds; override a semantic token only for what a seed cannot express.',
                ]}
                dont={[
                    'Write a colour literal in component CSS: it will not follow the theme or the brand.',
                    <>
                        Use <code>--m-ink-subtle</code> for text a person must read.
                    </>,
                    'Mix a pinned surface with an ink that flips: invisible in light, broken in dark.',
                ]}
            />
        </Stack>
    )
}

// ── Typography ───────────────────────────────────────────────────────────────

const SIZES = ['4xl', '3xl', '2xl', 'xl', 'lg', 'md', 'sm', 'xs'] as const

function typography(): Children {
    return (
        <Stack gap={5}>
            <Specimen subtitle='rem, so the reader’s own size setting scales everything.' title='Type scale'>
                <Stack gap={3}>
                    {SIZES.map((size) => (
                        <div class='guide-type-row'>
                            <code>--m-font-size-{size}</code>
                            <span style={`font-size: var(--m-font-size-${size})`}>The quick brown fox</span>
                        </div>
                    ))}
                </Stack>
            </Specimen>
            <Specimen
                subtitle='Display for titles, sans for everything else, mono for code and figures.'
                title='Families and weights'
            >
                <Stack gap={2}>
                    <span style='font-family: var(--m-font-display); font-size: var(--m-font-size-2xl); font-weight: var(--m-font-weight-bold)'>
                        Display — --m-font-display
                    </span>
                    {(['regular', 'medium', 'semibold', 'bold'] as const).map((w) => (
                        <span style={`font-weight: var(--m-font-weight-${w})`}>
                            Sans {w} — --m-font-weight-{w}
                        </span>
                    ))}
                    <code style='font-size: var(--m-font-size-md)'>Mono 0123456789 — --m-font-mono</code>
                </Stack>
            </Specimen>
            <Rules
                do={[
                    'Set the app’s fonts once, on :root, through the family tokens.',
                    'Use tabular figures for numbers in columns.',
                ]}
                dont={['Size text in px: it ignores the reader’s settings.', 'Pick a size between two steps of the scale.']}
            />
        </Stack>
    )
}

// ── Space, shape, elevation ──────────────────────────────────────────────────

function space(): Children {
    return (
        <Stack gap={5}>
            <Specimen
                subtitle='A 4 px grid. The gap between things belongs to their container (Stack, Inline, Grid).'
                title='Space'
            >
                <Stack gap={2}>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                        <div class='guide-space-row'>
                            <code>--m-space-{n}</code>
                            <span class='guide-space-bar' style={`width: var(--m-space-${n})`} />
                        </div>
                    ))}
                </Stack>
            </Specimen>
            <Specimen title='Radius'>
                <Inline gap={4}>
                    {(['sm', 'md', 'lg', 'full'] as const).map((r) => (
                        <div class='guide-radius' style={`border-radius: var(--m-radius-${r})`}>
                            <code>{r}</code>
                        </div>
                    ))}
                </Inline>
            </Specimen>
            <Specimen subtitle='Pair each shadow with its surface, as under Colour.' title='Elevation'>
                <Inline gap={5}>
                    {['inset', '1', '2', '3', '4'].map((s) => (
                        <div class='guide-elevation' style={`box-shadow: var(--m-shadow-${s})`}>
                            <code>--m-shadow-{s}</code>
                        </div>
                    ))}
                </Inline>
            </Specimen>
            <Specimen
                subtitle='On a coarse pointer the small and medium heights grow to a 44 px touch target.'
                title='Control heights'
            >
                <Inline align='end' gap={3}>
                    {(['sm', 'md', 'lg'] as const).map((s) => (
                        <div class='guide-height' style={`height: var(--m-control-height-${s})`}>
                            <code>{s}</code>
                        </div>
                    ))}
                </Inline>
            </Specimen>
        </Stack>
    )
}

function motion(): Children {
    return (
        <Stack gap={5}>
            <Specimen subtitle='Reduced motion sets every duration to 0.' title='Durations and easing'>
                <Stack gap={3}>
                    {(['duration-fast', 'duration', 'duration-slow'] as const).map((d) => (
                        <div class='guide-motion'>
                            <code>--m-{d}</code>
                            <span class='guide-motion-track'>
                                <span class='guide-motion-dot' style={`transition-duration: var(--m-${d})`} />
                            </span>
                        </div>
                    ))}
                    <span class='guide-note'>Hover the tracks. Easing: --m-ease, --m-ease-in, --m-ease-out.</span>
                </Stack>
            </Specimen>
        </Stack>
    )
}

// ── Icons ────────────────────────────────────────────────────────────────────

function icons(): Children {
    return (
        <Stack gap={5}>
            <Specimen
                code={`
registerIcons({
    star: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
})

m(Icon, {name: 'star', size: 'md'})
m(Button, {icon: 'star'}, 'Favourite')
`}
                subtitle='Stroked in currentColor on a 24 px grid; an app registers its own set or replaces these.'
                title='The registry'
            >
                <div class='guide-icons'>
                    {iconNames().map((name) => (
                        <div class='guide-icon'>
                            <Icon name={name} size='lg' />
                            <code>{name}</code>
                        </div>
                    ))}
                </div>
            </Specimen>
            <Specimen title='Sizes'>
                <Inline gap={4}>
                    <Icon name='settings' size='sm' />
                    <Icon name='settings' size='md' />
                    <Icon name='settings' size='lg' />
                    <span style='font-size: var(--m-font-size-2xl)'>
                        <Icon name='settings' /> follows the text
                    </span>
                </Inline>
            </Specimen>
        </Stack>
    )
}

export const FOUNDATIONS: GuidePage[] = [
    {icon: 'home', intro: 'What the library is built on, and how to start.', slug: 'overview', title: 'Overview', view: overview},
    {
        icon: 'palette',
        intro: 'Surfaces, ink and tones, all derived from a few brand seeds.',
        slug: 'colour',
        title: 'Colour',
        view: colour,
    },
    {icon: 'type', intro: 'One scale, three families, four weights.', slug: 'typography', title: 'Typography', view: typography},
    {icon: 'ruler', intro: 'Space, radius, elevation and control heights.', slug: 'space', title: 'Space and shape', view: space},
    {icon: 'activity', intro: 'Short, and gone for those who ask for less.', slug: 'motion', title: 'Motion', view: motion},
    {icon: 'grid', intro: 'Inline SVG from a registry.', slug: 'icons', title: 'Icons', view: icons},
]
