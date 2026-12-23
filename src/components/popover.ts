import m, {MithrilComponent, signal} from '../index'
import {cx, uid} from './core'
import {Icon} from './icon'
import {isExternal} from './link'

import type {Children, ComponentVnode as Vnode} from '../render/vnode'
import type {Model} from './core'
import type {Tone} from './elements'

/*
 * Everything that floats over the page — a popover, a tooltip, a menu, the list under a combobox, a
 * calendar — is a native `[popover]`: it sits in the top layer, so no ancestor's `overflow` or
 * `z-index` can clip or bury it, and `popover="auto"` closes on Escape and on a click outside without
 * any script of ours. Positioning is ours: CSS anchor positioning isn't in every evergreen browser
 * yet, so `place()` puts the panel beside its anchor with `position: fixed` and flips it to the other
 * side when it doesn't fit.
 */

export type Side = 'top' | 'bottom' | 'left' | 'right'
export type Placement = Side | `${Side}-start` | `${Side}-end`

const OPPOSITE: Record<Side, Side> = {top: 'bottom', bottom: 'top', left: 'right', right: 'left'}
/** Kept clear between a panel and the viewport's edge. */
const MARGIN = 8

function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), Math.max(min, max))
}

/**
 * Positions `panel` (already shown, so it has a size) beside `anchor`. Returns the side it ended up
 * on, which is the requested one unless only the opposite side had room. `start`/`end` follow the
 * anchor's writing direction.
 */
export function place(anchor: Element, panel: HTMLElement, placement: Placement = 'bottom-start', offset = 6): Side {
    const a = anchor.getBoundingClientRect()
    const p = panel.getBoundingClientRect()
    const vw = document.documentElement.clientWidth
    const vh = window.innerHeight
    const [requested, alignment = 'center'] = placement.split('-') as [Side, 'start' | 'end' | undefined]
    const rtl = getComputedStyle(anchor).direction === 'rtl'
    const align = rtl && alignment !== 'center' ? (alignment === 'start' ? 'end' : 'start') : alignment

    const room: Record<Side, number> = {top: a.top, bottom: vh - a.bottom, left: a.left, right: vw - a.right}
    const vertical = requested === 'top' || requested === 'bottom'
    const need = (vertical ? p.height : p.width) + offset
    const side = room[requested] < need && room[OPPOSITE[requested]] > room[requested] ? OPPOSITE[requested] : requested

    let top: number
    let left: number
    if (vertical) {
        top = side === 'bottom' ? a.bottom + offset : a.top - offset - p.height
        left = align === 'start' ? a.left : align === 'end' ? a.right - p.width : a.left + a.width / 2 - p.width / 2
    } else {
        left = side === 'right' ? a.right + offset : a.left - offset - p.width
        top = align === 'start' ? a.top : align === 'end' ? a.bottom - p.height : a.top + a.height / 2 - p.height / 2
    }
    panel.style.left = `${Math.round(clamp(left, MARGIN, vw - p.width - MARGIN))}px`
    panel.style.top = `${Math.round(clamp(top, MARGIN, vh - p.height - MARGIN))}px`
    panel.dataset.side = side
    return side
}

export interface FloatingOptions {
    /** Make the panel at least as wide as the anchor, as a combobox's list is. */
    matchWidth?: boolean | undefined
    offset?: number | undefined
    placement?: Placement | undefined
}

function supportsPopover(el: HTMLElement): boolean {
    return typeof el.showPopover === 'function'
}

/**
 * Shows a `[popover]` panel beside an anchor and keeps it there while the page scrolls or resizes,
 * until `hide()`. The building block of every floating component; use it for one of your own.
 */
export class Floating {
    private anchor: Element | null = null
    private panel: HTMLElement | null = null
    private options: FloatingOptions = {}
    private frame = 0

    private readonly reposition = (): void => {
        if (this.frame) return
        this.frame = requestAnimationFrame(() => {
            this.frame = 0
            this.update()
        })
    }

    get open(): boolean {
        return !!this.panel?.matches(':popover-open')
    }

    show(anchor: Element, panel: HTMLElement, options: FloatingOptions = {}): void {
        this.anchor = anchor
        this.panel = panel
        this.options = options
        if (!supportsPopover(panel)) return
        if (!this.open) {
            panel.showPopover()
            window.addEventListener('scroll', this.reposition, {capture: true, passive: true})
            window.addEventListener('resize', this.reposition, {passive: true})
        }
        this.update()
    }

