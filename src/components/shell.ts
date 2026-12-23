import m, {MithrilComponent} from '../index'
import {cx} from './core'
import {CloseButton} from './elements'
import {Icon} from './icon'
import {isExternal} from './link'

import type {Children, ComponentVnode as Vnode} from '../render/vnode'
import type {Model} from './core'

/*
 * The application frame: a navigation panel on the left, the main column (header, scrolling content,
 * footer) and a context panel on the right — the layout of a chat client or an admin tool, where the
 * right panel holds whatever the main column has selected: a thread, a record's details, its form.
 *
 * It is one CSS grid, and it responds to its *own* width through container queries, not to the
 * window's: a shell embedded in a narrower box lays itself out for that box. Three arrangements:
 *
 *   wide    (≥ 1100 px)  nav | main | context      the context opens as a third column
 *   medium  (720–1099)   nav | main                the context slides over main from the right
 *   narrow  (< 720)      main                      nav and context are drawers over main
 *
 * Which panels are open is the app's, as `model`s: `navOpen` only means anything where the nav is a
 * drawer, `contextOpen` everywhere, and `navCollapsed` only where the nav is a column, which it then
 * narrows to a rail of icons. Widths are models too, so a dragged width can live in a Store.
 */

export interface ShellAttrs {
    class?: string | undefined
    /** Close the nav drawer when a link or `[data-close-nav]` inside it is clicked. Default true. */
    closeNavOnSelect?: boolean | undefined
    /** The context panel's content; leave it out for a shell without one. */
    context?: Children
    /** Under the context's content, outside its scroll: Save and Cancel for a form in it. */
    contextFooter?: Children
    contextLabel?: string | undefined
    contextOpen?: Model<boolean> | undefined
    contextTitle?: Children
    contextWidth?: Model<number> | undefined
    /** Under the main content, outside its scroll: a composer, a pager, a form's buttons. */
    footer?: Children
    /** The main column's header: a title, actions. Put a `ShellMenuButton` first. */
    header?: Children
    /** The navigation panel's scrolling content. */
    nav: Children
    /** Below the nav's content: the signed-in person, settings. */
    navFooter?: Children
    /** Above the nav's content: the app's name, a workspace switcher. */
    navHeader?: Children
    /**
     * Narrows the nav to a rail of icons on wide and medium layouts, labels kept for assistive
     * technology; give each `NavItem` a `title` so a pointer can read it too. The drawer of the narrow
     * layout always shows the whole nav.
     */
    navCollapsed?: Model<boolean> | undefined
    navLabel?: string | undefined
    /** Whether the nav drawer is open, where it is one. Without it the narrow layout has no nav. */
    navOpen?: Model<boolean> | undefined
    /** The nav's width in px on wide and medium layouts; draggable when given. */
    navWidth?: Model<number> | undefined
}

/** Below this width the nav is a drawer; the CSS container query uses the same number. */
const NARROW = 720

const NAV_WIDTH = {min: 180, max: 420}
const CONTEXT_WIDTH = {min: 280, max: 720}

export class Shell extends MithrilComponent<ShellAttrs> {
    private root: HTMLElement | null = null

    override oncreate(vnode: Vnode<ShellAttrs> & {dom?: Element}): void {
        this.root = (vnode.dom as HTMLElement | undefined) ?? null
    }

    private narrow(): boolean {
        return (this.root?.clientWidth ?? Infinity) < NARROW
    }

