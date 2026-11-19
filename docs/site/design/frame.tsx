import m, {MithrilComponent} from '../../../src/index'
import {
    Badge,
    Card,
    FieldSelect,
    FieldSlider,
    Icon,
    Inline,
    NavGroup,
    NavItem,
    Popover,
    Button,
    Shell,
    ShellMenuButton,
    ThemeSwitch,
} from '../../../src/components'
import {signal} from '../../../src/index'

import {brand, theme} from './state'

import type {Children, ComponentVnode as Vnode} from '../../../src/render/vnode'

/*
 * The guide's frame is built from the library itself: a Shell with the page list in its nav and the
 * theme and brand controls in its header. Whatever looks wrong in the frame is a finding too.
 */

export interface GuidePage {
    icon: string
    /** One line under the title: what the page is for. */
    intro: string
    slug: string
    title: string
    view: () => Children
}

export interface GuideSection {
    pages: GuidePage[]
    title: string
}

// ── Brand ────────────────────────────────────────────────────────────────────

interface Preset {
    brandChroma: number
    brandHue: number
    label: string
    neutralChroma: number
    neutralHue: number
}

/** Example brands: each is nothing but four seed values, which is the point of the token system. */
export const PRESETS: Record<string, Preset> = {
    default: {brandChroma: 0.12, brandHue: 250, label: 'Default', neutralChroma: 0.012, neutralHue: 250},
    teal: {brandChroma: 0.1, brandHue: 195, label: 'Teal', neutralChroma: 0.01, neutralHue: 210},
    violet: {brandChroma: 0.14, brandHue: 295, label: 'Violet', neutralChroma: 0.012, neutralHue: 285},
    amber: {brandChroma: 0.13, brandHue: 55, label: 'Amber', neutralChroma: 0.012, neutralHue: 60},
    forest: {brandChroma: 0.11, brandHue: 150, label: 'Forest', neutralChroma: 0.01, neutralHue: 150},
    graphite: {brandChroma: 0.03, brandHue: 260, label: 'Graphite', neutralChroma: 0.004, neutralHue: 260},
}

export function applyPreset(key: string): void {
    const preset = PRESETS[key]
    if (!preset) return
    brand.preset = key
    brand.brandHue = preset.brandHue
    brand.brandChroma = preset.brandChroma
    brand.neutralHue = preset.neutralHue
    brand.neutralChroma = preset.neutralChroma
}

/** Writes the seeds onto the document, as an app sets its brand on `:root`. */
function applyBrand(): void {
    const root = document.documentElement.style
    root.setProperty('--m-hue-brand', String(brand.brandHue))
    root.setProperty('--m-chroma-brand', String(brand.brandChroma))
    root.setProperty('--m-hue-neutral', String(brand.neutralHue))
    root.setProperty('--m-chroma-neutral', String(brand.neutralChroma))
}

const brandOpen = signal(false)

class BrandControls extends MithrilComponent {
    view(): Children {
        return (
            <Popover
                label='Brand'
                model={brandOpen}
                placement='bottom-end'
                trigger={
                    <Button icon='settings' size='sm' variant='ghost'>
                        Brand
                    </Button>
                }
            >
                <div class='guide-brand'>
                    <FieldSelect
                        label='Preset'
                        model={brand.$preset}
                        onchange={(key) => {
                            if (key) applyPreset(key)
                        }}
                        options={Object.entries(PRESETS).map(([value, preset]) => ({label: preset.label, value}))}
                    />
                    <FieldSlider label='Brand hue' max={360} model={brand.$brandHue} />
                    <FieldSlider
                        format={(v) => v.toFixed(3)}
                        label='Brand chroma'
                        max={0.2}
                        model={brand.$brandChroma}
                        step={0.005}
                    />
                    <FieldSlider label='Neutral hue' max={360} model={brand.$neutralHue} />
                    <FieldSlider
                        format={(v) => v.toFixed(3)}
                        label='Neutral chroma'
                        max={0.04}
                        model={brand.$neutralChroma}
                        step={0.002}
                    />
                    <p class='guide-note'>
                        These four seeds are all a brand sets; every surface, ink and tone is derived from them. Check the
                        contrast table under Colour after changing them.
                    </p>
                </div>
            </Popover>
        )
    }
}

