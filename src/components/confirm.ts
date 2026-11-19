import m from '../index'
import {Button, Dialog} from './elements'

import type {Children} from '../render/vnode'
import type {Tone} from './elements'

export interface ConfirmOptions {
    /** Leave it out for a message that only needs acknowledging: one button, which resolves `true`. */
    cancel?: boolean | undefined
    cancelLabel?: string | undefined
    confirmLabel?: string | undefined
    message: Children
    title: Children
    /** The confirm button's colour: `danger` for something that can't be undone. */
    tone?: Tone | undefined
}

/**
 * Asks a question in a dialog and resolves with the answer: `true` for confirm, `false` for cancel,
 * Escape or the backdrop. It renders into an element of its own, so no app needs a mount point for it,
 * and returns focus to where it was. On the server it resolves `false` without asking.
 */
export function confirm(options: ConfirmOptions): Promise<boolean> {
    if (typeof document === 'undefined') return Promise.resolve(false)
    const host = document.createElement('div')
    document.body.appendChild(host)
    const returnTo = document.activeElement as HTMLElement | null
    const showCancel = options.cancel ?? true
    // A destructive action starts on Cancel, so a reflexive Enter doesn't do it.
    const safeFirst = options.tone === 'danger' && showCancel

    return new Promise((resolve) => {
        let open = true
        const finish = (answer: boolean) => {
            if (!open) return
            open = false
            m.render(host, null)
            host.parentNode?.removeChild(host)
            returnTo?.focus?.()
            resolve(answer)
        }
        const model = {
            get value() {
                return open
            },
            set value(next: boolean) {
                if (!next) finish(false)
            },
        }
        m.render(
            host,
            m(
                Dialog,
                {
                    footer: [
                        showCancel
                            ? m(Button, {autofocus: safeFirst, onclick: () => finish(false)}, options.cancelLabel ?? 'Cancel')
                            : null,
                        m(
                            Button,
                            {
                                autofocus: !safeFirst,
                                onclick: () => finish(true),
                                tone: options.tone ?? 'brand',
                                variant: 'solid',
                            },
                            options.confirmLabel ?? 'OK',
                        ),
                    ],
                    model,
                    size: 'sm',
                    title: options.title,
                },
                options.message,
            ),
        )
    })
}