    view({attrs, children}: Vnode<ShellAttrs>): Children {
        const navOpen = attrs.navOpen?.value ?? false
        const contextOpen = attrs.context != null && (attrs.contextOpen?.value ?? true)
        const closeNav = () => {
            if (attrs.navOpen) attrs.navOpen.value = false
        }
        const closeContext = () => {
            if (attrs.contextOpen) attrs.contextOpen.value = false
        }
        const collapsed = attrs.navCollapsed?.value ?? false
        const style = [
            attrs.navWidth ? `--m-shell-nav-width: ${attrs.navWidth.value}px` : '',
            attrs.contextWidth ? `--m-shell-context: ${attrs.contextWidth.value}px` : '',
        ]
            .filter(Boolean)
            .join('; ')

        return m(
            'div',
            {
                class: cx('m-shell', attrs.class),
                style: style || undefined,
                'data-nav-collapsed': collapsed ? '' : undefined,
                'data-nav-open': navOpen ? '' : undefined,
                'data-context-open': contextOpen ? '' : undefined,
                onkeydown: (event: KeyboardEvent) => {
                    if (event.key !== 'Escape' || event.defaultPrevented) return
                    // The drawer on top goes first.
                    if (navOpen && this.narrow()) closeNav()
                    else if (contextOpen && attrs.contextOpen) closeContext()
                    else return
                    event.preventDefault()
                },
            },
            m('div.m-shell-grid', [
                m(
                    'nav.m-shell-nav',
                    {
                        'aria-label': attrs.navLabel ?? 'Navigation',
                        onclick: (event: MouseEvent) => {
                            if (attrs.closeNavOnSelect === false || !navOpen || !this.narrow()) return
                            const target = event.target as Element | null
                            if (target?.closest('a[href], [data-close-nav]')) closeNav()
                        },
                    },
                    attrs.navHeader == null ? null : m('div.m-shell-nav-head', attrs.navHeader),
                    m('div.m-shell-scroll', attrs.nav),
                    attrs.navFooter == null ? null : m('div.m-shell-nav-foot', attrs.navFooter),
                    attrs.navWidth && !collapsed
                        ? m(ResizeHandle, {model: attrs.navWidth, edge: 'end', ...NAV_WIDTH, label: 'Resize navigation'})
                        : null,
                ),
                m(
                    'main.m-shell-main',
                    attrs.header == null ? null : m('header.m-shell-header', attrs.header),
                    m('div.m-shell-content', children),
                    attrs.footer == null ? null : m('footer.m-shell-footer', attrs.footer),
                ),
                attrs.context == null
                    ? null
                    : m(
                          SidePanel,
                          {
                              class: 'm-shell-context',
                              footer: attrs.contextFooter,
                              label: attrs.contextLabel,
                              onclose: attrs.contextOpen ? closeContext : undefined,
                              open: contextOpen,
                              title: attrs.contextTitle,
                              width: attrs.contextWidth,
                          },
                          attrs.context,
                      ),
            ]),
            // Behind a drawer; which drawers have one is the stylesheet's call, per layout.
            m('div.m-shell-scrim', {
                'aria-hidden': 'true',
                onclick: () => {
                    closeNav()
                    if (!this.wide()) closeContext()
                },
            }),
        )
    }

    private wide(): boolean {
        return (this.root?.clientWidth ?? Infinity) >= 1100
    }
}

export interface SidePanelAttrs {
    /** In the head, before the close button. */
    actions?: Children
    class?: string | undefined
    /** Drop the body padding, for content that brings its own. */
    flush?: boolean | undefined
    /** Under the content, outside its scroll: Save and Cancel for a form in it. */
    footer?: Children
    icon?: string | undefined
    /** The panel's accessible name. */
    label?: string | undefined
    /** Draws the close button. */
    onclose?: (() => void) | undefined
    onkeydown?: ((event: KeyboardEvent) => void) | undefined
    /** Default true. A closed panel stays in the tree, `inert`, so its host can slide it out. */
    open?: boolean | undefined
    title?: Children
    /** Its width in px, dragged by its inner edge; the host lays it out by `--m-side-panel-width`. */
    width?: Model<number> | undefined
}

/**
 * The panel a `Shell` shows its `context` in, for a page that places one itself: beside a list, say,
 * inside a tab. It draws the head, the scrolling body and the foot; where it sits, how wide it is and
 * how it opens are its host's.
 */
