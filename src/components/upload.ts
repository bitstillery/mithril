import m from '../index'
import {Button} from './elements'
import {FieldComponent} from './core'
import {Icon} from './icon'

import type {Children, ComponentVnode as Vnode, Vnode as ElementVnode} from '../render/vnode'
import type {FieldAttrs} from './core'

export interface FieldUploadLabels {
    /** The visible control that opens the file picker. */
    browse?: string | undefined
    /** Before the browse control, inside the drop zone. */
    drop?: string | undefined
    /** The accessible name of the list of chosen files. */
    list?: string | undefined
    remove?: ((name: string) => string) | undefined
    tooLarge?: ((name: string, max: string) => string) | undefined
    tooMany?: ((max: number) => string) | undefined
    wrongType?: ((name: string) => string) | undefined
}

export interface FieldUploadAttrs extends FieldAttrs<File[]> {
    /** As the native `accept`: MIME types, wildcards such as `image/*`, and extensions such as `.pdf`. */
    accept?: string | undefined
    labels?: FieldUploadLabels | undefined
    /** For the file sizes; the browser's by default. */
    locale?: string | undefined
    maxFiles?: number | undefined
    /** In bytes. */
    maxSize?: number | undefined
    multiple?: boolean | undefined
}

/** The labels with the English defaults filled in. */
function resolveLabels(labels: FieldUploadLabels = {}, multiple = false) {
    return {
        browse: labels.browse ?? 'browse',
        drop: labels.drop ?? (multiple ? 'Drop files here or' : 'Drop a file here or'),
        list: labels.list ?? 'Chosen files',
        remove: labels.remove ?? ((name: string) => `Remove ${name}`),
        tooLarge: labels.tooLarge ?? ((name: string, max: string) => `${name} is larger than ${max}.`),
        tooMany:
            labels.tooMany ??
            ((max: number) => (max === 1 ? 'Only one file can be added.' : `At most ${max} files can be added.`)),
        wrongType: labels.wrongType ?? ((name: string) => `${name} is not a file type that can be added.`),
    }
}

/** Whether a file passes an `accept` list, matched as the browser's picker matches it. */
export function acceptsFile(file: {name: string; type: string}, accept: string | undefined): boolean {
    const tokens = (accept ?? '')
        .split(',')
        .map((token) => token.trim().toLowerCase())
        .filter(Boolean)
    if (!tokens.length) return true
    const name = file.name.toLowerCase()
    const type = file.type.toLowerCase()
    return tokens.some((token) => {
        if (token.startsWith('.')) return name.endsWith(token)
        if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1))
        return type === token
    })
}

const BYTE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'] as const

/** A byte count in the largest unit under 1000 of it, as `Intl` names the units: decimal, not binary. */
export function formatBytes(bytes: number, locale?: string): string {
    let unit = 0
    let value = bytes
    while (value >= 1000 && unit < BYTE_UNITS.length - 1) {
        value /= 1000
        unit++
    }
    return new Intl.NumberFormat(locale, {
        style: 'unit',
        unit: BYTE_UNITS[unit],
        unitDisplay: 'short',
        maximumFractionDigits: unit === 0 ? 0 : 1,
    }).format(value)
}

export interface UploadLimits {
    accept?: string | undefined
    locale?: string | undefined
    maxFiles?: number | undefined
    maxSize?: number | undefined
    multiple?: boolean | undefined
}

/**
 * The files after adding `incoming` to `current`, and why any were turned away. Without `multiple` a
 * new file replaces the one there; a file already in the list is skipped without complaint.
 */
export function addFiles(
    current: readonly File[],
    incoming: readonly File[],
    limits: UploadLimits,
    labels: FieldUploadLabels = {},
): {files: File[]; rejected: string[]} {
    const text = resolveLabels(labels, limits.multiple)
    const max = limits.multiple ? (limits.maxFiles ?? Infinity) : 1
    const files = limits.multiple ? [...current] : []
    const rejected: string[] = []
    let overflow = false
    for (const file of incoming) {
        if (!acceptsFile(file, limits.accept)) rejected.push(text.wrongType(file.name))
        else if (limits.maxSize != null && file.size > limits.maxSize)
            rejected.push(text.tooLarge(file.name, formatBytes(limits.maxSize, limits.locale)))
        else if (files.some((f) => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified)) continue
        else if (files.length >= max) overflow = true
        else files.push(file)
    }
    if (overflow) rejected.push(text.tooMany(max))
    return {files, rejected}
}

interface Redrawable {
    redraw?: boolean
}

/**
 * A drop zone and a file list. The native file input stays in the tab order, visually hidden behind
 * its "browse" label, so the keyboard and the platform picker work as they do for any file input.
 * Uploading is the app's: the model is the chosen `File`s.
 */
