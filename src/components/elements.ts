import m, {MithrilComponent} from '../index'
import {cx, uid} from './core'
import {Icon} from './icon'
import {isExternal} from './link'

import type {Children, ComponentVnode as Vnode} from '../render/vnode'
import type {BaseAttrs, Model} from './core'

/*
 * Everything that isn't a form field. The ones holding state the app cares about — which tab, whether
 * the dialog is open — take it as `model`, exactly as a field does, so an app can open a dialog or
 * switch a tab by writing a signal. The rest are presentational and take no model.
 */

export type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info'
export type Size = 'sm' | 'md' | 'lg'

// ── Button ───────────────────────────────────────────────────────────────────

export interface ButtonAttrs extends BaseAttrs {
    'aria-label'?: string | undefined
    /** Focused when a `Dialog` around it opens. */
    autofocus?: boolean | undefined
    /** A count or a dot over the icon of an `iconOnly` button: items in a cart, active filters. */
    badge?: Children
    /** With an `href`: the page it leads to is showing, as in a row of tab-like links. */
    current?: boolean | undefined
    /** For a button that shows and hides something: `aria-expanded`. */
    expanded?: boolean | undefined
    /** Renders an `<a>` instead. */
    href?: string | undefined
    /** An icon name from the registry, or any content, before the label. */
    icon?: Children
    /** Square, for a button that is only an icon; give it a `title` or `aria-label`. */
    iconOnly?: boolean | undefined
    /** Shows a spinner and blocks clicks, keeping the button's width. */
    loading?: boolean | undefined
    onclick?: ((event: MouseEvent) => unknown) | undefined
    /** Makes it a toggle button: `aria-pressed`, drawn as selected while true. */
    pressed?: boolean | undefined
    size?: Size | undefined
    /** `-1` takes it out of the tab order, for a control the keyboard reaches another way. */
    tabindex?: number | undefined
    target?: string | undefined
    title?: string | undefined
    /** The colour; `neutral` by default. */
    tone?: Tone | undefined
    type?: 'button' | 'submit' | 'reset' | undefined
    /**
     * The emphasis, from most to least: `solid` for the one main action in a view, `soft` and
     * `outline` (the default) for the rest, `ghost` for toolbars and dense rows, `link` inside text.
     */
    variant?: 'solid' | 'soft' | 'outline' | 'ghost' | 'link' | undefined
}

export class Button extends MithrilComponent<ButtonAttrs> {
    view({attrs, children}: Vnode<ButtonAttrs>): Children {
        const busy = !!attrs.loading
        const icon = typeof attrs.icon === 'string' ? m(Icon, {name: attrs.icon}) : attrs.icon
        const props = {
            'aria-busy': busy ? 'true' : undefined,
            'aria-current': attrs.href && attrs.current ? 'page' : undefined,
            'aria-disabled': attrs.href && attrs.disabled ? 'true' : undefined,
            'aria-expanded': attrs.expanded == null ? undefined : attrs.expanded ? 'true' : 'false',
            'aria-label': attrs['aria-label'],
            'aria-pressed': attrs.pressed == null ? undefined : attrs.pressed ? 'true' : 'false',
            autofocus: attrs.autofocus,
            class: cx('m-button', attrs.class),
            'data-icon-only': attrs.iconOnly ? '' : undefined,
            'data-size': attrs.size ?? 'md',
            'data-tone': attrs.tone ?? 'neutral',
            'data-variant': attrs.variant ?? 'outline',
            disabled: attrs.href ? undefined : attrs.disabled || busy,
            href: attrs.href && !attrs.disabled ? attrs.href : undefined,
            id: attrs.id,
            onclick: attrs.onclick,
            rel: attrs.target === '_blank' ? 'noopener noreferrer' : undefined,
            tabindex: attrs.tabindex,
            target: attrs.target,
            title: attrs.title,
            type: attrs.href ? undefined : (attrs.type ?? 'button'),
        }
        const lead = busy ? m('span.m-spinner', {'aria-hidden': 'true', 'data-size': 'sm'}) : icon
        const badge = attrs.badge == null ? null : m('span.m-button-badge', attrs.badge)
        const label = attrs.iconOnly ? null : children
        if (!attrs.href) return m('button', props, lead, badge, label)
        // A route path routes inside the app, as a `Link` does; a URL with a scheme is a plain anchor.
        if (isExternal(attrs.href)) return m('a', props, lead, badge, label)
        return m(m.route.Link, {...props, disabled: attrs.disabled, href: attrs.href}, lead, badge, label)
    }
}