export class SidePanel extends MithrilComponent<SidePanelAttrs> {
    view({attrs, children}: Vnode<SidePanelAttrs>): Children {
        const open = attrs.open ?? true
        return m(
            'aside.m-side-panel',
            {
                class: attrs.class,
                'aria-label': attrs.label ?? 'Details',
                inert: !open,
                onkeydown: attrs.onkeydown,
                style: attrs.width ? `--m-side-panel-width: ${attrs.width.value}px` : undefined,
                // A click anywhere in the panel puts the focus in reach of its keys.
                tabindex: attrs.onkeydown ? -1 : undefined,
            },
            attrs.width ? m(ResizeHandle, {model: attrs.width, edge: 'start', ...CONTEXT_WIDTH, label: 'Resize details'}) : null,
            m('header.m-side-panel-head', [
                attrs.icon ? m('span.m-side-panel-icon', m(Icon, {name: attrs.icon})) : null,
                m('h2.m-side-panel-title', attrs.title),
                attrs.actions == null ? null : m('div.m-side-panel-actions', attrs.actions),
                attrs.onclose ? m(CloseButton, {onclick: attrs.onclose, label: 'Close details'}) : null,
            ]),
            m('div.m-shell-scroll.m-side-panel-body', {'data-padded': attrs.flush ? undefined : ''}, children),
            attrs.footer == null ? null : m('footer.m-side-panel-foot', attrs.footer),
        )
    }
}

interface ResizeAttrs {
    /** Which edge of its panel the handle sits on: `end` drags right to grow, `start` drags left. */
    edge: 'start' | 'end'
    label: string
    max: number
    min: number
    model: Model<number>
}

/**
 * A panel's draggable edge: pointer drag, or the arrow keys while it has focus (a `separator` with a
 * value, which is how a screen reader announces a splitter).
 */
class ResizeHandle extends MithrilComponent<ResizeAttrs> {
    view({attrs}: Vnode<ResizeAttrs>): Children {
        const clamp = (n: number) => Math.round(Math.min(attrs.max, Math.max(attrs.min, n)))
        const sign = attrs.edge === 'end' ? 1 : -1
        return m('div.m-shell-resize', {
            role: 'separator',
            tabindex: 0,
            'aria-orientation': 'vertical',
            'aria-label': attrs.label,
            'aria-valuenow': attrs.model.value,
            'aria-valuemin': attrs.min,
            'aria-valuemax': attrs.max,
            'data-edge': attrs.edge,
            onpointerdown: (event: PointerEvent) => {
                const handle = event.currentTarget as HTMLElement
                const startX = event.clientX
                const startWidth = attrs.model.value
                handle.setPointerCapture(event.pointerId)
                handle.dataset.dragging = ''
                const move = (e: PointerEvent) => {
                    attrs.model.value = clamp(startWidth + sign * (e.clientX - startX))
                }
                const up = () => {
                    delete handle.dataset.dragging
                    handle.removeEventListener('pointermove', move)
                    handle.removeEventListener('pointerup', up)
                    handle.removeEventListener('pointercancel', up)
                }
                handle.addEventListener('pointermove', move)
                handle.addEventListener('pointerup', up)
                handle.addEventListener('pointercancel', up)
                event.preventDefault()
            },
            onkeydown: (event: KeyboardEvent) => {
                const step = event.shiftKey ? 64 : 16
                if (event.key === 'ArrowRight') attrs.model.value = clamp(attrs.model.value + sign * step)
                else if (event.key === 'ArrowLeft') attrs.model.value = clamp(attrs.model.value - sign * step)
                else if (event.key === 'Home') attrs.model.value = attrs.min
                else if (event.key === 'End') attrs.model.value = attrs.max
                else return
                event.preventDefault()
            },
        })
    }
}

export interface ShellMenuButtonAttrs {
    label?: string | undefined
    model: Model<boolean>
}

/** Opens the nav drawer; shown only where the nav is one. Put it first in the shell's `header`. */
export class ShellMenuButton extends MithrilComponent<ShellMenuButtonAttrs> {
    view({attrs}: Vnode<ShellMenuButtonAttrs>): Children {
        return m(
            'button.m-shell-menu',
            {
                type: 'button',
                'aria-label': attrs.label ?? 'Open navigation',
                'aria-expanded': attrs.model.value ? 'true' : 'false',
                onclick: () => {
                    attrs.model.value = !attrs.model.value
                },
            },
            m('span.m-shell-menu-bars', {'aria-hidden': 'true'}),
        )
    }
}