export class FieldUpload extends FieldComponent<File[], FieldUploadAttrs> {
    protected override reserveNote = true
    private rejection: string | null = null
    /** Drag events fire on every child crossed, so entering is counted rather than flagged. */
    private depth = 0
    /** Which remove button takes focus after a removal: the one that took the removed one's place. */
    private focusAfterRemove: number | null = null
    private count = 0

    protected override error(attrs: FieldUploadAttrs): string | null {
        return super.error(attrs) ?? this.rejection
    }

    private add(attrs: FieldUploadAttrs, incoming: readonly File[]): void {
        const {files, rejected} = addFiles(attrs.model.value, incoming, attrs, attrs.labels)
        this.rejection = rejected.length ? rejected.join(' ') : null
        const current = attrs.model.value
        if (files.length !== current.length || files.some((file, i) => file !== current[i])) this.commit(attrs, files)
    }

    private remove(attrs: FieldUploadAttrs, index: number): void {
        this.rejection = null
        this.focusAfterRemove = index
        this.commit(
            attrs,
            attrs.model.value.filter((_, i) => i !== index),
        )
    }

    /** Focuses a remove button, or the input once the list is empty, after a removal redrew it. */
    private refocus(index: number | 'input') {
        return (vnode: ElementVnode) => {
            const at = this.focusAfterRemove
            if (at == null) return
            const count = this.count
            const target = count === 0 ? 'input' : Math.min(at, count - 1)
            if (target !== index) return
            this.focusAfterRemove = null
            const el = (index === 'input' ? vnode.dom : vnode.dom?.firstChild) as HTMLElement | null | undefined
            el?.focus()
        }
    }

    view({attrs}: Vnode<FieldUploadAttrs>): Children {
        const error = this.error(attrs)
        const text = resolveLabels(attrs.labels, attrs.multiple)
        const files = attrs.model.value
        this.count = files.length
        const disabled = !!attrs.disabled
        const dragging = this.depth > 0
        const leave = () => {
            this.depth = 0
        }
        const zone = m(
            'div.m-upload-zone',
            {
                'data-dragging': dragging && !disabled ? '' : undefined,
                ondragenter: (event: DragEvent) => {
                    event.preventDefault()
                    this.depth++
                },
                ondragover: (event: DragEvent & Redrawable) => {
                    // Without this the browser opens the dropped file instead; it fires many times a second.
                    event.preventDefault()
                    event.redraw = false
                    if (event.dataTransfer) event.dataTransfer.dropEffect = disabled ? 'none' : 'copy'
                },
                ondragleave: () => {
                    this.depth = Math.max(0, this.depth - 1)
                },
                ondrop: (event: DragEvent) => {
                    event.preventDefault()
                    leave()
                    if (disabled) return
                    this.add(attrs, Array.from(event.dataTransfer?.files ?? []))
                },
            },
            [
                m(Icon, {class: 'm-upload-icon', name: 'upload', size: 'lg'}),
                m('span.m-upload-hint', [
                    text.drop,
                    ' ',
                    m('input.m-upload-native', {
                        ...this.controlAttrs(attrs, error),
                        accept: attrs.accept,
                        multiple: !!attrs.multiple,
                        type: 'file',
                        onchange: (event: Event) => {
                            const input = event.currentTarget as HTMLInputElement
                            this.add(attrs, Array.from(input.files ?? []))
                            // Choosing the same file again after removing it must fire `change` again.
                            input.value = ''
                        },
                        onupdate: this.refocus('input'),
                    }),
                    m('label.m-upload-browse', {for: this.id}, text.browse),
                ]),
            ],
        )
        const list = files.length
            ? m(
                  'ul.m-upload-list',
                  {'aria-label': text.list},
                  files.map((file, i) =>
                      m('li.m-upload-item', [
                          m(Icon, {class: 'm-upload-item-icon', name: 'file'}),
                          m('span.m-upload-name', {title: file.name}, file.name),
                          m('span.m-upload-size', formatBytes(file.size, attrs.locale)),
                          m(
                              'span.m-upload-remove',
                              {oncreate: this.refocus(i), onupdate: this.refocus(i)},
                              m(Button, {
                                  'aria-label': text.remove(file.name),
                                  disabled,
                                  icon: 'close',
                                  iconOnly: true,
                                  onclick: () => this.remove(attrs, i),
                                  size: 'sm',
                                  variant: 'ghost',
                              }),
                          ),
                      ]),
                  ),
              )
            : null
        return this.field(attrs, error, m('div.m-upload', {'data-disabled': disabled ? '' : undefined}, [zone, list]))
    }
}
