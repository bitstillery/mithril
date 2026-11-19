import {describe, test, expect, beforeEach} from 'bun:test'

import m, {signal} from '../../src/index'
import {FieldUpload, acceptsFile, addFiles, formatBytes} from '../../src/components/upload'
import domMock from '../helpers/dom_mock'

let $window: any
let root: any

beforeEach(() => {
    $window = domMock()
    root = $window.document.createElement('div')
    ;(globalThis as any).window = $window
})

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

function fire(el: any, type: string, props: Record<string, unknown> = {}): void {
    const event = $window.document.createEvent('HTMLEvents')
    event.initEvent(type, true, true)
    Object.assign(event, props)
    el.dispatchEvent(event)
}

function text(node: any): string {
    if (node.nodeType === 3) return node.nodeValue
    return (node.childNodes ?? []).map(text).join('')
}

const file = (name: string, type: string, size = 10) => new File(['x'.repeat(size)], name, {type, lastModified: 1})

describe('acceptsFile', () => {
    test('matches MIME types, wildcards and extensions, case-insensitively', () => {
        const png = {name: 'Photo.PNG', type: 'image/png'}
        const pdf = {name: 'report.pdf', type: 'application/pdf'}
        expect(acceptsFile(png, 'image/*')).toBe(true)
        expect(acceptsFile(pdf, 'image/*')).toBe(false)
        expect(acceptsFile(png, '.png')).toBe(true)
        expect(acceptsFile(pdf, 'image/*, .pdf')).toBe(true)
        expect(acceptsFile(pdf, 'application/pdf')).toBe(true)
        expect(acceptsFile({name: 'notes.txt', type: 'text/plain'}, 'image/*,.pdf')).toBe(false)
    })

    test('accepts anything without an accept list', () => {
        expect(acceptsFile({name: 'a', type: ''}, undefined)).toBe(true)
        expect(acceptsFile({name: 'a', type: ''}, ' ')).toBe(true)
    })

    test('a wildcard does not match a type that only shares a prefix', () => {
        expect(acceptsFile({name: 'x', type: 'imagery/png'}, 'image/*')).toBe(false)
    })
})

describe('addFiles', () => {
    test('rejects files that are too large or of the wrong type, with a message each', () => {
        const big = file('big.png', 'image/png', 2000)
        const doc = file('doc.txt', 'text/plain')
        const ok = file('ok.png', 'image/png')
        const {files, rejected} = addFiles([], [big, doc, ok], {accept: 'image/*', maxSize: 1000, multiple: true, locale: 'en'})
        expect(files).toEqual([ok])
        expect(rejected).toEqual(['big.png is larger than 1 kB.', 'doc.txt is not a file type that can be added.'])
    })

    test('stops at maxFiles and says so once', () => {
        const current = [file('a', '')]
        const {files, rejected} = addFiles(current, [file('b', ''), file('c', ''), file('d', '')], {maxFiles: 2, multiple: true})
        expect(files.map((f) => f.name)).toEqual(['a', 'b'])
        expect(rejected).toEqual(['At most 2 files can be added.'])
    })

    test('without multiple, a new file replaces the one there and extras are turned away', () => {
        expect(addFiles([file('a', '')], [file('b', '')], {}).files.map((f) => f.name)).toEqual(['b'])
        const {files, rejected} = addFiles([], [file('b', ''), file('c', '')], {})
        expect(files.map((f) => f.name)).toEqual(['b'])
        expect(rejected).toEqual(['Only one file can be added.'])
    })

    test('skips a file already in the list and takes overridden messages', () => {
        const a = file('a', '')
        expect(addFiles([a], [file('a', '')], {multiple: true}).files).toEqual([a])
        const {rejected} = addFiles([], [file('a.exe', '')], {accept: '.pdf'}, {wrongType: (name) => `Nee: ${name}`})
        expect(rejected).toEqual(['Nee: a.exe'])
    })
})

describe('formatBytes', () => {
    test('picks the unit and formats it for the locale', () => {
        expect(formatBytes(512, 'en')).toBe('512 byte')
        expect(formatBytes(1500, 'en')).toBe('1.5 kB')
        expect(formatBytes(2_500_000, 'nl-NL')).toBe('2,5 MB')
    })
})

describe('FieldUpload', () => {
    test('choosing files writes a new array, and remove takes one out', async () => {
        const model = signal<File[]>([])
        m.mount(root, {view: () => m(FieldUpload, {model, multiple: true, label: 'Files'})})
        const input = find(root, byClass('m-upload-native'))
        expect(input.getAttribute('type')).toBe('file')
        expect(find(root, byClass('m-upload-browse')).getAttribute('for')).toBe(input.getAttribute('id'))

        input.files = [file('a.txt', 'text/plain'), file('b.txt', 'text/plain')]
        fire(input, 'change')
        expect(model.value.map((f) => f.name)).toEqual(['a.txt', 'b.txt'])

        m.redraw.sync()
        const items = findAll(root, byClass('m-upload-item'))
        expect(items.map((item) => text(find(item, byClass('m-upload-name'))))).toEqual(['a.txt', 'b.txt'])
        const before = model.value
        fire(
            find(items[0], (el) => el.nodeName === 'BUTTON'),
            'click',
        )
        expect(model.value.map((f) => f.name)).toEqual(['b.txt'])
        expect(model.value).not.toBe(before)

        // The focus moves to the remove button that took the removed one's place, then to the input.
        m.redraw.sync()
        const [remaining] = findAll(root, (el) => el.nodeName === 'BUTTON')
        expect($window.document.activeElement).toBe(remaining)
        fire(remaining, 'click')
        m.redraw.sync()
        expect($window.document.activeElement).toBe(find(root, byClass('m-upload-native')))
    })

    test('a rejected drop shows as the field error until an explicit error overrides it', () => {
        const model = signal<File[]>([])
        const error = signal<string | null>(null)
        m.mount(root, {view: () => m(FieldUpload, {model, accept: '.pdf', error: error.value})})
        fire(find(root, byClass('m-upload-zone')), 'drop', {dataTransfer: {files: [file('a.png', 'image/png')]}})
        expect(model.value).toEqual([])
        m.redraw.sync()
        expect(text(find(root, byClass('m-field-note')))).toBe('a.png is not a file type that can be added.')
        expect(find(root, byClass('m-upload-native')).getAttribute('aria-invalid')).toBe('true')

        error.value = 'Required'
        m.redraw.sync()
        expect(text(find(root, byClass('m-field-note')))).toBe('Required')
    })

    test('the zone is marked while something is dragged over it', () => {
        m.mount(root, {view: () => m(FieldUpload, {model: signal<File[]>([])})})
        const zone = find(root, byClass('m-upload-zone'))
        fire(zone, 'dragenter')
        m.redraw.sync()
        expect(zone.getAttribute('data-dragging')).toBe('')
        fire(zone, 'dragleave')
        m.redraw.sync()
        expect(zone.getAttribute('data-dragging')).toBe(null)
    })
})
