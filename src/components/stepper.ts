import m, {MithrilComponent} from '../index'
import {cx} from './core'
import {Icon} from './icon'

import type {Children, ComponentVnode as Vnode} from '../render/vnode'
import type {Model} from './core'

export interface StepperStep<K extends string> {
    description?: Children
    disabled?: boolean | undefined
    /** Drawn in the marker instead of the step's number, and kept once the step is done. */
    icon?: string | undefined
    key: K
    label: Children
}

export interface StepperAttrs<K extends string> {
    class?: string | undefined
    /** Completed steps become buttons that go back to them. */
    clickable?: boolean | undefined
    /**
     * Which steps a press can go to, overriding `clickable`: for a flow whose later steps can be visited
     * before the earlier ones are done. The current and disabled steps never are.
     */
    reachable?: ((key: K, state: StepState) => boolean) | undefined
    /** Which steps are done; by default every step before the current one. */
    completed?: readonly K[] | undefined
    /** Read after a completed step's label, for those who can't see its check: "completed". */
    completedLabel?: string | undefined
    /** The current step. */
    model: Model<K>
    orientation?: 'horizontal' | 'vertical' | undefined
    steps: ReadonlyArray<StepperStep<K>>
}

export type StepState = 'complete' | 'current' | 'upcoming'

/** Each step's state: current wins over completed, so going back to a done step shows it as current. */
export function stepStates<K extends string>(steps: ReadonlyArray<{key: K}>, current: K, completed?: readonly K[]): StepState[] {
    const at = steps.findIndex((step) => step.key === current)
    return steps.map((step, i) => {
        if (step.key === current) return 'current'
        if (completed ? completed.includes(step.key) : at >= 0 && i < at) return 'complete'
        return 'upcoming'
    })
}

/** Where a person is in a flow of steps; it shows progress, and moves back through completed steps or to the reachable ones. */
export class Stepper<K extends string> extends MithrilComponent<StepperAttrs<K>> {
    view({attrs}: Vnode<StepperAttrs<K>>): Children {
        const states = stepStates(attrs.steps, attrs.model.value, attrs.completed)
        return m(
            'ol',
            {class: cx('m-stepper', attrs.class), 'data-orientation': attrs.orientation ?? 'horizontal'},
            attrs.steps.map((step, i) => {
                const state = states[i]!
                const done = state === 'complete'
                const body = [
                    m(
                        'span.m-stepper-marker',
                        {'aria-hidden': 'true'},
                        step.icon || done ? m(Icon, {name: step.icon ?? 'check'}) : String(i + 1),
                    ),
                    m('span.m-stepper-text', [
                        m('span.m-stepper-label', [
                            step.label,
                            done ? m('span.m-sr-only', `, ${attrs.completedLabel ?? 'completed'}`) : null,
                        ]),
                        step.description == null ? null : m('span.m-stepper-description', step.description),
                    ]),
                ]
                const go =
                    state !== 'current' &&
                    !step.disabled &&
                    (attrs.reachable ? attrs.reachable(step.key, state) : !!attrs.clickable && done)
                return m(
                    'li.m-stepper-step',
                    {
                        key: step.key,
                        'aria-current': state === 'current' ? 'step' : undefined,
                        'data-disabled': step.disabled ? '' : undefined,
                        'data-state': state,
                    },
                    go
                        ? m(
                              'button.m-stepper-trigger',
                              {
                                  type: 'button',
                                  onclick: () => {
                                      attrs.model.value = step.key
                                  },
                              },
                              body,
                          )
                        : m('div.m-stepper-trigger', body),
                )
            }),
        )
    }
}