export interface ButtonGroupAttrs {
    attached?: boolean | undefined
    class?: string | undefined
}

/** Buttons side by side; `attached` joins them into one bar. */
export class ButtonGroup extends MithrilComponent<ButtonGroupAttrs> {
    view({attrs, children}: Vnode<ButtonGroupAttrs>): Children {
        return m(
            'div',
            {class: cx('m-button-group', attrs.class), role: 'group', 'data-attached': attrs.attached ? '' : undefined},
            children,
        )
    }
}

// ── Badge, spinner, progress ─────────────────────────────────────────────────

export interface BadgeAttrs {
    class?: string | undefined
    /** A dot before the text, for a status. */
    dot?: boolean | undefined
    tone?: Tone | undefined
    /** `soft` (the default) for most, `solid` to stand out, `outline` for the quietest. */
    variant?: 'soft' | 'solid' | 'outline' | undefined
}

export class Badge extends MithrilComponent<BadgeAttrs> {
    view({attrs, children}: Vnode<BadgeAttrs>): Children {
        return m(
            'span',
            {class: cx('m-badge', attrs.class), 'data-tone': attrs.tone ?? 'neutral', 'data-variant': attrs.variant},
            attrs.dot ? m('span.m-badge-dot', {'aria-hidden': 'true'}) : null,
            children,
        )
    }
}

export interface SpinnerAttrs {
    class?: string | undefined
    /** The accessible name; `Loading` by default. */
    label?: string | undefined
    size?: Size | undefined
}

export class Spinner extends MithrilComponent<SpinnerAttrs> {
    view({attrs}: Vnode<SpinnerAttrs>): Children {
        return m('span', {
            'aria-label': attrs.label ?? 'Loading',
            class: cx('m-spinner', attrs.class),
            'data-size': attrs.size ?? 'md',
            role: 'status',
        })
    }
}

export interface ProgressAttrs {
    label?: Children
    max?: number | undefined
    /** Show the percentage beside the label. */
    showValue?: boolean | undefined
    tone?: Tone | undefined
    /** 0…max; leave it out for an indeterminate bar. A model is read the same as a plain number. */
    value?: number | Model<number> | null | undefined
}

export class Progress extends MithrilComponent<ProgressAttrs> {
    view({attrs}: Vnode<ProgressAttrs>): Children {
        const raw = attrs.value
        const value = raw != null && typeof raw === 'object' ? raw.value : raw
        const max = attrs.max ?? 100
        const percent = value == null ? null : Math.round((Math.min(max, Math.max(0, value)) / max) * 100)
        return m('div.m-progress', {'data-tone': attrs.tone ?? 'brand'}, [
            attrs.label != null || attrs.showValue
                ? m('div.m-progress-head', [
                      m('span', attrs.label),
                      attrs.showValue && percent != null ? m('span.m-progress-value', `${percent}%`) : null,
                  ])
                : null,
            m(
                'div.m-progress-track',
                {
                    role: 'progressbar',
                    'aria-valuemin': 0,
                    'aria-valuemax': max,
                    'aria-valuenow': value ?? undefined,
                    'data-indeterminate': percent == null ? '' : undefined,
                },
                m('div.m-progress-bar', {style: percent == null ? undefined : `width: ${percent}%`}),
            ),
        ])
    }
}

// ── Alert ────────────────────────────────────────────────────────────────────

export interface AlertAttrs {
    class?: string | undefined
    /** Shows a close button; the alert is the app's to remove. */
    ondismiss?: (() => void) | undefined
    title?: Children
    tone?: Exclude<Tone, 'neutral' | 'brand'> | undefined
}

const TONE_GLYPH = {info: 'i', success: '✓', warning: '!', danger: '!'} as const

export class Alert extends MithrilComponent<AlertAttrs> {
    view({attrs, children}: Vnode<AlertAttrs>): Children {
        const tone = attrs.tone ?? 'info'
        return m('div', {class: cx('m-alert', attrs.class), role: tone === 'danger' ? 'alert' : 'status', 'data-tone': tone}, [
            m('span.m-alert-icon', {'aria-hidden': 'true'}, TONE_GLYPH[tone]),
            m('div.m-alert-body', [attrs.title == null ? null : m('div.m-alert-title', attrs.title), children]),
            attrs.ondismiss ? m(CloseButton, {onclick: attrs.ondismiss}) : null,
        ])
    }
}

