import m from '../../../../src/index'
import {
    FieldCombobox,
    FieldCurrency,
    FieldDate,
    FieldDateRange,
    FieldMonth,
    FieldMultiSelect,
    FieldNumber,
    FieldNumberRange,
    FieldTime,
    FieldUpload,
    FieldWeek,
    Grid,
    Stack,
} from '../../../../src/components'

import {Rules, Specimen} from '../frame'
import {$s, COUNTRIES, files, languages, period, priceRange} from '../state'

import type {ComboboxOption} from '../../../../src/components'
import type {Children} from '../../../../src/render/vnode'
import type {GuidePage} from '../frame'

const LANGUAGES: ComboboxOption<string>[] = [
    {label: 'Dutch', value: 'nl'},
    {label: 'English', value: 'en'},
    {label: 'French', value: 'fr'},
    {label: 'German', value: 'de'},
    {label: 'Japanese', value: 'ja'},
    {label: 'Portuguese', value: 'pt'},
    {label: 'Spanish', value: 'es'},
]

const CITIES = ['Amsterdam', 'Antwerp', 'Berlin', 'Copenhagen', 'Groningen', 'Lisbon', 'Madrid', 'Paris', 'Reykjavík', 'Tokyo']

/** A slow server, to show the loading state and that a late answer to an old query is dropped. */
function searchCities(query: string): Promise<ComboboxOption<string>[]> {
    const q = query.toLowerCase()
    return new Promise((resolve) => {
        setTimeout(() => resolve(CITIES.filter((c) => c.toLowerCase().includes(q)).map((c) => ({label: c, value: c}))), 600)
    })
}

function dates(): Children {
    return (
        <Stack gap={5}>
            <Specimen
                code={`<FieldDate label='Start' locale='nl-NL' max='2027-12-31' min='2026-01-01' model={$s.$start} />`}
                models={{start: () => $s.start}}
                subtitle='The model is an ISO date. Type in the locale’s own order, or pick from the calendar: arrows, PageUp/PageDown and Home/End move.'
                title='Date'
            >
                <Grid gap={4} min='15rem'>
                    <FieldDate label='Start (nl-NL)' locale='nl-NL' max='2027-12-31' min='2026-01-01' model={$s.$start} />
                    <FieldDate label='Start (en-US)' locale='en-US' model={$s.$start} />
                    <FieldDate
                        help='Weekends are unavailable'
                        isDateDisabled={(iso) => [0, 6].includes(new Date(`${iso}T12:00`).getDay())}
                        label='Delivery (en-GB)'
                        locale='en-GB'
                        model={$s.$start}
                    />
                </Grid>
            </Specimen>
        </Stack>
    )
}

function choosers(): Children {
    return (
        <Stack gap={5}>
            <Specimen
                code={`<FieldCombobox clearable label='Country' model={$s.$country} options={countries} />`}
                models={{city: () => $s.city, country: () => $s.country}}
                subtitle='Type to filter — accents don’t matter (“sao” finds São Tomé). Arrows move, Enter picks, Escape closes.'
                title='Combobox'
            >
                <Grid gap={4} min='15rem'>
                    <FieldCombobox
                        clearable
                        label='Country'
                        model={$s.$country}
                        options={COUNTRIES}
                        placeholder='Choose a country'
                    />
                    <FieldCombobox
                        help='Searches a (slow) server as you type'
                        label='City'
                        labelFor={(value) => value}
                        model={$s.$city}
                        search={searchCities}
                    />
                </Grid>
            </Specimen>
            <Specimen
                code={`<FieldMultiSelect label='Languages' max={4} model={languages} options={LANGUAGES} />`}
                models={{languages: () => languages.value}}
                subtitle='The list stays open while you pick; Backspace in the empty box removes the last chip.'
                title='Multi-select'
            >
                <FieldMultiSelect label='Languages' max={4} model={languages} options={LANGUAGES} placeholder='Add a language' />
            </Specimen>
            <Rules
                do={[
                    'Use a native select for a short, fixed list: on a phone it is the platform’s own picker.',
                    'Use a combobox when the list is long or comes from a server.',
                ]}
                dont={['Use a combobox for five options: a radio group shows them all at once.']}
            />
        </Stack>
    )
}