    /** Re-places the panel, for when its content or the anchor changed size. */
    update(): void {
        if (!this.anchor || !this.panel || !this.open) return
        if (this.options.matchWidth) this.panel.style.minWidth = `${this.anchor.getBoundingClientRect().width}px`
        place(this.anchor, this.panel, this.options.placement, this.options.offset)
    }

    hide(): void {
        window.removeEventListener('scroll', this.reposition, {capture: true})
        window.removeEventListener('resize', this.reposition)
        if (this.frame) cancelAnimationFrame(this.frame)
        this.frame = 0
        if (this.panel && this.open) this.panel.hidePopover()
    }
}

/** A toggle event's new state; `ToggleEvent` isn't in every DOM typing yet. */
function closed(event: Event): boolean {
    return (event as Event & {newState?: string}).newState === 'closed'
}

const FOCUSABLE =
    'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

/** Mithril redraws after every event handler unless the handler sets this to false. */
interface Redrawable {
    redraw?: boolean
}

/** The first focusable element in the trigger slot of a floating component's root. */
function triggerIn(root: HTMLElement | null): HTMLElement | null {
    const slot = root?.firstElementChild
    if (!(slot instanceof HTMLElement)) return null
    return slot.matches(FOCUSABLE) ? slot : slot.querySelector<HTMLElement>(FOCUSABLE)
}

// ── Popover ──────────────────────────────────────────────────────────────────

export interface PopoverAttrs {
    children?: Children
    class?: string | undefined
    /**
     * Also opens while a mouse rests on the trigger, and closes shortly after it leaves both trigger and
     * panel: for navigation menus. Touch and keyboard still toggle it with the trigger.
     */
    hover?: boolean | undefined
    /** Names the panel for assistive technology, when nothing inside it does. */
    label?: string | undefined
    matchWidth?: boolean | undefined
    /** Open while true. A click outside, Escape and the trigger write `false`. */
    model: Model<boolean>
    offset?: number | undefined
    placement?: Placement | undefined
    role?: 'dialog' | 'menu' | 'listbox' | undefined
    /** Classes on the floating panel itself, which sits in the top layer rather than inside the root. */
    panelClass?: string | undefined
    /** Pins the panel's theme, as `data-theme` does on any element: a dark menu under a dark bar. */
    theme?: 'light' | 'dark' | undefined
    /** What opens it: usually a `Button`. It gets `aria-expanded` and `aria-controls`. */
    trigger: Children
}

/**
 * A panel that opens beside its trigger: a filter form, a colour picker, a short explanation. The
 * trigger toggles the model, and the model is the truth: write it to open the panel from anywhere.
 */
export class Popover extends MithrilComponent<PopoverAttrs> {
    private id = ''
    private floating = new Floating()
    private root: HTMLElement | null = null

    override oninit(): void {
        this.id = uid('popover')
    }

    override oncreate(vnode: Vnode<PopoverAttrs> & {dom?: Element}): void {
        this.root = (vnode.dom as HTMLElement | undefined) ?? null
        this.sync(vnode.attrs)
    }

    override onupdate(vnode: Vnode<PopoverAttrs>): void {
        this.sync(vnode.attrs)
    }

    override onremove(): void {
        clearTimeout(this.leaveTimer)
        this.floating.hide()
    }

    /** The trigger was pressed while the panel was open: light dismiss closes it, the click must not reopen it. */
    private pressedOpen = false
    private leaveTimer: ReturnType<typeof setTimeout> | undefined

    private trigger(): HTMLElement | null {
        return triggerIn(this.root)
    }

    private panel(): HTMLElement | null {
        return this.root?.querySelector<HTMLElement>(':scope > .m-popover') ?? null
    }

    private sync(attrs: PopoverAttrs): void {
        const panel = this.panel()
        const trigger = this.trigger()
        trigger?.setAttribute('aria-expanded', attrs.model.value ? 'true' : 'false')
        trigger?.setAttribute('aria-controls', this.id)
        trigger?.setAttribute('aria-haspopup', attrs.role ?? 'dialog')
        if (!panel || !this.root) return
        if (attrs.model.value && !this.floating.open) {
            this.floating.show(this.root, panel, attrs)
            const first = panel.querySelector<HTMLElement>(`[autofocus], ${FOCUSABLE}`)
            first?.focus()
        } else if (attrs.model.value) this.floating.update()
        else if (this.floating.open) this.floating.hide()
    }