// ── Specimen ─────────────────────────────────────────────────────────────────

export interface SpecimenAttrs {
    code?: string | undefined
    /** What the specimen's models hold now, by name. */
    models?: Record<string, () => unknown> | undefined
    subtitle?: Children
    title: string
}

/** One component on show: the live demo, the values its models hold, and how it is written. */
export class Specimen extends MithrilComponent<SpecimenAttrs> {
    view({attrs, children}: Vnode<SpecimenAttrs>): Children {
        const id = attrs.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
        return (
            <section class='guide-specimen' id={id}>
                <Card subtitle={attrs.subtitle} title={attrs.title}>
                    <div class='guide-demo'>{children}</div>
                    {attrs.models && (
                        <div class='guide-models'>
                            {Object.entries(attrs.models).map(([name, read]) => (
                                <span>
                                    {name} = <b>{JSON.stringify(read())}</b>
                                </span>
                            ))}
                        </div>
                    )}
                    {attrs.code && <pre class='guide-code'>{attrs.code.trim()}</pre>}
                </Card>
            </section>
        )
    }
}

/** Do and don't, side by side: the rules a reviewer bounces. */
export class Rules extends MithrilComponent<{do: readonly Children[]; dont: readonly Children[]}> {
    view({attrs}: Vnode<{do: readonly Children[]; dont: readonly Children[]}>): Children {
        return (
            <div class='guide-rules'>
                <div class='guide-rule' data-kind='do'>
                    <h3>
                        <Icon name='check-circle' /> Do
                    </h3>
                    <ul>
                        {attrs.do.map((rule) => (
                            <li>{rule}</li>
                        ))}
                    </ul>
                </div>
                <div class='guide-rule' data-kind='dont'>
                    <h3>
                        <Icon name='alert-circle' /> Don't
                    </h3>
                    <ul>
                        {attrs.dont.map((rule) => (
                            <li>{rule}</li>
                        ))}
                    </ul>
                </div>
            </div>
        )
    }
}

// ── Frame ────────────────────────────────────────────────────────────────────

const navOpen = signal(false)

export interface GuideAttrs {
    sections: readonly GuideSection[]
    slug: string
}

export class Guide extends MithrilComponent<GuideAttrs> {
    override oncreate(): void {
        applyBrand()
    }

    override onupdate(): void {
        applyBrand()
    }

    view({attrs}: Vnode<GuideAttrs>): Children {
        const pages = attrs.sections.flatMap((section) => section.pages)
        const page = pages.find((p) => p.slug === attrs.slug) ?? pages[0]
        const go = (slug: string) => (event: MouseEvent) => {
            event.preventDefault()
            navOpen.value = false
            m.route.set(`/${slug}`)
            window.scrollTo(0, 0)
        }
        return (
            <Shell
                class='guide-shell'
                header={[
                    <ShellMenuButton model={navOpen} />,
                    <h1 class='guide-title'>{page?.title}</h1>,
                    <Inline class='guide-tools' gap={2} nowrap>
                        <BrandControls />
                        <ThemeSwitch model={theme} />
                    </Inline>,
                ]}
                nav={attrs.sections.map((section) => (
                    <NavGroup title={section.title}>
                        {section.pages.map((p) => (
                            <NavItem
                                active={p.slug === page?.slug}
                                href={`/design/${p.slug}`}
                                icon={<Icon name={p.icon} />}
                                onclick={go(p.slug)}
                            >
                                {p.title}
                            </NavItem>
                        ))}
                    </NavGroup>
                ))}
                navFooter={
                    <a class='guide-back' href='/'>
                        <Icon name='arrow-left' /> Mithril docs
                    </a>
                }
                navHeader={
                    <div class='guide-brandmark'>
                        <span class='guide-logo' aria-hidden='true' />
                        <span>
                            <strong>Mithril</strong> design
                        </span>
                        <Badge tone='brand' variant='outline'>
                            beta
                        </Badge>
                    </div>
                }
                navLabel='Design guide'
                navOpen={navOpen}
            >
                <article class='guide-page'>
                    {page && <p class='guide-intro'>{page.intro}</p>}
                    {page?.view()}
                </article>
            </Shell>
        )
    }
}
