import m, {MithrilComponent} from '../index'
import {cx} from './core'
import {CloseButton} from './elements'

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
 * drawer, `contextOpen` everywhere. Widths are models too, so a dragged width can live in a Store.
 */

export interface ShellAttrs {
    /** The navigation panel's scrolling content. */
    nav: Children
    /** Above the nav's content: the app's name, a workspace switcher. */
    navHeader?: Children
    /** Below it: the signed-in person, settings. */
    navFooter?: Children
    navLabel?: string | undefined
    /** Whether the nav drawer is open, where it is one. Without it the narrow layout has no nav. */
    navOpen?: Model<boolean> | undefined
    /** The nav's width in px on wide and medium layouts; draggable when given. */
    navWidth?: Model<number> | undefined

    /** The main column's header: a title, actions. Put a `ShellMenuButton` first. */
    header?: Children
    /** Under the main content, outside its scroll: a composer, a pager, a form's buttons. */
    footer?: Children

    /** The context panel's content; leave it out for a shell without one. */
    context?: Children
    contextTitle?: Children
    /** Under the context's content, outside its scroll: Save and Cancel for a form in it. */
    contextFooter?: Children
    contextOpen?: Model<boolean> | undefined
    contextWidth?: Model<number> | undefined
    contextLabel?: string | undefined

    /** Close the nav drawer when a link or `[data-close-nav]` inside it is clicked. Default true. */
    closeNavOnSelect?: boolean | undefined
    class?: string | undefined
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
        const style = [
            attrs.navWidth ? `--m-shell-nav: ${attrs.navWidth.value}px` : '',
            attrs.contextWidth ? `--m-shell-context: ${attrs.contextWidth.value}px` : '',
        ]
            .filter(Boolean)
            .join('; ')