    view({attrs, children}: Vnode<PopoverAttrs>): Children {
        const close = () => {
            if (attrs.model.value) attrs.model.value = false
        }
        return m(
            'span',
            {
                class: cx('m-popover-root', attrs.class),
                // Pointer events follow the DOM tree, and the panel is the root's child even in the top layer.
                onpointerenter: (event: PointerEvent & Redrawable) => {
                    clearTimeout(this.leaveTimer)
                    if (!attrs.hover || event.pointerType !== 'mouse' || attrs.model.value) {
                        event.redraw = false
                        return
                    }
                    attrs.model.value = true
                },
                onpointerleave: (event: PointerEvent & Redrawable) => {
                    event.redraw = false
                    if (!attrs.hover || event.pointerType !== 'mouse') return
                    // A grace period, so the gap between trigger and panel can be crossed.
                    this.leaveTimer = setTimeout(close, 250)
                },
                onpointerdown: (event: PointerEvent & Redrawable) => {
                    event.redraw = false
                    this.pressedOpen =
                        attrs.model.value && event.target instanceof Node && !!this.trigger()?.contains(event.target)
                },
                onclick: (event: MouseEvent) => {
                    const panel = this.panel()
                    if (panel && event.target instanceof Node && panel.contains(event.target)) return
                    const pressedOpen = this.pressedOpen
                    this.pressedOpen = false
                    if (pressedOpen && !attrs.model.value) return
                    if (event.target instanceof Node && this.trigger()?.contains(event.target)) {
                        attrs.model.value = !attrs.model.value
                    }
                },
            },
            attrs.trigger,
            m(
                'div.m-popover',
                {
                    'aria-label': attrs.label,
                    class: attrs.panelClass,
                    'data-theme': attrs.theme,
                    id: this.id,
                    popover: 'auto',
                    role: attrs.role ?? 'dialog',
                    // `beforetoggle` runs synchronously, before the click on the trigger that caused it.
                    onbeforetoggle: (event: Event) => {
                        if (!closed(event) || !attrs.model.value) return
                        // Escape from inside: back to the trigger, as a closed menu must not strand focus.
                        if (this.panel()?.contains(document.activeElement)) this.trigger()?.focus()
                        close()
                    },
                },
                attrs.model.value ? (attrs.children ?? children) : null,
            ),
        )
    }
}

// ── Tooltip ──────────────────────────────────────────────────────────────────

export interface TooltipAttrs {
    class?: string | undefined
    /**
     * What the tooltip says. Keep it to a phrase: a tooltip can't hold a link or a button. Empty
     * (`null`, `''`, `false`) means no tooltip, so a conditional one needs no second branch.
     */
    content: Children
    /** Milliseconds of hovering before it shows; focus shows it at once. */
    delay?: number | undefined
    /** Classes on the bubble, which sits in the top layer: a wider one for a longer explanation. */
    panelClass?: string | undefined
    placement?: Placement | undefined
}

function isEmpty(content: Children): boolean {
    return content == null || content === '' || content === false || (Array.isArray(content) && content.length === 0)
}

/**
 * A short description of the element it wraps, shown on hover and on keyboard focus, and linked to it
 * with `aria-describedby`. Wrap something focusable, or the keyboard never sees the tooltip.
 */
export class Tooltip extends MithrilComponent<TooltipAttrs> {
    private id = ''
    private floating = new Floating()
    private timer: ReturnType<typeof setTimeout> | undefined
    private root: HTMLElement | null = null

    override oninit(): void {
        this.id = uid('tooltip')
    }

    override oncreate(vnode: Vnode<TooltipAttrs> & {dom?: Element}): void {
        this.root = (vnode.dom as HTMLElement | undefined) ?? null
        this.describe(vnode.attrs)
    }

    override onupdate(vnode: Vnode<TooltipAttrs>): void {
        this.describe(vnode.attrs)
    }

    /** Links the trigger to the bubble while there is something to say, and unlinks it otherwise. */
    private describe(attrs: TooltipAttrs): void {
        const trigger = triggerIn(this.root)
        if (isEmpty(attrs.content)) {
            trigger?.removeAttribute('aria-describedby')
            this.hide()
        } else trigger?.setAttribute('aria-describedby', this.id)
    }

    override onremove(): void {
        clearTimeout(this.timer)
        this.floating.hide()
    }

    private show(attrs: TooltipAttrs, delay: number): void {
        clearTimeout(this.timer)
        if (isEmpty(attrs.content)) return
        this.timer = setTimeout(() => {
            const panel = this.root?.querySelector<HTMLElement>(':scope > .m-tooltip')
            if (this.root && panel) this.floating.show(this.root, panel, {placement: attrs.placement ?? 'top'})
        }, delay)
    }

    private hide(): void {
        clearTimeout(this.timer)
        this.floating.hide()
    }