function values(): Children {
    return (
        <Stack gap={5}>
            <Specimen
                code={`<FieldCurrency currency='EUR' label='Price' locale='nl-NL' model={$s.$price} />\n<FieldCurrency currency='EUR' label='Tip' max={20} min={0} model={$s.$tip} step={0.5} />`}
                models={{price: () => $s.price, tip: () => $s.tip}}
                subtitle='A number. The symbol, separators and decimals follow the locale and the currency; grouping shows once you leave the box. With a step, − and + and the arrow keys move it.'
                title='Currency'
            >
                <Grid gap={4} min='14rem'>
                    <FieldCurrency currency='EUR' label='Price (nl-NL, EUR)' locale='nl-NL' model={$s.$price} />
                    <FieldCurrency currency='USD' label='Price (en-US, USD)' locale='en-US' model={$s.$price} />
                    <FieldCurrency currency='CHF' label='Price (de-CH, CHF)' locale='de-CH' model={$s.$price} />
                    <FieldCurrency currency='JPY' label='Price (ja-JP, JPY)' locale='ja-JP' model={$s.$price} />
                    <FieldCurrency
                        currency='EUR'
                        help='Steps of € 0,50, up to € 20'
                        label='Tip (with step)'
                        locale='nl-NL'
                        max={20}
                        min={0}
                        model={$s.$tip}
                        step={0.5}
                    />
                </Grid>
            </Specimen>
            <Specimen
                code={`<FieldUpload accept='image/*,.pdf' label='Attachments' maxFiles={3} maxSize={5_000_000} model={files} multiple />`}
                models={{files: () => files.value.map((f) => f.name)}}
                subtitle='Drop files or browse. The model is the list of File objects; sending them is the app’s.'
                title='Upload'
            >
                <FieldUpload
                    accept='image/*,.pdf'
                    help='Images or PDF, up to 5 MB each, three at most'
                    label='Attachments'
                    maxFiles={3}
                    maxSize={5_000_000}
                    model={files}
                    multiple
                />
            </Specimen>
        </Stack>
    )
}

function periods(): Children {
    return (
        <Stack gap={5}>
            <Specimen
                code={`<FieldTime label='Opens at' model={$s.$time} step={15} />\n<FieldMonth label='Month' locale='nl-NL' model={$s.$month} />\n<FieldWeek label='Week' model={$s.$week} />`}
                models={{month: () => $s.month, time: () => $s.time, week: () => $s.week}}
                subtitle='A time is the native input, which follows the reader’s clock. Months and weeks are typed — “nov 2026”, “47 2026” — or picked from the year: arrows move, PageUp/PageDown change the year.'
                title='Time, month and week'
            >
                <Grid gap={4} min='14rem'>
                    <FieldTime label='Opens at' model={$s.$time} step={15} />
                    <FieldMonth label='Month (nl-NL)' locale='nl-NL' model={$s.$month} />
                    <FieldMonth label='Month (en-US)' locale='en-US' max='2027-06' min='2026-01' model={$s.$month} />
                    <FieldWeek help='ISO weeks start on Monday' label='Week' locale='nl-NL' model={$s.$week} />
                </Grid>
            </Specimen>
        </Stack>
    )
}

function ranges(): Children {
    return (
        <Stack gap={5}>
            <Specimen
                code={`<FieldNumber label='Weight' locale='nl-NL' maximumFractionDigits={3} model={$s.$weight} unit='kg' />`}
                models={{weight: () => $s.weight}}
                subtitle='Typed and shown in the locale’s notation: a decimal comma in Dutch, grouping once you leave the box. Text that isn’t a number stays, with an error.'
                title='Numbers in the reader’s notation'
            >
                <Grid gap={4} min='14rem'>
                    <FieldNumber label='Weight (nl-NL)' locale='nl-NL' maximumFractionDigits={3} model={$s.$weight} unit='kg' />
                    <FieldNumber label='Weight (en-US)' locale='en-US' maximumFractionDigits={3} model={$s.$weight} unit='kg' />
                </Grid>
            </Specimen>
            <Specimen
                code={`<FieldNumberRange label='Price' locale='nl-NL' model={priceRange} unit='€' />\n<FieldDateRange label='Period' locale='nl-NL' model={period} />`}
                models={{period: () => period.value, price: () => priceRange.value}}
                subtitle='One {from, to} model; either end may stay open. A start after the end is the field’s error, not silently swapped.'
                title='Ranges'
            >
                <Grid gap={4} min='20rem'>
                    <FieldNumberRange label='Price' locale='nl-NL' model={priceRange} unit='€' />
                    <FieldDateRange label='Period' locale='nl-NL' model={period} />
                </Grid>
            </Specimen>
        </Stack>
    )
}

export const PICKERS: GuidePage[] = [
    {
        icon: 'calendar',
        intro: 'A date in the reader’s own format, with a keyboard calendar.',
        slug: 'date',
        title: 'Date',
        view: dates,
    },
    {
        icon: 'search',
        intro: 'Choosing from long or remote lists.',
        slug: 'combobox',
        title: 'Combobox and multi-select',
        view: choosers,
    },
    {
        icon: 'calendar',
        intro: 'A time of day, a month, an ISO week.',
        slug: 'periods',
        title: 'Time, month and week',
        view: periods,
    },
    {
        icon: 'ruler',
        intro: 'Numbers in the locale’s notation, and from–to pairs.',
        slug: 'ranges',
        title: 'Numbers and ranges',
        view: ranges,
    },
    {icon: 'upload', intro: 'Money and files.', slug: 'values', title: 'Currency and upload', view: values},
]