        return m(
            'div',
            {
                class: cx('m-shell', attrs.class),
                style: style || undefined,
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
            m('div.m-shell__grid', [
                m(
                    'nav.m-shell__nav',
                    {
                        'aria-label': attrs.navLabel ?? 'Navigation',
                        onclick: (event: MouseEvent) => {
                            if (attrs.closeNavOnSelect === false || !navOpen || !this.narrow()) return
                            const target = event.target as Element | null
                            if (target?.closest('a[href], [data-close-nav]')) closeNav()
                        },
                    },
                    attrs.navHeader == null ? null : m('div.m-shell__nav-head', attrs.navHeader),
                    m('div.m-shell__scroll', attrs.nav),
                    attrs.navFooter == null ? null : m('div.m-shell__nav-foot', attrs.navFooter),
                    attrs.navWidth
                        ? m(ResizeHandle, {model: attrs.navWidth, edge: 'end', ...NAV_WIDTH, label: 'Resize navigation'})
                        : null,
                ),
                m(
                    'main.m-shell__main',
                    attrs.header == null ? null : m('header.m-shell__header', attrs.header),
                    m('div.m-shell__content', children),
                    attrs.footer == null ? null : m('footer.m-shell__footer', attrs.footer),
                ),
                attrs.context == null
                    ? null
                    : m(
                          'aside.m-shell__context',
                          {
                              'aria-label': attrs.contextLabel ?? 'Details',
                              // Closed, it is still in the tree so it can slide out, but not reachable.
                              inert: !contextOpen,
                          },
                          attrs.contextWidth
                              ? m(ResizeHandle, {
                                    model: attrs.contextWidth,
                                    edge: 'start',
                                    ...CONTEXT_WIDTH,
                                    label: 'Resize details',
                                })
                              : null,
                          m('header.m-shell__context-head', [
                              m('h2.m-shell__context-title', attrs.contextTitle),
                              attrs.contextOpen ? m(CloseButton, {onclick: closeContext, label: 'Close details'}) : null,
                          ]),
                          m('div.m-shell__scroll', {'data-padded': ''}, attrs.context),
                          attrs.contextFooter == null ? null : m('footer.m-shell__context-foot', attrs.contextFooter),
                      ),
            ]),
            // Behind a drawer; which drawers have one is the stylesheet's call, per layout.
            m('div.m-shell__scrim', {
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

interface ResizeAttrs {
    model: Model<number>
    /** Which edge of its panel the handle sits on: `end` drags right to grow, `start` drags left. */
    edge: 'start' | 'end'
    min: number
    max: number
    label: string
}

/**
 * A panel's draggable edge: pointer drag, or the arrow keys while it has focus (a `separator` with a
 * value, which is how a screen reader announces a splitter).
 */
class ResizeHandle extends MithrilComponent<ResizeAttrs> {
    view({attrs}: Vnode<ResizeAttrs>): Children {
        const clamp = (n: number) => Math.round(Math.min(attrs.max, Math.max(attrs.min, n)))
        const sign = attrs.edge === 'end' ? 1 : -1
        return m('div.m-shell__resize', {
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

/** Opens the nav drawer; shown only where the nav is one. Put it first in the shell's `header`. */
export class ShellMenuButton extends MithrilComponent<{model: Model<boolean>; label?: string}> {
    view({attrs}: Vnode<{model: Model<boolean>; label?: string}>): Children {
        return m(
            'button.m-shell__menu',
            {
                type: 'button',
                'aria-label': attrs.label ?? 'Open navigation',
                'aria-expanded': attrs.model.value ? 'true' : 'false',
                onclick: () => {
                    attrs.model.value = !attrs.model.value
                },
            },
            m('span.m-shell__menu-bars', {'aria-hidden': 'true'}),
        )
    }
}

// ── Navigation content ───────────────────────────────────────────────────────

export interface NavGroupAttrs {
    title: Children
    /** Open while true; the title then toggles it. Without a model the group is always open. */
    model?: Model<boolean> | undefined
    /** Right of the title, outside the toggle: an "add" button. */
    actions?: Children
}

/** A titled run of `NavItem`s, as a sidebar's "Channels" section is. */
export class NavGroup extends MithrilComponent<NavGroupAttrs> {
    view({attrs, children}: Vnode<NavGroupAttrs>): Children {
        const open = attrs.model?.value ?? true
        return m('div.m-nav-group', {'data-open': open ? '' : undefined}, [
            m('div.m-nav-group__head', [
                attrs.model
                    ? m(
                          'button.m-nav-group__title',
                          {
                              type: 'button',
                              'aria-expanded': open ? 'true' : 'false',
                              onclick: () => {
                                  attrs.model!.value = !open
                              },
                          },
                          m('span.m-nav-group__chevron', {'aria-hidden': 'true'}),
                          attrs.title,
                      )
                    : m('span.m-nav-group__title', attrs.title),
                attrs.actions == null ? null : m('div.m-nav-group__actions', attrs.actions),
            ]),
            open ? m('div.m-nav-group__items', {role: 'list'}, children) : null,
        ])
    }
}

export interface NavItemAttrs {
    href?: string | undefined
    onclick?: ((event: MouseEvent) => unknown) | undefined
    /** The current page: highlighted, and `aria-current`. */
    active?: boolean | undefined
    icon?: Children
    /** A count after the label; a number above 0 also makes the label strong, as unread does. */
    badge?: Children
    /** Dimmed: archived, offline, muted. */
    muted?: boolean | undefined
    class?: string | undefined
}

export class NavItem extends MithrilComponent<NavItemAttrs> {
    view({attrs, children}: Vnode<NavItemAttrs>): Children {
        const unread = typeof attrs.badge === 'number' && attrs.badge > 0
        return m(
            attrs.href ? 'a' : 'button',
            {
                class: cx('m-nav-item', attrs.class),
                role: 'listitem',
                href: attrs.href,
                type: attrs.href ? undefined : 'button',
                onclick: attrs.onclick,
                'aria-current': attrs.active ? 'page' : undefined,
                'data-unread': unread ? '' : undefined,
                'data-muted': attrs.muted ? '' : undefined,
                // A button inside the nav closes the drawer as a link does.
                'data-close-nav': attrs.href ? undefined : '',
            },
            attrs.icon == null ? null : m('span.m-nav-item__icon', {'aria-hidden': 'true'}, attrs.icon),
            m('span.m-nav-item__label', children),
            attrs.badge == null ? null : m('span.m-nav-item__badge', attrs.badge),
        )
    }
}
