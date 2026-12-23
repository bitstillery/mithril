import m, {MithrilComponent} from '../index'
import {cx} from './core'
import {Card} from './elements'

import type {Children, ComponentVnode as Vnode} from '../render/vnode'

/*
 * A form is one column of sections, each a card with its fields in two aligned columns, and a bar with its
 * actions. In a dialog or a side panel, which are surfaces themselves, the sections and the bar lie flat.
 */

export interface FormAttrs {
    class?: string | undefined
    /** Runs on submit, by a `type='submit'` button or Enter; the browser's own submit never happens. */
    onsubmit?: ((event: SubmitEvent) => void) | undefined
}

export class Form extends MithrilComponent<FormAttrs> {
    view({attrs, children}: Vnode<FormAttrs>): Children {
        return m(
            'form',
            {
                class: cx('m-form', attrs.class),
                onsubmit: (event: SubmitEvent) => {
                    event.preventDefault()
                    attrs.onsubmit?.(event)
                },
            },
            children,
        )
    }
}

export interface FormSectionAttrs {
    /** Right of the title: a button, a badge. */
    actions?: Children
    class?: string | undefined
    subtitle?: Children
    title?: Children
}

/** Fields take one of two columns; anything else, and a multi-line field, takes the whole width. */
export class FormSection extends MithrilComponent<FormSectionAttrs> {
    view({attrs, children}: Vnode<FormSectionAttrs>): Children {
        return m(
            Card,
            {
                actions: attrs.actions,
                class: cx('m-form-section', attrs.class),
                subtitle: attrs.subtitle,
                title: attrs.title,
            },
            m('div.m-form-fields', children),
        )
    }
}

export interface FormRowAttrs {
    class?: string | undefined
}

/** Fields that belong side by side, on a row of their own in equal columns. */
export class FormRow extends MithrilComponent<FormRowAttrs> {
    view({attrs, children}: Vnode<FormRowAttrs>): Children {
        return m('div', {class: cx('m-form-row', attrs.class)}, children)
    }
}

export interface FormActionsAttrs {
    class?: string | undefined
}

/** The buttons that finish the form, in a bar that stays in view while the form scrolls. */
export class FormActions extends MithrilComponent<FormActionsAttrs> {
    view({attrs, children}: Vnode<FormActionsAttrs>): Children {
        return m('div', {class: cx('m-form-actions', attrs.class)}, children)
    }
}
