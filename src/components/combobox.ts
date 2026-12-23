import m from '../index'
import {FieldComponent} from './core'
import {Button, Spinner} from './elements'
import {Icon} from './icon'
import {Floating} from './popover'

import type {Children, ComponentVnode as Vnode, Vnode as ElementVnode} from '../render/vnode'
import type {FieldAttrs} from './core'

/*
 * Comboboxes after the WAI-ARIA "editable combobox with list autocomplete" pattern: focus stays in the
 * input, and the option under the keyboard is pointed at with `aria-activedescendant`. The list sits in
 * a manual `[popover]`: blur and our own key handling close it, so nothing has to sync a light dismiss.
 */

/** An option as `Option` has it, plus a second line under the label. */
export type ComboboxOption<T> = T | {description?: Children; disabled?: boolean | undefined; label?: Children; value: T}

export interface ComboboxSharedAttrs<T> {
    /** Milliseconds between the last keystroke and the call to `search`. */
    debounce?: number | undefined
    emptyText?: Children
    /** The label of a selected value that isn't among the current options, as with `search`. */
    labelFor?: ((value: T) => Children) | undefined
    loadingText?: string | undefined
    /** Characters to type before the list shows: 0 for `options`, 1 for `search` by default. */
    minChars?: number | undefined
    /** Filtered as you type, ignoring case and accents. */
    options?: ReadonlyArray<ComboboxOption<T>> | undefined
    placeholder?: string | undefined
    /** Shown under a list cut short at its first 100 options. */
    refineText?: Children
    /** Fetches the options for what was typed; a response to an earlier query is dropped. */
    search?: ((query: string) => Promise<ReadonlyArray<ComboboxOption<T>>>) | undefined
    /** The accessible name of the button that shows the list. */
    toggleLabel?: string | undefined
}

interface Item<T> {
    description: Children
    disabled: boolean
    /** The label's text, folded for matching. */
    key: string
    label: Children
    value: T
}

interface ListState<T> {
    /** The index of the active option, or -1. */
    active: number
    expanded: boolean
    items: Item<T>[]
    more: boolean
}

const LIMIT = 100

/** The text a label reads as: what the input shows, and what filtering matches. */
function textOf(node: Children): string {
    if (node == null || typeof node === 'boolean') return ''
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    if (Array.isArray(node)) return node.map(textOf).join('')
    return node.text != null ? String(node.text) : textOf(node.children)
}

