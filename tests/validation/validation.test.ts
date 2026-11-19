import {describe, test, expect} from 'bun:test'

import {signal, state} from '../../src/index'
import {
    check,
    email,
    integer,
    matches,
    max,
    maxItems,
    maxLength,
    message,
    messages,
    min,
    minItems,
    minLength,
    oneOf,
    pattern,
    required,
    url,
    validation,
    validations,
} from '../../src/validation'

describe('rules', () => {
    test('required refuses empty values and false, and accepts 0', () => {
        for (const empty of [null, undefined, '', '   ', [], false]) expect(required(empty)).not.toBe(null)
        for (const given of ['a', 0, [1], true]) expect(required(given)).toBe(null)
    })

    test('every other rule passes an empty value', () => {
        const rules = [email, url, integer, minLength(3), maxLength(1), min(5), max(1), maxItems(0), pattern(/x/), oneOf(['a'])]
        for (const rule of rules) {
            for (const empty of [null, undefined, '']) expect((rule as (v: unknown) => string | null)(empty)).toBe(null)
        }
    })

    test('email', () => {
        expect(email('ada@example.org')).toBe(null)
        expect(email(' ada@example.org ')).toBe(null)
        expect(email('ada@example')).toBe(messages.email())
        expect(email('ada example.org')).not.toBe(null)
    })

    test('url takes http(s) only', () => {
        expect(url('https://garage44.org/path?q=1')).toBe(null)
        expect(url('http://example.org')).toBe(null)
        expect(url('example.org')).not.toBe(null)
        expect(url('javascript:alert(1)')).not.toBe(null)
        expect(url('ftp://example.org')).not.toBe(null)
    })

    test('lengths count characters as a person does, and work on arrays', () => {
        expect(minLength(2)('ab')).toBe(null)
        expect(minLength(3)('ab')).toBe('Use at least 3 characters')
        expect(maxLength(1)('é')).toBe(null)
        expect(maxLength(1)('😀')).toBe(null)
        expect(maxLength(1)('👩‍🚀')).toBe(null)
        expect(maxLength(1)('e\u0301')).toBe(null)
        expect(maxLength(2)(['a', 'b', 'c'])).toBe('Use at most 2 characters')
    })

    test('numbers', () => {
        expect(min(1)(0)).toBe('Must be at least 1')
        expect(min(1)(1)).toBe(null)
        expect(max(10)(11)).toBe('Must be at most 10')
        expect(integer(1.5)).toBe('Must be a whole number')
        expect(integer(2)).toBe(null)
        expect(min(1)(null)).toBe(null)
    })

    test('items: minItems counts an empty list, maxItems ignores it', () => {
        expect(minItems(1)([])).toBe('Choose at least 1')
        expect(minItems(1)(['a'])).toBe(null)
        expect(maxItems(1)(['a', 'b'])).toBe('Choose at most 1')
    })

    test('pattern, oneOf, check', () => {
        expect(pattern(/^\d{4}[A-Z]{2}$/, 'Postcode like 9711AB')('9711AB')).toBe(null)
        expect(pattern(/^\d{4}[A-Z]{2}$/, 'Postcode like 9711AB')('9711')).toBe('Postcode like 9711AB')
        // A global regex keeps lastIndex between test() calls; the rule must not care.
        const g = pattern(/a/g)
        expect([g('a'), g('a'), g('a')]).toEqual([null, null, null])
        expect(oneOf(['a', 'b'])('c')).toBe(messages.oneOf())
        expect(check((v: string) => v !== 'root', 'Reserved')('root')).toBe('Reserved')
    })

    test('matches reads the other value when it runs', () => {
        const password = signal('secret')
        const rule = matches(password)
        expect(rule('secret')).toBe(null)
        password.value = 'other'
        expect(rule('secret')).toBe(messages.matches())
    })

    test('message replaces a rule message; messages replaces the default everywhere', () => {
        expect(message(required, 'Name needed')('')).toBe('Name needed')
        const original = messages.required
        messages.required = () => 'Verplicht'
        try {
            expect(required('')).toBe('Verplicht')
        } finally {
            messages.required = original
        }
    })
})

describe('validation', () => {
    test('takes rules as an array and chains more, first failure wins', () => {
        const name = signal('')
        const v = validation(name, [required]).minLength(3, 'Too short').maxLength(5)
        expect(v.error).toBe('This field is required')
        name.value = 'ab'
        expect(v.error).toBe('Too short')
        name.value = 'abcdefg'
        expect(v.errors).toEqual(['Use at most 5 characters'])
        name.value = 'abcd'
        expect(v.valid).toBe(true)
    })

    test('shown waits for touch, and reset hides it again', () => {
        const v = validation(signal(''), [required])
        expect(v.error).not.toBe(null)
        expect(v.shown).toBe(null)
        expect(v.touch()).toBe(false)
        expect(v.shown).toBe('This field is required')
        v.reset()
        expect(v.shown).toBe(null)
    })

    test('isRequired, including a required with its own message', () => {
        expect(validation(signal(''), [email]).isRequired).toBe(false)
        expect(validation(signal(''), [required]).isRequired).toBe(true)
        expect(validation(signal('')).required('Needed').isRequired).toBe(true)
    })

    test('works on a state() signal', () => {
        const $s = state({age: null as number | null})
        const v = validation($s.$age).required().integer().min(18)
        $s.age = 12
        expect(v.error).toBe('Must be at least 18')
        $s.age = 30
        expect(v.valid).toBe(true)
    })
})

describe('validations', () => {
    const form = () => {
        const $s = state({name: '', email: '', password: '', confirm: ''})
        const $v = validations({
            name: validation($s.$name, [required, minLength(2)]),
            email: validation($s.$email).required().email(),
            password: validation($s.$password).required().minLength(8),
            confirm: validation($s.$confirm).required().matches($s.$password, 'Passwords differ'),
        })
        return {$s, $v}
    }

    test('valid checks every field without showing anything', () => {
        const {$s, $v} = form()
        expect($v.valid).toBe(false)
        expect($v.fields.name.shown).toBe(null)
        Object.assign($s, {name: 'Ada', email: 'ada@example.org', password: 'analytical', confirm: 'analytical'})
        expect($v.valid).toBe(true)
    })

    test('validate shows every error and answers; reset hides them', () => {
        const {$s, $v} = form()
        $s.name = 'Ada'
        expect($v.validate()).toBe(false)
        expect($v.fields.name.shown).toBe(null)
        expect($v.fields.email.shown).toBe('This field is required')
        $v.reset()
        expect($v.fields.email.shown).toBe(null)
    })

    test('errors names each field', () => {
        const {$s, $v} = form()
        $s.password = 'analytical'
        $s.confirm = 'analytica'
        expect($v.errors).toEqual({
            name: 'This field is required',
            email: 'This field is required',
            password: null,
            confirm: 'Passwords differ',
        })
    })

    test('a field may be called valid: the fields sit under fields', () => {
        const $v = validations({valid: validation(signal('x'), [required])})
        expect($v.fields.valid.valid).toBe(true)
        expect($v.valid).toBe(true)
        expect(Object.keys($v.fields)).toEqual(['valid'])
    })
})