/** The ✕ every dismissable thing uses: drawn in CSS, so it never depends on a font having the glyph. */
export interface CloseButtonAttrs {
    /** The accessible name; `Close` by default. */
    label?: string | undefined
    onclick: () => void
}

export class CloseButton extends MithrilComponent<CloseButtonAttrs> {
    view({attrs}: Vnode<CloseButtonAttrs>): Children {
        return m('button.m-close', {type: 'button', 'aria-label': attrs.label ?? 'Close', onclick: attrs.onclick})
    }
}

// ── Card ─────────────────────────────────────────────────────────────────────

export interface CardAttrs {
    /** Right of the title: a button, a badge. */
    actions?: Children
    class?: string | undefined
    /** Drop the body padding, for a table or a list that runs edge to edge. */
    flush?: boolean | undefined
    footer?: Children
    subtitle?: Children
    title?: Children
}

export class Card extends MithrilComponent<CardAttrs> {
    view({attrs, children}: Vnode<CardAttrs>): Children {
        const head =
            attrs.title != null || attrs.actions != null
                ? m('header.m-card-head', [
                      m('div', [
                          attrs.title == null ? null : m('h3.m-card-title', attrs.title),
                          attrs.subtitle == null ? null : m('p.m-card-subtitle', attrs.subtitle),
                      ]),
                      attrs.actions == null ? null : m('div.m-card-actions', attrs.actions),
                  ])
                : null
        return m('section', {class: cx('m-card', attrs.class)}, [
            head,
            m('div.m-card-body', {'data-flush': attrs.flush ? '' : undefined}, children),
            attrs.footer == null ? null : m('footer.m-card-foot', attrs.footer),
        ])
    }
}

// ── Table ────────────────────────────────────────────────────────────────────

export interface Column<R> {
    align?: 'start' | 'end' | 'center' | undefined
    /** The cell; defaults to `row[key]`. */
    cell?: ((row: R) => Children) | undefined
    key: string
    label: Children
    /** Sort by this column when its header is pressed; needs `sort` on the table. */
    sortable?: boolean | undefined
}

export interface TableSort {
    dir: 'asc' | 'desc'
    key: string
}

export interface TableAttrs<R> {
    class?: string | undefined
    columns: ReadonlyArray<Column<R>>
    empty?: Children
    onrowclick?: ((row: R) => void) | undefined
    /** A stable key per row. */
    rowKey: (row: R) => string | number
    rows: readonly R[]
    /** Which column the rows are sorted by. The table only draws it: sorting `rows` is the app's. */
    sort?: Model<TableSort | null> | undefined
}

export class Table<R> extends MithrilComponent<TableAttrs<R>> {
    view({attrs}: Vnode<TableAttrs<R>>): Children {
        const sort = attrs.sort?.value ?? null
        const header = (column: Column<R>) => {
            if (!column.sortable || !attrs.sort) return column.label
            const active = sort?.key === column.key
            return m(
                'button.m-table-sort',
                {
                    type: 'button',
                    'data-dir': active ? sort.dir : undefined,
                    onclick: () => {
                        attrs.sort!.value = {key: column.key, dir: active && sort.dir === 'asc' ? 'desc' : 'asc'}
                    },
                },
                column.label,
            )
        }
        return m('div', {class: cx('m-table-wrap', attrs.class)}, [
            m('table.m-table', {'data-clickable': attrs.onrowclick ? '' : undefined}, [
                m(
                    'thead',
                    m(
                        'tr',
                        attrs.columns.map((column) =>
                            m(
                                'th',
                                {
                                    key: column.key,
                                    'data-align': column.align,
                                    'aria-sort':
                                        sort?.key === column.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined,
                                },
                                header(column),
                            ),
                        ),
                    ),
                ),
                m(
                    'tbody',
                    attrs.rows.length === 0
                        ? m('tr', m('td.m-table-empty', {colspan: attrs.columns.length}, attrs.empty ?? 'Nothing here yet'))
                        : attrs.rows.map((row) =>
                              m(
                                  'tr',
                                  {
                                      key: attrs.rowKey(row),
                                      onclick: attrs.onrowclick ? () => attrs.onrowclick!(row) : undefined,
                                  },
                                  attrs.columns.map((column) =>
                                      m(
                                          'td',
                                          {key: column.key, 'data-align': column.align},
                                          column.cell
                                              ? column.cell(row)
                                              : String((row as Record<string, unknown>)[column.key] ?? ''),
                                      ),
                                  ),
                              ),
                          ),
                ),
            ]),
        ])
    }
}

// ── Tabs ─────────────────────────────────────────────────────────────────────

