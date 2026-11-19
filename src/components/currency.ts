import m from '../index'
import {FieldComponent} from './core'
import {parseNumber} from './number'

import type {Children, ComponentVnode as Vnode} from '../render/vnode'
import type {FieldAttrs} from './core'
import type {NumberSeparators} from './number'

export interface FieldCurrencyAttrs extends FieldAttrs<number | null> {
    /** ISO 4217: `EUR`, `USD`, `JPY`. Sets the symbol and the number of decimals. */
    currency: string
    /** The step buttons' names, for assistive technology. */
    labels?: {decrease?: string | undefined; increase?: string | undefined} | undefined
    /** The browser's by default. Decides the symbol's side and the separators. */
    locale?: string | undefined
    max?: number | undefined
    min?: number | undefined
    placeholder?: string | undefined
    /**
     * Adds − and + buttons and ArrowUp/ArrowDown that move the amount by this much, within `min` and
     * `max`. Leave it out for an amount that is typed rather than counted, which most prices are.
     */
    step?: number | undefined
}

export interface CurrencyFormat extends NumberSeparators {
    fractionDigits: number
    symbol: string
    symbolFirst: boolean
}

/** How `locale` writes an amount of `currency`: its symbol and where it goes, separators and decimals. */
export function currencyFormat(currency: string, locale?: string): CurrencyFormat {
    const fractionDigits = new Intl.NumberFormat(locale, {style: 'currency', currency}).resolvedOptions()
        .maximumFractionDigits as number
    // Two decimals forced even for a currency without any, or a zero-decimal currency shows no separator.
    const parts = new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).formatToParts(1234567.5)
    const at = (type: string) => parts.findIndex((part) => part.type === type)
    return {
        decimal: parts[at('decimal')]?.value ?? '.',
        fractionDigits,
        group: parts[at('group')]?.value ?? ',',
        symbol: parts[at('currency')]?.value ?? currency,
        symbolFirst: at('currency') < at('integer'),
    }
}

/** The number alone, as the locale writes it for this currency, without the symbol. */
export function formatAmount(value: number, currency: string, locale: string | undefined, grouping: boolean): string {
    const digits = currencyFormat(currency, locale).fractionDigits
    return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
        useGrouping: grouping,
    })
        .formatToParts(value)
        .filter((part) => part.type !== 'currency' && part.type !== 'literal')
        .map((part) => part.value)
        .join('')
}

/**
 * What a person typed, as a number rounded to the currency's decimals: `null` for an empty box, `NaN`
 * for something that isn't an amount. Separators are read as `parseNumber` reads them.
 */
export function parseAmount(text: string, format: CurrencyFormat): number | null {
    return parseNumber(text.replaceAll(format.symbol, ''), format, format.fractionDigits)
}

/**
 * An amount of money: the symbol on the side the locale puts it, grouped digits while the box is not
 * focused and the plain number while it is, so editing never trips over a separator.
 */
export class FieldCurrency extends FieldComponent<number | null, FieldCurrencyAttrs> {
    /** What is in the box while it has focus; `null` shows the model, formatted. */
    private draft: string | null = null

    view({attrs}: Vnode<FieldCurrencyAttrs>): Children {
        const error = this.error(attrs)
        const format = currencyFormat(attrs.currency, attrs.locale)
        const value = attrs.model.value
        const plain = (n: number | null) => (n == null ? '' : formatAmount(n, attrs.currency, attrs.locale, false))
        const clamp = (n: number) => Math.min(attrs.max ?? Infinity, Math.max(attrs.min ?? -Infinity, n))
        const control = this.controlAttrs(attrs, error)
        const step = attrs.step
        const stepBy = (sign: number) => {
            if (!step) return
            // The model, not the rendered value: a held arrow key can step twice before a redraw.
            const from = attrs.model.value ?? attrs.min ?? 0
            // Rounded to the currency's decimals, or 0.1 + 0.2 shows up in the box.
            const next = Number(clamp(from + sign * step).toFixed(format.fractionDigits))
            this.commit(attrs, next)
            if (this.draft != null) this.draft = plain(next)
        }
        const stepper = (sign: number, label: string, glyph: string, at: boolean) =>
            m(
                'button.m-input-step',
                {
                    'aria-label': label,
                    disabled: attrs.disabled || at,
                    tabindex: -1,
                    type: 'button',
                    onclick: () => stepBy(sign),
                },
                glyph,
            )
        const symbol = m('span.m-input-affix', {id: `${this.id}-symbol`}, format.symbol)
        const input = m('input.m-input-native', {
            ...control,
            'aria-describedby': [control['aria-describedby'], `${this.id}-symbol`].filter(Boolean).join(' '),
            autocomplete: 'off',
            inputmode: 'decimal',
            placeholder: attrs.placeholder,
            type: 'text',
            value: this.draft ?? (value == null ? '' : formatAmount(value, attrs.currency, attrs.locale, true)),
            onfocus: () => {
                this.draft = plain(value)
            },
            oninput: (event: Event) => {
                this.draft = (event.currentTarget as HTMLInputElement).value
                const parsed = parseAmount(this.draft, format)
                this.commit(attrs, parsed == null || Number.isNaN(parsed) ? null : parsed, false)
            },
            onchange: () => {
                const current = attrs.model.value
                const next = current == null ? null : clamp(current)
                if (next !== current) this.commit(attrs, next)
                else attrs.validation?.touch()
                // Enter fires `change` with the focus still in the box: show what was kept.
                if (this.draft != null) this.draft = plain(next)
            },
            onblur: () => {
                this.draft = null
                attrs.validation?.touch()
            },
            onkeydown: (event: KeyboardEvent & {redraw?: boolean}) => {
                if (!step || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) {
                    event.redraw = false
                    return
                }
                event.preventDefault()
                stepBy(event.key === 'ArrowUp' ? 1 : -1)
            },
        })
        const amount = format.symbolFirst ? [symbol, input] : [input, symbol]
        const box = step
            ? m('div.m-input.m-currency', {'data-stepper': ''}, [
                  stepper(
                      -1,
                      attrs.labels?.decrease ?? 'Decrease',
                      '−',
                      value != null && attrs.min != null && value <= attrs.min,
                  ),
                  ...amount,
                  stepper(1, attrs.labels?.increase ?? 'Increase', '+', value != null && attrs.max != null && value >= attrs.max),
              ])
            : m('div.m-input.m-currency', amount)
        return this.field(attrs, error, box)
    }
}
