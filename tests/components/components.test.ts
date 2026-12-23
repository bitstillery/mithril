import {describe, test, expect, beforeEach} from 'bun:test'

import m, {signal, state} from '../../src/index'
import {
    Badge,
    Button,
    Collapse,
    ContextMenu,
    FieldCheckbox,
    FieldMultiSelect,
    FieldNumber,
    FieldRadio,
    FieldSegmented,
    FieldSelect,
    FieldTags,
    FieldText,
    FieldTextarea,
    Form,
    FormSection,
    Tabs,
    NavGroup,
    NavItem,
    Shell,
    ShellMenuButton,
    SidePanel,
    dismissToast,
    normalizeOptions,
    toast,
} from '../../src/components'
import {minLength, required, validation, validations} from '../../src/validation'
import domMock from '../helpers/dom_mock'

import type {Toast} from '../../src/components'

let $window: any
let root: any

beforeEach(() => {
    $window = domMock()
    root = $window.document.createElement('div')
    ;(globalThis as any).window = $window
})

/** Depth-first search for the first element matching a predicate. */
function find(node: any, match: (el: any) => boolean): any {
    if (node.nodeType === 1 && match(node)) return node
    for (const child of node.childNodes ?? []) {
        const hit = find(child, match)
        if (hit) return hit
    }
    return null
}

function findAll(node: any, match: (el: any) => boolean, out: any[] = []): any[] {
    if (node.nodeType === 1 && match(node)) out.push(node)
    for (const child of node.childNodes ?? []) findAll(child, match, out)
    return out
}

const byClass = (name: string) => (el: any) => (el.className ?? '').split(' ').includes(name)
const byTag = (tag: string) => (el: any) => el.nodeName === tag.toUpperCase()
/** Notes with something to say; a field that can show an error keeps an empty one for the space. */
const saying = (el: any) => byClass('m-field-note')(el) && el.getAttribute('aria-hidden') !== 'true'

function fire(el: any, type: string): void {
    const event = $window.document.createEvent('HTMLEvents')
    event.initEvent(type, true, true)
    el.dispatchEvent(event)
}

/** A redraw outside a connected document falls back to a full one, which runs on the scheduler. */
async function settle(): Promise<void> {
    await m.nextTick()
    await new Promise((resolve) => setTimeout(resolve, 40))
}

function text(node: any): string {
    if (node.nodeType === 3) return node.nodeValue
    return (node.childNodes ?? []).map(text).join('')
}

describe('Button state', () => {
    test('current marks a link to the page showing, expanded a trigger whose panel is open', () => {
        m.render(root, [
            m(Button, {href: '/here', current: true}, 'Here'),
            m(Button, {href: '/there', current: false}, 'There'),
            m(Button, {expanded: false}, 'More'),
        ])

        const [here, there] = findAll(root, byTag('a'))
        expect(here.getAttribute('aria-current')).toBe('page')
        expect(there.getAttribute('aria-current')).toBeFalsy()
        expect(find(root, byTag('button')).getAttribute('aria-expanded')).toBe('false')
    })
})