export interface TabItem<K extends string> {
    /** A count or a dot after the label. */
    badge?: Children
    class?: string | undefined
    /** The panel; leave every `content` out to render only the tab bar and draw the panel yourself. */
    content?: (() => Children) | undefined
    disabled?: boolean | undefined
    /** A label ahead of this tab, for the group of tabs it starts; it can't be selected. */
    heading?: Children
    key: K
    label: Children
}

export interface TabsAttrs<K extends string> {
    class?: string | undefined
    model: Model<K>
    tabs: ReadonlyArray<TabItem<K>>
    variant?: 'line' | 'pill' | undefined
}

/** A WAI-ARIA tab list: arrow keys, Home and End move between the tabs and select as they go. */
export class Tabs<K extends string> extends MithrilComponent<TabsAttrs<K>> {
    private id = ''

    override oninit(): void {
        this.id = uid('tabs')
    }

    view({attrs}: Vnode<TabsAttrs<K>>): Children {
        const active = attrs.model.value
        const enabled = attrs.tabs.filter((tab) => !tab.disabled)
        const current = attrs.tabs.find((tab) => tab.key === active)
        const select = (key: K, focus: Element | null) => {
            attrs.model.value = key
            const button = focus?.parentElement?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)
            button?.focus()
        }
        return m('div', {class: cx('m-tabs', attrs.class), 'data-variant': attrs.variant ?? 'line'}, [
            m(
                'div.m-tabs-list',
                {role: 'tablist'},
                attrs.tabs.flatMap((tab) => [
                    // Presentational: a tablist holds only tabs, so a reader hears the group from the tab's own name.
                    ...(tab.heading == null
                        ? []
                        : [m('span.m-tabs-heading', {key: `heading-${tab.key}`, role: 'presentation'}, tab.heading)]),
                    m(
                        'button.m-tabs-tab',
                        {
                            class: tab.class,
                            key: tab.key,
                            type: 'button',
                            role: 'tab',
                            id: `${this.id}-${tab.key}`,
                            'data-key': tab.key,
                            'aria-selected': tab.key === active ? 'true' : 'false',
                            'aria-controls': `${this.id}-panel`,
                            tabindex: tab.key === active ? 0 : -1,
                            disabled: tab.disabled,
                            onclick: () => {
                                attrs.model.value = tab.key
                            },
                            onkeydown: (event: KeyboardEvent) => {
                                const i = enabled.findIndex((t) => t.key === tab.key)
                                const to =
                                    event.key === 'ArrowRight'
                                        ? enabled[(i + 1) % enabled.length]
                                        : event.key === 'ArrowLeft'
                                          ? enabled[(i - 1 + enabled.length) % enabled.length]
                                          : event.key === 'Home'
                                            ? enabled[0]
                                            : event.key === 'End'
                                              ? enabled[enabled.length - 1]
                                              : undefined
                                if (!to) return
                                event.preventDefault()
                                select(to.key, event.currentTarget as Element)
                            },
                        },
                        tab.label,
                        tab.badge == null ? null : m('span.m-tabs-badge', tab.badge),
                    ),
                ]),
            ),
            current?.content
                ? m(
                      'div.m-tabs-panel',
                      {role: 'tabpanel', id: `${this.id}-panel`, 'aria-labelledby': `${this.id}-${current.key}`, tabindex: 0},
                      current.content(),
                  )
                : null,
        ])
    }
}

// ── Collapse ─────────────────────────────────────────────────────────────────

export interface CollapseAttrs {
    /** Right of the title, outside the toggle. */
    actions?: Children
    class?: string | undefined
    model: Model<boolean>
    title: Children
}

/**
 * A section that opens and closes. `<details>` would do it without script, but its open state lives
 * in the DOM; this keeps it in the model, so the app can open one from anywhere.
 */
export class Collapse extends MithrilComponent<CollapseAttrs> {
    view({attrs, children}: Vnode<CollapseAttrs>): Children {
        const open = attrs.model.value
        return m('div', {class: cx('m-collapse', attrs.class), 'data-open': open ? '' : undefined}, [
            m('div.m-collapse-head', [
                m(
                    'button.m-collapse-toggle',
                    {
                        type: 'button',
                        'aria-expanded': open ? 'true' : 'false',
                        onclick: () => {
                            attrs.model.value = !open
                        },
                    },
                    m('span.m-collapse-chevron', {'aria-hidden': 'true'}),
                    attrs.title,
                ),
                attrs.actions == null ? null : m('div.m-collapse-actions', attrs.actions),
            ]),
            open ? m('div.m-collapse-body', children) : null,
        ])
    }
}