    view({attrs, children}: Vnode<TooltipAttrs>): Children {
        return m(
            'span',
            {
                class: cx('m-tooltip-root', attrs.class),
                // Only the timer and the popover change in these; nothing a redraw would show.
                onpointerenter: (event: PointerEvent & Redrawable) => {
                    event.redraw = false
                    if (event.pointerType !== 'touch') this.show(attrs, attrs.delay ?? 400)
                },
                onpointerleave: (event: Redrawable) => {
                    event.redraw = false
                    this.hide()
                },
                onfocusin: (event: Redrawable) => {
                    event.redraw = false
                    this.show(attrs, 0)
                },
                onfocusout: (event: Redrawable) => {
                    event.redraw = false
                    this.hide()
                },
                onkeydown: (event: KeyboardEvent & Redrawable) => {
                    event.redraw = false
                    if (event.key === 'Escape' && this.floating.open) {
                        event.stopPropagation()
                        this.hide()
                    }
                },
            },
            children,
            isEmpty(attrs.content)
                ? null
                : m('div.m-tooltip', {class: attrs.panelClass, id: this.id, popover: 'manual', role: 'tooltip'}, attrs.content),
        )
    }
}

// ── Menu ─────────────────────────────────────────────────────────────────────

export interface MenuAction {
    /** The page the menu is on: marked `aria-current` and drawn as selected. */
    current?: boolean | undefined
    description?: Children
    disabled?: boolean | undefined
    /** Renders the item as a link: a route path routes inside the app, a URL with a scheme leaves it. */
    href?: string | undefined
    icon?: string | undefined
    label: Children
    onselect?: (() => void) | undefined
    /** `danger` for a destructive action. */
    tone?: Extract<Tone, 'danger'> | undefined
}

export type MenuItem = MenuAction | 'separator'

export interface MenuAttrs {
    class?: string | undefined
    items: readonly MenuItem[]
    label?: string | undefined
    /** Open while true; leave it out and the menu keeps its own open state. */
    model?: Model<boolean> | undefined
    placement?: Placement | undefined
    trigger: Children
}