export interface ShellCollapseButtonAttrs {
    labels?: {collapse?: string | undefined; expand?: string | undefined} | undefined
    /** The same model as the shell's `navCollapsed`. */
    model: Model<boolean>
}

/** Narrows the nav to its rail and back; hidden where the nav is a drawer. Put it in `navFooter` or `navHeader`. */
export class ShellCollapseButton extends MithrilComponent<ShellCollapseButtonAttrs> {
    view({attrs}: Vnode<ShellCollapseButtonAttrs>): Children {
        const collapsed = attrs.model.value
        return m(
            'button.m-shell-collapse',
            {
                'aria-expanded': collapsed ? 'false' : 'true',
                'aria-label': collapsed
                    ? (attrs.labels?.expand ?? 'Expand navigation')
                    : (attrs.labels?.collapse ?? 'Collapse navigation'),
                type: 'button',
                onclick: () => {
                    attrs.model.value = !collapsed
                },
            },
            m(Icon, {name: collapsed ? 'chevrons-right' : 'chevrons-left'}),
        )
    }
}

// ── Navigation content ───────────────────────────────────────────────────────

export interface NavGroupAttrs {
    /** Right of the title, outside the toggle: an "add" button. */
    actions?: Children
    /** Open while true; the title then toggles it. Without a model the group is always open. */
    model?: Model<boolean> | undefined
    title: Children
}

/** A titled run of `NavItem`s, as a sidebar's "Channels" section is. */
export class NavGroup extends MithrilComponent<NavGroupAttrs> {
    view({attrs, children}: Vnode<NavGroupAttrs>): Children {
        const open = attrs.model?.value ?? true
        return m('div.m-nav-group', {'data-open': open ? '' : undefined}, [
            m('div.m-nav-group-head', [
                attrs.model
                    ? m(
                          'button.m-nav-group-title',
                          {
                              type: 'button',
                              'aria-expanded': open ? 'true' : 'false',
                              onclick: () => {
                                  attrs.model!.value = !open
                              },
                          },
                          m('span.m-nav-group-chevron', {'aria-hidden': 'true'}),
                          attrs.title,
                      )
                    : m('span.m-nav-group-title', attrs.title),
                attrs.actions == null ? null : m('div.m-nav-group-actions', attrs.actions),
            ]),
            open ? m('div.m-nav-group-items', {role: 'list'}, children) : null,
        ])
    }
}

export interface NavItemAttrs {
    /** The current page: highlighted, and `aria-current`. */
    active?: boolean | undefined
    /** A count after the label; a number above 0 also makes the label strong, as unread does. */
    badge?: Children
    class?: string | undefined
    href?: string | undefined
    icon?: Children
    /** Dimmed: archived, offline, muted. */
    muted?: boolean | undefined
    onclick?: ((event: MouseEvent) => unknown) | undefined
    /** Shown on hover: the label, for a nav collapsed to its rail. */
    title?: string | undefined
}

export class NavItem extends MithrilComponent<NavItemAttrs> {
    view({attrs, children}: Vnode<NavItemAttrs>): Children {
        const unread = typeof attrs.badge === 'number' && attrs.badge > 0
        // A route path routes inside the app; a fragment or a URL with a scheme is the browser's.
        const routes = attrs.href != null && attrs.href.startsWith('/') && !isExternal(attrs.href)
        const tag = routes ? m.route.Link : attrs.href == null ? 'button' : 'a'
        return m(
            tag as 'a',
            {
                class: cx('m-nav-item', attrs.class),
                role: 'listitem',
                href: attrs.href,
                type: attrs.href ? undefined : 'button',
                onclick: attrs.onclick,
                title: attrs.title,
                'aria-current': attrs.active ? 'page' : undefined,
                'data-unread': unread ? '' : undefined,
                'data-muted': attrs.muted ? '' : undefined,
                // A button inside the nav closes the drawer as a link does.
                'data-close-nav': attrs.href ? undefined : '',
            },
            attrs.icon == null ? null : m('span.m-nav-item-icon', {'aria-hidden': 'true'}, attrs.icon),
            m('span.m-nav-item-label', children),
            attrs.badge == null ? null : m('span.m-nav-item-badge', attrs.badge),
        )
    }
}