// ── Dialog ───────────────────────────────────────────────────────────────────

export interface DialogAttrs {
    class?: string | undefined
    footer?: Children
    /** Keeps the title for assistive technology only, for a dialog whose content already says what it is. */
    hideTitle?: boolean | undefined
    labels?: {close?: string | undefined} | undefined
    /** Keep it open on Escape and backdrop clicks: for a form with unsaved input. */
    modal?: boolean | undefined
    /** Open while true. Escape, the backdrop and the close button write `false`. */
    model: Model<boolean>
    size?: Size | undefined
    /** Pins the dialog's theme, as `data-theme` does on any element. */
    theme?: 'light' | 'dark' | undefined
    title: Children
}

/**
 * A native `<dialog>` shown with `showModal()`, so focus trapping, the top layer and Escape are the
 * browser's. The model is the source of truth: the element follows it on every redraw, and closing
 * it by any route writes the model back.
 */
export class Dialog extends MithrilComponent<DialogAttrs> {
    private id = uid('dialog')

    override oncreate(vnode: Vnode<DialogAttrs> & {dom?: Element}): void {
        this.sync(vnode)
    }

    override onupdate(vnode: Vnode<DialogAttrs> & {dom?: Element}): void {
        this.sync(vnode)
    }

    private sync({attrs, dom}: Vnode<DialogAttrs> & {dom?: Element}): void {
        const dialog = dom as HTMLDialogElement | undefined
        if (!dialog || typeof dialog.showModal !== 'function') return
        const open = attrs.model.value
        if (open && !dialog.open) {
            dialog.showModal()
            // The browser focuses the first focusable element, which is the close button; a field is what
            // the person came for. `autofocus` on any element inside wins over both.
            dialog.querySelector<HTMLElement>('[autofocus], .m-dialog-body :is(input, textarea, select)')?.focus()
        } else if (!open && dialog.open) dialog.close()
    }

    view({attrs, children}: Vnode<DialogAttrs>): Children {
        const close = () => {
            attrs.model.value = false
        }
        return m(
            'dialog',
            {
                class: cx('m-dialog', attrs.class),
                'aria-labelledby': `${this.id}-title`,
                'data-size': attrs.size ?? 'md',
                'data-theme': attrs.theme,
                // Escape: cancel → close; keep the model in step either way.
                oncancel: (event: Event) => {
                    if (attrs.modal) event.preventDefault()
                    else close()
                },
                onclose: () => {
                    if (attrs.model.value) close()
                },
                onclick: (event: MouseEvent) => {
                    // A click on the dialog element itself, not its contents, is the backdrop.
                    if (event.target === event.currentTarget && !attrs.modal) close()
                },
            },
            attrs.model.value
                ? m('div.m-dialog-frame', [
                      m('header.m-dialog-head', [
                          m(
                              'h2.m-dialog-title',
                              {class: attrs.hideTitle ? 'm-sr-only' : undefined, id: `${this.id}-title`},
                              attrs.title,
                          ),
                          m(CloseButton, {label: attrs.labels?.close, onclick: close}),
                      ]),
                      m('div.m-dialog-body', children),
                      attrs.footer == null ? null : m('footer.m-dialog-foot', attrs.footer),
                  ])
                : null,
        )
    }
}

// ── Toasts ───────────────────────────────────────────────────────────────────

export interface Toast {
    id: number
    message: Children
    /** Milliseconds before it goes by itself; 0 keeps it until dismissed. */
    timeout?: number | undefined
    title?: Children
    tone?: Exclude<Tone, 'neutral' | 'brand'> | undefined
}

let nextToast = 0

/**
 * Adds a toast to a toaster's model and removes it after its timeout. Writes a new array each time,
 * so the model notifies whether it is a `signal` or a `state()` array.
 */
export function toast(model: Model<Toast[]>, toast: Omit<Toast, 'id'>): number {
    const id = ++nextToast
    model.value = [...model.value, {timeout: 5000, ...toast, id}]
    const timeout = toast.timeout ?? 5000
    if (timeout > 0) setTimeout(() => dismissToast(model, id), timeout)
    return id
}

export function dismissToast(model: Model<Toast[]>, id: number): void {
    if (model.value.some((t) => t.id === id)) model.value = model.value.filter((t) => t.id !== id)
}

/** Where the toasts in `model` are drawn: mount one per app, anywhere; it positions itself. */
export interface ToasterAttrs {
    model: Model<Toast[]>
}