describe('field model binding', () => {
    test('FieldText shows the model and writes input back to it', async () => {
        const $s = state({name: 'Ada'})
        m.mount(root, {view: () => m(FieldText, {model: $s.$name, label: 'Name'})})
        const input = find(root, byTag('input'))
        expect(input.value).toBe('Ada')

        input.value = 'Grace'
        fire(input, 'input')
        expect($s.name).toBe('Grace')

        $s.name = 'Alan'
        await settle()
        expect(find(root, byTag('input')).value).toBe('Alan')
    })

    test('a password field shows and hides what was typed', async () => {
        const reveal = {hide: 'Hide password', show: 'Show password'}
        m.mount(root, {view: () => m(FieldText, {model: signal('secret'), reveal, type: 'password'})})
        expect(find(root, byTag('input')).getAttribute('type')).toBe('password')
        expect(find(root, byTag('button')).getAttribute('aria-label')).toBe('Show password')

        fire(find(root, byTag('button')), 'click')
        await settle()
        expect(find(root, byTag('input')).getAttribute('type')).toBe('text')
        expect(find(root, byTag('button')).getAttribute('aria-label')).toBe('Hide password')
    })

    test('a write through one field redraws another bound to the same signal', async () => {
        const name = signal('Ada')
        m.mount(root, {view: () => m('div', m(FieldText, {model: name}), m(Badge, name.value))})
        const input = find(root, byTag('input'))
        input.value = 'Grace'
        fire(input, 'input')
        await settle()
        expect(text(find(root, byClass('m-badge')))).toBe('Grace')
    })

    test('the label points at the control, and onchange sees the new value', () => {
        const seen: string[] = []
        const model = signal('')
        m.mount(root, {view: () => m(FieldText, {model, label: 'Email', onchange: (v: string) => seen.push(v)})})
        const label = find(root, byTag('label'))
        const input = find(root, byTag('input'))
        expect(label.getAttribute('for')).toBe(input.getAttribute('id'))
        input.value = 'a@b.c'
        fire(input, 'input')
        expect(seen).toEqual(['a@b.c'])
    })

    test('a validation shows its error once the field was left, not while typing', async () => {
        const model = signal('')
        const v = validation(model).required('Required').email()
        m.mount(root, {view: () => m(FieldText, {model, validation: v, label: 'Email'})})
        expect(find(root, saying)).toBe(null)
        // Required among the rules marks the field required.
        expect(find(root, byClass('m-field-required'))).not.toBe(null)

        const input = find(root, byTag('input'))
        input.value = 'ada'
        fire(input, 'input')
        await settle()
        expect(find(root, saying)).toBe(null)

        fire(input, 'blur')
        await settle()
        expect(text(find(root, saying))).toBe('Enter a valid email address')
        expect(find(root, byTag('input')).getAttribute('aria-invalid')).toBe('true')
    })

    test('validating the group shows every field error, and valid follows the models', async () => {
        const $s = state({name: '', terms: false})
        const $v = validations({
            name: validation($s.$name, [required, minLength(2)]),
            terms: validation($s.$terms, [required]),
        })
        m.mount(root, {
            view: () =>
                m('div', [
                    m(FieldText, {model: $s.$name, validation: $v.fields.name}),
                    m(FieldCheckbox, {model: $s.$terms, validation: $v.fields.terms}),
                    m('button', {disabled: !$v.valid}, 'Save'),
                ]),
        })
        expect(findAll(root, saying)).toEqual([])
        expect(find(root, byTag('button')).getAttribute('disabled')).not.toBe(null)

        expect($v.validate()).toBe(false)
        await settle()
        expect(findAll(root, saying).map(text)).toEqual(['This field is required', 'This field is required'])

        $s.name = 'Ada'
        $s.terms = true
        await settle()
        expect(findAll(root, saying)).toEqual([])
        expect(find(root, byTag('button')).getAttribute('disabled')).toBe(null)
    })

    test('an explicit error is shown at once and overrides the help', () => {
        m.mount(root, {view: () => m(FieldText, {model: signal(''), help: 'Help', error: 'Taken'})})
        expect(text(find(root, saying))).toBe('Taken')
    })

    test('FieldCheckbox writes checked', () => {
        const model = signal(false)
        m.mount(root, {view: () => m(FieldCheckbox, {model, label: 'Terms'})})
        const box = find(root, byTag('input'))
        box.checked = true
        fire(box, 'change')
        expect(model.value).toBe(true)
    })

    test('FieldNumber writes a number, null for an empty box, and clamps its steppers', () => {
        const model = signal<number | null>(9)
        m.mount(root, {view: () => m(FieldNumber, {model, min: 0, max: 10})})
        const input = find(root, byTag('input'))
        input.value = ''
        fire(input, 'input')
        expect(model.value).toBe(null)

        model.value = 9
        m.redraw.sync()
        const [, increase] = findAll(root, byClass('m-input-step'))
        fire(increase, 'click')
        fire(increase, 'click')
        expect(model.value).toBe(10)
    })

    test('FieldSelect writes the option value, of any type', () => {
        const model = signal<number | null>(null)
        m.mount(root, {
            view: () =>
                m(FieldSelect<number>, {
                    model,
                    placeholder: 'Pick',
                    options: [
                        {value: 10, label: 'Ten'},
                        {value: 20, label: 'Twenty'},
                    ],
                }),
        })
        const select = find(root, byTag('select'))
        select.selectedIndex = 2
        fire(select, 'change')
        expect(model.value).toBe(20)
        select.selectedIndex = 0
        fire(select, 'change')
        expect(model.value).toBe(null)
    })

    test('FieldRadio checks the radio matching the model and writes the one changed', () => {
        const model = signal('b')
        m.mount(root, {view: () => m(FieldRadio<string>, {model, options: ['a', 'b', 'c']})})
        const radios = findAll(root, byTag('input'))
        expect(radios.map((r: any) => r.checked)).toEqual([false, true, false])
        fire(radios[2], 'change')
        expect(model.value).toBe('c')
    })

    test('FieldTags writes a new array, so the model notifies', () => {
        const model = signal(['a'])
        const before = model.value
        m.mount(root, {view: () => m(FieldTags, {model})})
        fire(find(root, byClass('m-tag-remove')), 'click')
        expect(model.value).toEqual([])
        expect(model.value).not.toBe(before)
    })
})