function fold(text: string): string {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

function toItems<T>(options: ReadonlyArray<ComboboxOption<T>>): Item<T>[] {
    return options.map((option) => {
        if (option !== null && typeof option === 'object' && 'value' in option) {
            const label = option.label ?? String(option.value)
            return {
                description: option.description,
                disabled: !!option.disabled,
                key: fold(textOf(label)),
                label,
                value: option.value,
            }
        }
        const label = String(option)
        return {description: null, disabled: false, key: fold(label), label, value: option}
    })
}

/** Mithril redraws after every event handler unless the handler sets this to false. */
interface Redrawable {
    redraw?: boolean
}

abstract class ComboboxBase<T, V, A extends FieldAttrs<V> & ComboboxSharedAttrs<T>> extends FieldComponent<V, A> {
    protected query = ''
    protected open = false
    /** The active option as navigated to; -1 lets typing make the first match active. */
    protected active = -1
    protected input: HTMLInputElement | null = null
    /** Labels of options once chosen, for when they're no longer among the options. */
    private labels = new Map<T, Children>()
    private source: ReadonlyArray<ComboboxOption<T>> | undefined
    private sourceItems: Item<T>[] = []
    private results: Item<T>[] = []
    private loading = false
    /** The query the results are for, or will be once the pending search answers. */
    private searched: string | null = null
    private seq = 0
    private timer: ReturnType<typeof setTimeout> | undefined
    private floating = new Floating()
    private shown = false
    private anchor: HTMLElement | null = null
    private panel: HTMLElement | null = null
    private revealed = -1

    /** What the list is filtered by. */
    protected abstract filter(): string
    protected abstract selected(attrs: A, value: T): boolean
    /** Whether an option can't be chosen now, beyond its own `disabled`. */
    protected blocked(_attrs: A, _item: Item<T>): boolean {
        return false
    }
    protected abstract choose(attrs: A, item: Item<T>): void

    override oncreate({attrs}: Vnode<A>): void {
        this.sync(attrs)
    }

    override onupdate({attrs}: Vnode<A>): void {
        this.sync(attrs)
    }

    override onremove(): void {
        clearTimeout(this.timer)
        this.seq++
        if (this.shown) this.floating.hide()
    }

    private sync(attrs: A): void {
        const panel = this.panel
        if (!panel || !this.anchor || typeof panel.showPopover !== 'function') return
        if (this.list(attrs).expanded) {
            this.floating.show(this.anchor, panel, {matchWidth: true, placement: 'bottom-start'})
            this.shown = true
        } else if (this.shown) {
            this.floating.hide()
            this.shown = false
        }
    }

    private minChars(attrs: A): number {
        return attrs.minChars ?? (attrs.search ? 1 : 0)
    }

    private items(attrs: A): Item<T>[] {
        if (attrs.options !== this.source) {
            this.source = attrs.options
            this.sourceItems = attrs.options ? toItems(attrs.options) : []
        }
        return this.sourceItems
    }

    protected unavailable(attrs: A, item: Item<T>): boolean {
        return item.disabled || this.blocked(attrs, item)
    }

    /** Read afresh by every handler, since two keys can land before the redraw between them. */
    protected list(attrs: A): ListState<T> {
        const query = this.filter().trim()
        if (query.length < this.minChars(attrs)) return {active: -1, expanded: false, items: [], more: false}
        let all: Item<T>[]
        if (attrs.search) all = this.searched === this.filter() ? this.results : []
        else {
            const needle = fold(query)
            all = needle ? this.items(attrs).filter((item) => item.key.includes(needle)) : this.items(attrs)
        }
        const items = all.slice(0, LIMIT)
        let active = this.active < items.length ? this.active : -1
        if (active === -1 && query && !this.loading) active = items.findIndex((item) => !this.unavailable(attrs, item))
        return {active, expanded: this.open, items, more: all.length > LIMIT}
    }

    protected labelOf(attrs: A, value: T): Children {
        const known = this.items(attrs).find((item) => item.value === value) ?? this.results.find((item) => item.value === value)
        if (known) return known.label
        if (this.labels.has(value)) return this.labels.get(value)
        return attrs.labelFor ? attrs.labelFor(value) : String(value)
    }

    protected remember(item: Item<T>): void {
        this.labels.set(item.value, item.label)
    }

    protected show(attrs: A): void {
        this.open = true
        if (attrs.search && this.searched !== this.filter()) this.request(attrs, attrs.search, 0)
    }

    protected close(): void {
        this.open = false
        this.active = -1
        this.revealed = -1
    }

    /** Called with the input's new text. */
    protected typed(attrs: A): void {
        this.open = true
        this.active = -1
        if (attrs.search) this.request(attrs, attrs.search, attrs.debounce ?? 250)
    }

    private request(attrs: A, search: NonNullable<ComboboxSharedAttrs<T>['search']>, delay: number): void {
        clearTimeout(this.timer)
        const query = this.filter()
        const seq = ++this.seq
        this.searched = query
        if (query.trim().length < this.minChars(attrs)) {
            this.loading = false
            this.results = []
            return
        }
        this.loading = true
        this.timer = setTimeout(() => {
            search(query).then(
                (found) => {
                    if (seq !== this.seq) return
                    this.results = toItems(found)
                    this.loading = false
                    m.redraw()
                },
                () => {
                    if (seq !== this.seq) return
                    this.results = []
                    this.loading = false
                    m.redraw()
                },
            )
        }, delay)
    }

    /** Arrow keys, Home, End and Enter in an open list; true when the key was used. */
    protected navigate(attrs: A, event: KeyboardEvent): boolean {
        const state = this.list(attrs)
        const enabled = state.items.map((_, i) => i).filter((i) => !this.unavailable(attrs, state.items[i]!))
        const at = enabled.indexOf(state.active)
        const down = event.key === 'ArrowDown'
        if (down || event.key === 'ArrowUp') {
            event.preventDefault()
            if (!state.expanded) {
                this.show(attrs)
                if (event.altKey) return true
                const fresh = this.list(attrs)
                const chosen = fresh.items.findIndex((item) => this.selected(attrs, item.value))
                const pool = fresh.items.map((_, i) => i).filter((i) => !this.unavailable(attrs, fresh.items[i]!))
                this.active = chosen >= 0 ? chosen : ((down ? pool[0] : pool[pool.length - 1]) ?? -1)
                return true
            }
            if (!enabled.length) return true
            const next = at === -1 ? (down ? 0 : enabled.length - 1) : (at + (down ? 1 : -1) + enabled.length) % enabled.length
            this.active = enabled[next]!
            return true
        }
        if (!state.expanded) return false
        if ((event.key === 'Home' || event.key === 'End') && state.active >= 0 && enabled.length) {
            event.preventDefault()
            this.active = event.key === 'Home' ? enabled[0]! : enabled[enabled.length - 1]!
            return true
        }
        if (event.key === 'Enter' && state.active >= 0) {
            event.preventDefault()
            const item = state.items[state.active]!
            if (!this.unavailable(attrs, item)) this.choose(attrs, item)
            return true
        }
        if (event.key === 'Tab') this.close()
        return false
    }

    protected inputAttrs(attrs: A, error: string | null, state: ListState<T>): Record<string, unknown> {
        return {
            ...this.controlAttrs(attrs, error),
            oncreate: ({dom}: {dom: Element}) => {
                this.input = dom as HTMLInputElement
            },
            onremove: () => {
                this.input = null
            },
            'aria-activedescendant': state.expanded && state.active >= 0 ? `${this.id}-option-${state.active}` : undefined,
            'aria-autocomplete': 'list',
            'aria-controls': `${this.id}-list`,
            'aria-expanded': state.expanded ? 'true' : 'false',
            autocapitalize: 'off',
            autocomplete: 'off',
            role: 'combobox',
            spellcheck: false,
        }
    }

    protected toggle(attrs: A, state: ListState<T>): ElementVnode | null {
        if (attrs.search && this.minChars(attrs) > 0) return null
        return m(
            'button.m-combobox-toggle',
            {
                'aria-controls': `${this.id}-list`,
                'aria-expanded': state.expanded ? 'true' : 'false',
                'aria-label': attrs.toggleLabel ?? 'Show options',
                disabled: attrs.disabled,
                tabindex: -1,
                type: 'button',
                // Keeps focus in the input, which the list belongs to.
                onmousedown: (event: MouseEvent) => event.preventDefault(),
                onclick: () => {
                    if (state.expanded) this.close()
                    else this.show(attrs)
                    this.input?.focus()
                },
            },
            m(Icon, {name: 'chevron-down', size: 'sm'}),
        )
    }

    /** The input box and the list it controls. */
    protected frame(attrs: A, error: string | null, state: ListState<T>, box: Children, multiple = false): Children {
        const anchor = {
            oncreate: ({dom}: {dom: Element}) => {
                this.anchor = dom as HTMLElement
            },
        }
        const option = (item: Item<T>, i: number) => {
            const active = i === state.active
            const unavailable = this.unavailable(attrs, item)
            const chosen = this.selected(attrs, item.value)
            const reveal = ({dom}: {dom: Element}) => {
                if (this.revealed === i) return
                this.revealed = i
                if (typeof dom.scrollIntoView === 'function') dom.scrollIntoView({block: 'nearest'})
            }
            return m(
                'div.m-combobox-option',
                {
                    'aria-disabled': unavailable ? 'true' : undefined,
                    // A single-select listbox marks the option Enter would pick; a multi-select one the chosen.
                    'aria-selected': multiple ? (chosen ? 'true' : 'false') : active ? 'true' : 'false',
                    'data-active': active ? '' : undefined,
                    'data-selected': chosen ? '' : undefined,
                    id: `${this.id}-option-${i}`,
                    oncreate: active ? reveal : undefined,
                    onupdate: active ? reveal : undefined,
                    role: 'option',
                    onclick: () => {
                        if (!unavailable) this.choose(attrs, item)
                    },
                    onpointermove: (event: PointerEvent & Redrawable) => {
                        if (this.active === i) event.redraw = false
                        else {
                            this.active = i
                            this.revealed = i
                        }
                    },
                },
                m('span.m-combobox-check', chosen ? m(Icon, {name: 'check', size: 'sm'}) : null),
                m('span.m-combobox-label', [
                    item.label,
                    item.description == null ? null : m('span.m-combobox-description', item.description),
                ]),
            )
        }
        const loadingText = attrs.loadingText ?? 'Loading…'
        const status = !state.expanded
            ? null
            : this.loading
              ? m('div.m-combobox-status', [
                    m(Spinner, {label: loadingText, size: 'sm'}),
                    m('span', {'aria-hidden': 'true'}, loadingText),
                ])
              : !state.items.length
                ? m('div.m-combobox-status', {role: 'status'}, attrs.emptyText ?? 'No results')
                : state.more
                  ? m('div.m-combobox-status', attrs.refineText ?? 'Refine your search to see more')
                  : null
        const label = textOf(attrs.label)
        return m('div.m-combobox', {'data-multiple': multiple ? '' : undefined}, [
            m(
                'div.m-input',
                {
                    ...anchor,
                    'data-tags': multiple ? '' : undefined,
                    // The gaps between the chips belong to the input too.
                    onclick: (event: MouseEvent) => {
                        if (event.target !== event.currentTarget || attrs.disabled) return
                        this.input?.focus()
                        if (!this.open) this.show(attrs)
                    },
                },
                box,
            ),
            m(
                'div.m-combobox-panel',
                {
                    oncreate: ({dom}: {dom: Element}) => {
                        this.panel = dom as HTMLElement
                    },
                    popover: 'manual',
                    // A click in the list must not blur the input, which would close it first.
                    onmousedown: (event: MouseEvent) => event.preventDefault(),
                },
                m(
                    'div.m-combobox-list',
                    {
                        'aria-label': label || undefined,
                        'aria-multiselectable': multiple ? 'true' : undefined,
                        id: `${this.id}-list`,
                        role: 'listbox',
                    },
                    state.expanded ? state.items.map(option) : null,
                ),
                status,
            ),
        ])
    }
}

// ── Single ───────────────────────────────────────────────────────────────────

export interface FieldComboboxAttrs<T> extends FieldAttrs<T | null>, ComboboxSharedAttrs<T> {
    clearLabel?: string | undefined
    /** A button that writes `null`; blurring an emptied input does the same. */
    clearable?: boolean | undefined
}

/**
 * One value picked from a list filtered by typing. The input shows the chosen option's label except
 * while typing, and leaving it with text that wasn't chosen puts the label back.
 */
export class FieldCombobox<T> extends ComboboxBase<T, T | null, FieldComboboxAttrs<T>> {
    /** Whether the input shows what was typed rather than the chosen label. */
    private typing = false

    protected filter(): string {
        return this.typing ? this.query : ''
    }

    protected selected(attrs: FieldComboboxAttrs<T>, value: T): boolean {
        return attrs.model.value === value
    }

    protected choose(attrs: FieldComboboxAttrs<T>, item: Item<T>): void {
        this.remember(item)
        this.typing = false
        this.query = ''
        this.close()
        this.commit(attrs, item.value)
    }

    private restore(): void {
        this.typing = false
        this.query = ''
    }

    view({attrs}: Vnode<FieldComboboxAttrs<T>>): Children {
        const error = this.error(attrs)
        const value = attrs.model.value
        const state = this.list(attrs)
        const shown = this.typing ? this.query : value == null ? '' : textOf(this.labelOf(attrs, value))
        const input = m('input.m-input-native', {
            ...this.inputAttrs(attrs, error, state),
            placeholder: attrs.placeholder,
            type: 'text',
            value: shown,
            oninput: (event: Event) => {
                this.query = (event.currentTarget as HTMLInputElement).value
                this.typing = true
                this.typed(attrs)
            },
            onclick: () => {
                if (!this.open) this.show(attrs)
            },
            onkeydown: (event: KeyboardEvent) => {
                if (this.navigate(attrs, event) || event.key !== 'Escape') return
                if (this.list(attrs).expanded) this.close()
                else if (this.typing) this.restore()
                else return
                // Consumed here: a dialog around the field must not close as well.
                event.preventDefault()
                event.stopPropagation()
            },
            onblur: () => {
                this.close()
                if (this.typing && attrs.clearable && !this.query.trim() && value != null) this.commit(attrs, null)
                else attrs.validation?.touch()
                this.restore()
            },
        })
        const clear =
            attrs.clearable && value != null && !attrs.disabled
                ? m(Button, {
                      'aria-label': attrs.clearLabel ?? 'Clear',
                      class: 'm-combobox-clear',
                      icon: 'close',
                      iconOnly: true,
                      size: 'sm',
                      variant: 'ghost',
                      onclick: () => {
                          this.restore()
                          this.commit(attrs, null)
                          this.input?.focus()
                      },
                  })
                : null
        return this.field(attrs, error, this.frame(attrs, error, state, [input, clear, this.toggle(attrs, state)]))
    }
}

// ── Multiple ─────────────────────────────────────────────────────────────────

export interface FieldMultiSelectAttrs<T> extends FieldAttrs<T[]>, ComboboxSharedAttrs<T> {
    /** The most values that can be chosen; the other options are disabled once reached. */
    max?: number | undefined
    /** The accessible name of a chip's remove button. */
    removeLabel?: ((label: string) => string) | undefined
    /** What the closed field reads instead of chips, e.g. `3 selected`; keeps it one line high in a table. */
    summary?: ((values: readonly T[]) => string) | undefined
}

/**
 * Several values picked from a list filtered by typing, shown as chips before the input. The list
 * stays open while choosing; Enter or a click toggles an option, Backspace in an empty input drops
 * the last chip.
 */
export class FieldMultiSelect<T> extends ComboboxBase<T, T[], FieldMultiSelectAttrs<T>> {
    /** A form filled from a server can hold null for a list that was never set. */
    private values(attrs: FieldMultiSelectAttrs<T>): T[] {
        return (attrs.model.value as T[] | null | undefined) ?? []
    }

    protected filter(): string {
        return this.query
    }

    protected selected(attrs: FieldMultiSelectAttrs<T>, value: T): boolean {
        return this.values(attrs).includes(value)
    }

    protected override blocked(attrs: FieldMultiSelectAttrs<T>, item: Item<T>): boolean {
        return attrs.max != null && this.values(attrs).length >= attrs.max && !this.selected(attrs, item.value)
    }

    protected choose(attrs: FieldMultiSelectAttrs<T>, item: Item<T>): void {
        const values = this.values(attrs)
        if (values.includes(item.value)) {
            this.commit(
                attrs,
                values.filter((v) => v !== item.value),
            )
        } else if (!this.blocked(attrs, item)) {
            this.remember(item)
            this.commit(attrs, [...values, item.value])
        }
    }

    view({attrs}: Vnode<FieldMultiSelectAttrs<T>>): Children {
        const error = this.error(attrs)
        const values = this.values(attrs)
        const state = this.list(attrs)
        const removeLabel = attrs.removeLabel ?? ((label: string) => `Remove ${label}`)
        const chips = (attrs.summary ? [] : values).map((value, i) => {
            const label = this.labelOf(attrs, value)
            return m('span.m-tag', [
                label,
                m(
                    'button.m-tag-remove',
                    {
                        'aria-label': removeLabel(textOf(label)),
                        disabled: attrs.disabled,
                        type: 'button',
                        onclick: () => {
                            this.commit(
                                attrs,
                                values.filter((_, j) => j !== i),
                            )
                            this.input?.focus()
                        },
                    },
                    m(Icon, {name: 'close', size: 'sm'}),
                ),
            ])
        })
        const input = m('input.m-input-native', {
            ...this.inputAttrs(attrs, error, state),
            'data-summary': attrs.summary && values.length ? '' : undefined,
            placeholder: values.length ? attrs.summary?.(values) : attrs.placeholder,
            type: 'text',
            value: this.query,
            oninput: (event: Event) => {
                this.query = (event.currentTarget as HTMLInputElement).value
                this.typed(attrs)
            },
            onclick: () => {
                if (!this.open) this.show(attrs)
            },
            onkeydown: (event: KeyboardEvent) => {
                if (this.navigate(attrs, event)) return
                if (event.key === 'Backspace' && this.query === '' && chips.length) {
                    this.commit(attrs, values.slice(0, -1))
                } else if (event.key === 'Escape' && (this.list(attrs).expanded || this.query)) {
                    if (this.list(attrs).expanded) this.close()
                    else this.query = ''
                    event.preventDefault()
                    event.stopPropagation()
                }
            },
            onblur: () => {
                this.close()
                this.query = ''
                attrs.validation?.touch()
            },
        })
        return this.field(attrs, error, this.frame(attrs, error, state, [...chips, input, this.toggle(attrs, state)], true))
    }
}