/**
 * The toasts, as a manual `[popover]` so they sit in the top layer: anything else would put them
 * behind an open `Dialog`, which is exactly when a result needs showing. The top layer stacks in the
 * order elements entered it, so a new toast re-enters it to come out above a dialog opened since.
 */
export class Toaster extends MithrilComponent<ToasterAttrs> {
    private shown = 0

    override oncreate(vnode: Vnode<ToasterAttrs> & {dom?: Element}): void {
        this.raise(vnode)
    }

    override onupdate(vnode: Vnode<ToasterAttrs> & {dom?: Element}): void {
        this.raise(vnode)
    }

    private raise({attrs, dom}: Vnode<ToasterAttrs> & {dom?: Element}): void {
        const el = dom as HTMLElement | undefined
        const count = attrs.model.value.length
        const before = this.shown
        this.shown = count
        if (!el || typeof el.showPopover !== 'function') return
        const open = el.matches(':popover-open')
        if (count === 0) {
            if (open) el.hidePopover()
        } else if (!open) el.showPopover()
        else if (count > before) {
            el.hidePopover()
            el.showPopover()
        }
    }

    view({attrs}: Vnode<ToasterAttrs>): Children {
        return m(
            'div.m-toaster',
            {'aria-live': 'polite', popover: 'manual'},
            attrs.model.value.map((t) =>
                m(
                    'div.m-toast',
                    {key: t.id},
                    m(
                        Alert,
                        {tone: t.tone ?? 'info', title: t.title, ondismiss: () => dismissToast(attrs.model, t.id)},
                        t.message,
                    ),
                ),
            ),
        )
    }
}

// ── Theme ────────────────────────────────────────────────────────────────────

export type Theme = 'light' | 'dark' | 'system'

/**
 * Applies a theme to the document. `system` follows the OS; the other two pin it. The stylesheet does
 * the rest: every colour token is a `light-dark()` pair, and this only sets which half is used.
 */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
    if (theme === 'system') delete root.dataset.theme
    else root.dataset.theme = theme
}

export interface ThemeSwitchAttrs {
    class?: string | undefined
    /** Overrides the three options' names, which are also their tooltips. */
    labels?: Partial<Record<Theme, string>> | undefined
    model: Model<Theme>
    /**
     * Remembers the choice; by default in localStorage under `storageKey`. A server-rendered app passes
     * one that writes a cookie, so the server can render the chosen theme without a flash.
     */
    persist?: ((theme: Theme) => void) | undefined
    storageKey?: string | undefined
}

const THEME_ICON = {light: 'sun', system: 'monitor', dark: 'moon'} as const
const THEME_LABEL = {light: 'Light', system: 'System', dark: 'Dark'} as const

/** A segmented control over the three themes that applies the choice and remembers it. */
export class ThemeSwitch extends MithrilComponent<ThemeSwitchAttrs> {
    override oncreate({attrs}: Vnode<ThemeSwitchAttrs>): void {
        applyTheme(attrs.model.value)
    }

    override onupdate({attrs}: Vnode<ThemeSwitchAttrs>): void {
        applyTheme(attrs.model.value)
        if (attrs.persist) {
            attrs.persist(attrs.model.value)
            return
        }
        try {
            localStorage.setItem(attrs.storageKey ?? 'm-theme', attrs.model.value)
        } catch {
            // Private mode or no storage: the choice lasts the session.
        }
    }

    view({attrs}: Vnode<ThemeSwitchAttrs>): Children {
        return m(
            'div.m-theme-switch',
            {'aria-label': 'Theme', class: attrs.class, role: 'radiogroup'},
            (['light', 'system', 'dark'] as const).map((theme) => {
                const label = attrs.labels?.[theme] ?? THEME_LABEL[theme]
                return m(
                    'button.m-theme-switch-option',
                    {
                        'aria-checked': attrs.model.value === theme ? 'true' : 'false',
                        'aria-label': label,
                        role: 'radio',
                        title: label,
                        type: 'button',
                        onclick: () => {
                            attrs.model.value = theme
                        },
                    },
                    m(Icon, {name: THEME_ICON[theme], size: 'sm'}),
                )
            }),
        )
    }
}

export function storedTheme(storageKey = 'm-theme'): Theme {
    try {
        const stored = localStorage.getItem(storageKey)
        if (stored === 'light' || stored === 'dark' || stored === 'system') return stored
    } catch {
        // No storage.
    }
    return 'system'
}