describe('element models', () => {
    test('Tabs selects by writing the model and renders only the active panel', async () => {
        const model = signal<'a' | 'b'>('a')
        m.mount(root, {
            view: () =>
                m(Tabs<'a' | 'b'>, {
                    model,
                    tabs: [
                        {key: 'a', label: 'A', content: () => 'panel a'},
                        {key: 'b', label: 'B', content: () => 'panel b'},
                    ],
                }),
        })
        expect(text(find(root, byClass('m-tabs-panel')))).toBe('panel a')
        const [, b] = findAll(root, byClass('m-tabs-tab'))
        fire(b, 'click')
        expect(model.value).toBe('b')
        await settle()
        expect(text(find(root, byClass('m-tabs-panel')))).toBe('panel b')
    })

    test('Collapse renders its body only while the model is true', async () => {
        const model = signal(false)
        m.mount(root, {view: () => m(Collapse, {model, title: 'More'}, 'body')})
        expect(find(root, byClass('m-collapse-body'))).toBe(null)
        fire(find(root, byClass('m-collapse-toggle')), 'click')
        expect(model.value).toBe(true)
        await settle()
        expect(text(find(root, byClass('m-collapse-body')))).toBe('body')
    })

    test('toast adds to the model and dismissToast removes it', () => {
        const model = signal<Toast[]>([])
        const id = toast(model, {message: 'Saved', timeout: 0})
        expect(model.value.map((t) => t.id)).toEqual([id])
        dismissToast(model, id)
        expect(model.value).toEqual([])
    })
})

describe('normalizeOptions', () => {
    test('takes plain values and {value, label} pairs', () => {
        expect(normalizeOptions([1, {value: 2, label: 'Two', disabled: true}])).toEqual([
            {value: 1, label: '1', disabled: false},
            {value: 2, label: 'Two', disabled: true},
        ])
    })
})

describe('Shell', () => {
    const mount = (navOpen = signal(false), contextOpen = signal(true)) => {
        m.mount(root, {
            view: () =>
                m(
                    Shell,
                    {
                        nav: m(NavItem, {href: '#a'}, 'A'),
                        header: m(ShellMenuButton, {model: navOpen}),
                        context: 'details',
                        contextTitle: 'Title',
                        navOpen,
                        contextOpen,
                    },
                    'main',
                ),
        })
        return {navOpen, contextOpen}
    }

    test('reflects which panels are open as attributes the stylesheet lays out by', async () => {
        const {navOpen, contextOpen} = mount()
        const shell = find(root, byClass('m-shell'))
        expect(shell.getAttribute('data-context-open')).toBe('')
        expect(shell.getAttribute('data-nav-open')).toBe(null)

        fire(find(root, byClass('m-shell-menu')), 'click')
        expect(navOpen.value).toBe(true)
        contextOpen.value = false
        await settle()
        expect(find(root, byClass('m-shell')).getAttribute('data-nav-open')).toBe('')
        expect(find(root, byClass('m-shell')).getAttribute('data-context-open')).toBe(null)
    })

    test('the context close button and Escape write false to the model', async () => {
        const {contextOpen} = mount()
        fire(find(root, byClass('m-close')), 'click')
        expect(contextOpen.value).toBe(false)

        contextOpen.value = true
        await settle()
        const escape = $window.document.createEvent('KeyboardEvent')
        escape.initEvent('keydown', true, true)
        escape.key = 'Escape'
        find(root, byClass('m-shell')).dispatchEvent(escape)
        expect(contextOpen.value).toBe(false)
    })

    test('a side panel on its own closes through its host and is inert while closed', async () => {
        const open = signal(true)
        m.mount(root, {
            view: () => m(SidePanel, {onclose: () => (open.value = false), open: open.value, title: 'Title'}, 'details'),
        })
        fire(find(root, byClass('m-close')), 'click')
        await settle()
        expect(open.value).toBe(false)
        expect(find(root, byClass('m-side-panel')).getAttribute('inert')).toBe('')
    })

    test('the scrim closes the drawers', () => {
        const {navOpen} = mount(signal(true), signal(false))
        fire(find(root, byClass('m-shell-scrim')), 'click')
        expect(navOpen.value).toBe(false)
    })

    test('NavGroup toggles its items through its model', async () => {
        const open = signal(true)
        m.mount(root, {view: () => m(NavGroup, {title: 'Channels', model: open}, m(NavItem, {badge: 3}, 'general'))})
        expect(find(root, byClass('m-nav-item')).getAttribute('data-unread')).toBe('')
        fire(find(root, byClass('m-nav-group-title')), 'click')
        expect(open.value).toBe(false)
        await settle()
        expect(find(root, byClass('m-nav-item'))).toBe(null)
    })
})