/** The items of an open menu, moved through with the arrow keys; `close` runs after a choice and on Tab. */
function menuList(items: readonly MenuItem[], close: () => void): Children {
    const move = (event: KeyboardEvent) => {
        const list = event.currentTarget as HTMLElement
        const targets = [...list.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')]
        const at = targets.indexOf(document.activeElement as HTMLElement)
        const to =
            event.key === 'ArrowDown'
                ? targets[(at + 1) % targets.length]
                : event.key === 'ArrowUp'
                  ? targets[(at - 1 + targets.length) % targets.length]
                  : event.key === 'Home'
                    ? targets[0]
                    : event.key === 'End'
                      ? targets[targets.length - 1]
                      : undefined
        if (to) {
            event.preventDefault()
            to.focus()
        } else if (event.key === 'Tab') close()
    }
    return m(
        'div.m-menu',
        {onkeydown: move},
        items.map((item, i) => {
            if (item === 'separator') return m('div.m-menu-separator', {key: `separator-${i}`, role: 'separator'})
            const content = [
                item.icon ? m(Icon, {name: item.icon, size: 'sm'}) : null,
                m('span.m-menu-label', [
                    item.label,
                    item.description == null ? null : m('span.m-menu-description', item.description),
                ]),
            ]
            const shared = {
                'aria-current': item.current ? 'page' : undefined,
                'aria-disabled': item.disabled ? 'true' : undefined,
                class: 'm-menu-item',
                'data-tone': item.tone,
                key: i,
                role: 'menuitem',
                tabindex: -1,
                onclick: (event: MouseEvent) => {
                    if (item.disabled) {
                        event.preventDefault()
                        return
                    }
                    item.onselect?.()
                    close()
                },
            }
            if (!item.href) return m('button', {...shared, type: 'button'}, content)
            if (isExternal(item.href)) return m('a', {...shared, href: item.disabled ? undefined : item.href}, content)
            return m(m.route.Link, {...shared, disabled: item.disabled, href: item.href}, content)
        }),
    )
}

/**
 * A WAI-ARIA menu of actions under a trigger: arrow keys, Home and End move through the items, Enter
 * or a click runs one and closes the menu, Escape closes it and returns focus to the trigger.
 */
export class Menu extends MithrilComponent<MenuAttrs> {
    private fallback = signal(false)

    view({attrs}: Vnode<MenuAttrs>): Children {
        const model = attrs.model ?? this.fallback
        const close = () => {
            model.value = false
        }
        return m(Popover, {
            class: cx('m-menu-root', attrs.class),
            label: attrs.label,
            model,
            placement: attrs.placement ?? 'bottom-start',
            role: 'menu',
            trigger: m(
                'span.m-menu-trigger',
                {
                    onkeydown: (event: KeyboardEvent) => {
                        if (event.key === 'ArrowDown' && !model.value) {
                            event.preventDefault()
                            model.value = true
                        }
                    },
                },
                attrs.trigger,
            ),
            children: menuList(attrs.items, close),
        })
    }
}

export interface ContextMenuAttrs {
    class?: string | undefined
    items: readonly MenuItem[]
    label?: string | undefined
    /** Open at this point of the viewport, or closed at `null`: write a `contextmenu` event's `clientX`/`clientY`. */
    model: Model<{x: number; y: number} | null>
}

/**
 * The menu a right-click opens, at the pointer. Call `preventDefault()` on the `contextmenu` event and
 * write its point to the model; the keys, Escape and closing on a choice are `Menu`'s. Everything in it
 * must be reachable another way too: a touch screen has no right-click.
 */
export class ContextMenu extends MithrilComponent<ContextMenuAttrs> {
    private attrs!: ContextMenuAttrs
    private floating = new Floating()
    private root: HTMLElement | null = null
    /** What had focus before the menu took it, and gets it back. */
    private previous: HTMLElement | null = null
    private at: {x: number; y: number} | null = null

    private readonly close = (): void => {
        if (this.attrs.model.value == null) return
        const panel = this.panel()
        if (panel?.contains(document.activeElement)) this.previous?.focus()
        this.attrs.model.value = null
    }

    private readonly pressed = (event: Event): void => {
        if (this.attrs.model.value == null) return
        if (event.target instanceof Node && this.panel()?.contains(event.target)) return
        this.close()
        m.redraw()
    }

    private panel(): HTMLElement | null {
        return (this.root?.firstElementChild as HTMLElement | null | undefined) ?? null
    }

    override oncreate(vnode: Vnode<ContextMenuAttrs> & {dom?: Element}): void {
        this.root = (vnode.dom as HTMLElement | undefined) ?? null
        document.addEventListener('pointerdown', this.pressed, true)
        this.sync(vnode.attrs)
    }

    override onupdate(vnode: Vnode<ContextMenuAttrs>): void {
        this.sync(vnode.attrs)
    }

    override onremove(): void {
        document.removeEventListener('pointerdown', this.pressed, true)
        if (this.floating.open) this.floating.hide()
    }

    private sync(attrs: ContextMenuAttrs): void {
        const at = attrs.model.value
        const panel = this.panel()
        if (!panel || !this.root) return
        if (!at) {
            this.at = null
            if (this.floating.open) this.floating.hide()
            return
        }
        if (this.floating.open && this.at?.x === at.x && this.at.y === at.y) return
        this.at = {x: at.x, y: at.y}
        if (!panel.contains(document.activeElement)) this.previous = document.activeElement as HTMLElement | null
        this.floating.show(this.root, panel, {offset: 0, placement: 'bottom-start'})
        // The menu itself, not its first item: nothing is chosen until an arrow key or the pointer does.
        panel.focus()
    }

    view({attrs}: Vnode<ContextMenuAttrs>): Children {
        this.attrs = attrs
        const at = attrs.model.value
        return m(
            'span',
            {
                class: cx('m-context-menu', attrs.class),
                style: at ? `left: ${at.x}px; top: ${at.y}px` : undefined,
            },
            m(
                'div.m-popover',
                {
                    'aria-label': attrs.label,
                    // Not `auto`: where the menu opens on the press, the release would light-dismiss it.
                    popover: 'manual',
                    role: 'menu',
                    tabindex: -1,
                    oncontextmenu: (event: MouseEvent) => {
                        event.preventDefault()
                        event.stopPropagation()
                    },
                    onkeydown: (event: KeyboardEvent) => {
                        if (event.key === 'Escape') {
                            event.stopPropagation()
                            this.close()
                        } else if (event.target === event.currentTarget) this.enter(event)
                    },
                },
                at ? menuList(attrs.items, this.close) : null,
            ),
        )
    }

    /** The first key after opening, while the menu itself has focus rather than an item. */
    private enter(event: KeyboardEvent): void {
        if (event.key === 'Tab') return this.close()
        const targets = this.panel()?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')
        const down = event.key === 'ArrowDown' || event.key === 'Home'
        const up = event.key === 'ArrowUp' || event.key === 'End'
        if (!targets?.length || (!down && !up)) return
        event.preventDefault()
        targets[down ? 0 : targets.length - 1]!.focus()
    }
}