describe('a field whose model holds null', () => {
    const holding = () => signal<any>(null)
    const fields: Array<[string, () => any]> = [
        ['FieldText', () => m(FieldText, {model: holding()})],
        ['FieldTextarea', () => m(FieldTextarea, {model: holding()})],
        ['FieldTextarea with a count', () => m(FieldTextarea, {maxlength: 10, model: holding()})],
        ['FieldNumber', () => m(FieldNumber, {model: holding()})],
        ['FieldCheckbox', () => m(FieldCheckbox, {model: holding()})],
        ['FieldSelect', () => m(FieldSelect<string>, {model: holding(), options: ['a']})],
        ['FieldRadio', () => m(FieldRadio<string>, {model: holding(), options: ['a']})],
        ['FieldMultiSelect', () => m(FieldMultiSelect<string>, {model: holding(), options: ['a']})],
        ['FieldTags', () => m(FieldTags, {model: holding()})],
    ]
    for (const [name, view] of fields) {
        test(`${name} draws empty`, () => {
            m.render(root, view())
            expect(find(root, byClass('m-field'))).not.toBeNull()
        })
    }
})

describe('ContextMenu', () => {
    test('shows its items while the model holds a point, and a choice empties it', () => {
        const point = signal<{x: number; y: number} | null>(null)
        let chosen = 0
        ;(globalThis as any).document = $window.document
        $window.document.addEventListener ??= () => {}
        $window.document.removeEventListener ??= () => {}
        m.mount(root, {
            view: () => m(ContextMenu, {items: [{label: 'Rename', onselect: () => chosen++}], model: point}),
        })
        expect(find(root, byClass('m-menu-item'))).toBe(null)
        point.value = {x: 10, y: 20}
        m.redraw.sync()
        fire(find(root, byClass('m-menu-item')), 'click')
        m.redraw.sync()
        expect(chosen).toBe(1)
        expect(point.value as unknown).toBe(null)
        expect(find(root, byClass('m-menu-item'))).toBe(null)
        m.mount(root, null)
    })
})

describe('FieldSegmented', () => {
    test('fills the width on request, and is described by its help', () => {
        const model = signal('a')
        m.mount(root, {
            view: () => m(FieldSegmented<string>, {block: true, help: 'Pick one', label: 'Size', model, options: ['a', 'b']}),
        })
        const group = find(root, byClass('m-segmented'))
        expect(group.getAttribute('data-block')).toBe('')
        const note = find(root, saying)
        expect(group.getAttribute('aria-describedby')).toBe(note.getAttribute('id'))
    })
})

describe('Form', () => {
    test('submitting runs onsubmit and never the browser, and a section names its fields', () => {
        let submitted = 0
        m.render(
            root,
            m(
                Form,
                {onsubmit: () => submitted++},
                m(FormSection, {title: 'Address'}, m(FieldText, {label: 'Street', model: signal('')})),
            ),
        )

        const form = find(root, byTag('form'))
        const event = $window.document.createEvent('HTMLEvents')
        event.initEvent('submit', true, true)
        form.dispatchEvent(event)

        expect(submitted).toBe(1)
        expect(event.defaultPrevented).toBe(true)
        expect(text(find(root, byClass('m-card-title')))).toBe('Address')
        expect(find(root, byClass('m-form-fields')).childNodes.length).toBe(1)
    })
})
