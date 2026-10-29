import m, {MithrilComponent} from '../../src/index'
import {
    Alert,
    Badge,
    Button,
    ButtonGroup,
    Card,
    Collapse,
    Dialog,
    FieldCheckbox,
    FieldNumber,
    FieldRadio,
    FieldSegmented,
    FieldSelect,
    FieldSlider,
    FieldSwitch,
    FieldTags,
    FieldText,
    FieldTextarea,
    Progress,
    Spinner,
    Table,
    Tabs,
    ThemeSwitch,
    Toaster,
    toast,
} from '../../src/components'
import {$demo, $s, $signup, $v, accounts, interests, sort, tags, theme, toasts} from './state'

import {ShellDemo, shell} from './shell_demo'

import type {Children, ComponentVnode as Vnode} from '../../src/render/vnode'
import type {Account, Role} from './state'
import type {Column} from '../../src/components'

// ── Frame ────────────────────────────────────────────────────────────────────

interface SpecimenAttrs {
    id: string
    title: string
    subtitle: string
    /** What the specimen's models hold now, by name. */
    models?: Record<string, () => unknown>
    code?: string
}

/** One component on show: the demo, the live model values, and how it's written. */
class Specimen extends MithrilComponent<SpecimenAttrs> {
    view({attrs, children}: Vnode<SpecimenAttrs>): Children {
        return (
            <section class='specimen' id={attrs.id}>
                <Card title={attrs.title} subtitle={attrs.subtitle}>
                    {children}
                    {attrs.models && (
                        <div class='specimen__model'>
                            {Object.entries(attrs.models).map(([name, read]) => (
                                <span>
                                    {name} = <b>{JSON.stringify(read())}</b>
                                </span>
                            ))}
                        </div>
                    )}
                    {attrs.code && <pre class='specimen__code'>{attrs.code.trim()}</pre>}
                </Card>
            </section>
        )
    }
}

const SECTIONS: Array<[string, Array<[string, string]>]> = [
    ['Foundations', [['theme', 'Theme & tokens']]],
    [
        'Fields',
        [
            ['text', 'Text'],
            ['textarea', 'Textarea'],
            ['number', 'Number'],
            ['toggles', 'Checkbox & switch'],
            ['choices', 'Select & radio'],
            ['segmented', 'Segmented'],
            ['slider', 'Slider'],
            ['tags', 'Tags'],
        ],
    ],
    ['Layout', [['layout', 'Shell']]],
    [
        'Elements',
        [
            ['buttons', 'Buttons'],
            ['badges', 'Badges'],
            ['feedback', 'Alerts & progress'],
            ['toasts', 'Toasts'],
            ['tabs', 'Tabs'],
            ['collapse', 'Collapse'],
            ['dialog', 'Dialog'],
            ['table', 'Table'],
            ['validation', 'Validation'],
            ['form', 'A whole form'],
        ],
    ],
]

const TOKENS = [
    '--m-bg',
    '--m-surface',
    '--m-surface-raised',
    '--m-surface-sunken',
    '--m-border',
    '--m-text',
    '--m-text-dim',
    '--m-accent',
    '--m-accent-soft',
    '--m-info',
    '--m-success',
    '--m-warning',
    '--m-danger',
]

// ── Data ─────────────────────────────────────────────────────────────────────

const ROLE_TONE = {admin: 'accent', builder: 'info', player: 'neutral'} as const

const columns: Column<Account>[] = [
    {key: 'name', label: 'Name', sortable: true, cell: (a) => <strong>{a.name}</strong>},
    {key: 'role', label: 'Role', sortable: true, cell: (a) => <Badge tone={ROLE_TONE[a.role]}>{a.role}</Badge>},
    {key: 'builds', label: 'Builds', align: 'end', sortable: true},
    {
        key: 'active',
        label: 'Status',
        cell: (a) => (
            <Badge dot tone={a.active ? 'success' : 'neutral'}>
                {a.active ? 'Active' : 'Disabled'}
            </Badge>
        ),
    },
]

function sortedAccounts(): Account[] {
    const by = sort.value
    if (!by) return accounts
    const key = by.key as keyof Account
    const sign = by.dir === 'asc' ? 1 : -1
    return accounts.toSorted((a, b) => (a[key] > b[key] ? sign : a[key] < b[key] ? -sign : 0))
}

// ── App ──────────────────────────────────────────────────────────────────────

export const App = {
    view() {
        return (
            <div class='sandbox'>
                <aside class='sandbox__nav'>
                    <div class='sandbox__brand'>Components</div>
                    <nav>
                        {SECTIONS.map(([group, items]) => [
                            <div class='sandbox__group'>{group}</div>,
                            items.map(([id, label]) => <a href={`#${id}`}>{label}</a>),
                        ])}
                    </nav>
                </aside>

                <main class='sandbox__main'>
                    <header class='sandbox__header'>
                        <div>
                            <h1>Mithril components</h1>
                            <p>
                                Every stateful component takes a <code>model</code>: a signal it reads in its view and writes on
                                input. Change something and watch its model line; the same signal drives every component bound to
                                it.
                            </p>
                        </div>
                        <ThemeSwitch model={theme} />
                    </header>

                    <Specimen
                        id='theme'
                        title='Theme & tokens'
                        subtitle='Each colour is a light-dark() pair; data-theme pins one half, on the document or any element.'
                        models={{theme: () => theme.value}}
                        code={`
:root { --m-accent: #fd6012; }             /* re-brand */
<section data-theme="dark">…</section>    /* pin a subtree */
applyTheme('dark')                        /* or the whole document */`}
                    >
                        <div class='swatches'>
                            {TOKENS.map((token) => (
                                <div class='swatch'>
                                    <span style={`background: var(${token})`} />
                                    <code>{token}</code>
                                </div>
                            ))}
                        </div>
                    </Specimen>

                    <Specimen
                        id='text'
                        title='FieldText'
                        subtitle='A single-line input: text, email, password, search, url or tel, with optional affixes.'
                        models={{name: () => $s.name, email: () => $s.email, search: () => $s.search}}
                        code={`<FieldText model={$s.$name} label='Name' help='As it appears to others' />`}
                    >
                        <div class='specimen__grid'>
                            <FieldText model={$s.$name} label='Name' help='As it appears to others' />
                            <FieldText
                                model={$s.$email}
                                type='email'
                                label='Email'
                                placeholder='you@example.org'
                                validation={$demo.email}
                            />
                            <FieldText
                                model={$s.$search}
                                type='search'
                                label='Search'
                                placeholder='Buildings, people…'
                                prefix='⌕'
                            />
                            <FieldText model={$s.$password} type='password' label='Password' lazy help='Written on blur: lazy' />
                            <FieldText model={$s.$name} label='Disabled' disabled />
                            <FieldText model={$s.$name} label='With an error' error='This name is already taken' />
                        </div>
                    </Specimen>

                    <Specimen
                        id='textarea'
                        title='FieldTextarea'
                        subtitle='Multi-line text, optionally growing with its content and counting against a limit.'
                        models={{bio: () => $s.bio}}
                        code={`<FieldTextarea model={$s.$bio} label='Bio' autosize maxlength={160} />`}
                    >
                        <div class='specimen__grid'>
                            <FieldTextarea model={$s.$bio} label='Bio' autosize maxlength={160} />
                            <FieldTextarea model={$s.$notes} label='Notes' rows={4} placeholder='Anything else?' />
                        </div>
                    </Specimen>

                    <Specimen
                        id='number'
                        title='FieldNumber'
                        subtitle='A number or null; the steppers and arrow keys clamp to min and max.'
                        models={{quantity: () => $s.quantity, price: () => $s.price}}
                        code={`<FieldNumber model={$s.$quantity} label='Quantity' min={0} max={10} />`}
                    >
                        <div class='specimen__grid'>
                            <FieldNumber model={$s.$quantity} label='Quantity' min={0} max={10} help='0 to 10' />
                            <FieldNumber model={$s.$price} label='Price' step={0.5} min={0} unit='€' plain />
                        </div>
                    </Specimen>

                    <Specimen
                        id='toggles'
                        title='FieldCheckbox & FieldSwitch'
                        subtitle='A checkbox selects; a switch applies a setting at once.'
                        models={{
                            newsletter: () => $s.newsletter,
                            terms: () => $s.terms,
                            notifications: () => $s.notifications,
                            autosave: () => $s.autosave,
                        }}
                        code={`<FieldSwitch model={$s.$notifications} label='Notifications' />`}
                    >
                        <div class='specimen__grid'>
                            <div class='specimen__stack'>
                                <FieldCheckbox model={$s.$newsletter} label='Send me the newsletter' />
                                <FieldCheckbox model={$s.$terms} label='I accept the terms' validation={$demo.terms} />
                                <FieldCheckbox model={$s.$terms} label='Partly selected' indeterminate />
                            </div>
                            <div class='specimen__stack'>
                                <FieldSwitch model={$s.$notifications} label='Notifications' help='Pushed to this device' />
                                <FieldSwitch model={$s.$autosave} label='Autosave' />
                                <FieldSwitch model={$s.$autosave} label='Disabled' disabled />
                            </div>
                        </div>
                    </Specimen>

                    <Specimen
                        id='choices'
                        title='FieldSelect & FieldRadio'
                        subtitle='One of several. Options are plain values or {value, label}, and values can be any type.'
                        models={{role: () => $s.role, city: () => $s.city, plan: () => $s.plan}}
                        code={`<FieldSelect model={$s.$city} label='City' placeholder='Choose…' options={['Groningen', 'Utrecht']} />`}
                    >
                        <div class='specimen__grid'>
                            <FieldSelect
                                model={$s.$city}
                                label='City'
                                placeholder='Choose a city…'
                                options={['Amsterdam', 'Groningen', 'Rotterdam', 'Utrecht']}
                            />
                            <FieldSelect
                                model={$s.$plan}
                                label='Plan'
                                options={[
                                    {value: 'monthly', label: 'Monthly — €5'},
                                    {value: 'yearly', label: 'Yearly — €50'},
                                    {value: 'lifetime', label: 'Lifetime', disabled: true},
                                ]}
                            />
                            <FieldRadio<Role>
                                model={$s.$role}
                                label='Role'
                                options={[
                                    {value: 'admin', label: 'Admin'},
                                    {value: 'builder', label: 'Builder'},
                                    {value: 'player', label: 'Player'},
                                ]}
                            />
                            <FieldRadio<Role> model={$s.$role} label='Inline' inline options={['admin', 'builder', 'player']} />
                        </div>
                    </Specimen>

                    <Specimen
                        id='segmented'
                        title='FieldSegmented'
                        subtitle='A radio group drawn as one control, for a handful of short choices.'
                        models={{view: () => $s.view, size: () => $s.size}}
                        code={`<FieldSegmented model={$s.$view} options={[{value: 'map', label: 'Map'}, …]} />`}
                    >
                        <div class='specimen__stack'>
                            <FieldSegmented
                                model={$s.$view}
                                label='View'
                                options={[
                                    {value: 'map', label: 'Map'},
                                    {value: 'list', label: 'List'},
                                    {value: 'grid', label: 'Grid'},
                                ]}
                            />
                            <FieldSegmented model={$s.$size} size='sm' options={['sm', 'md', 'lg']} />
                        </div>
                    </Specimen>

                    <Specimen
                        id='slider'
                        title='FieldSlider'
                        subtitle='A range, with its value beside it, formatted as you like.'
                        models={{volume: () => $s.volume, opacity: () => $s.opacity}}
                        code={`<FieldSlider model={$s.$opacity} min={0} max={1} step={0.05} format={(v) => \`\${Math.round(v * 100)}%\`} />`}
                    >
                        <div class='specimen__grid'>
                            <FieldSlider model={$s.$volume} label='Volume' />
                            <FieldSlider
                                model={$s.$opacity}
                                label='Opacity'
                                min={0}
                                max={1}
                                step={0.05}
                                format={(v) => `${Math.round(v * 100)}%`}
                            />
                        </div>
                    </Specimen>

                    <Specimen
                        id='tags'
                        title='FieldTags'
                        subtitle='A list of strings: Enter or a comma adds, Backspace in an empty box removes.'
                        models={{tags: () => tags.value}}
                        code={`const tags = signal<string[]>([])\n<FieldTags model={tags} label='Tags' suggestions={[…]} />`}
                    >
                        <FieldTags
                            model={tags}
                            label='Tags'
                            placeholder='Add a tag'
                            suggestions={['bevy', 'mithril', 'rust', 'signals', 'bun', 'css']}
                            help='Suggestions come from the browser’s datalist'
                        />
                    </Specimen>

                    <Specimen
                        id='buttons'
                        title='Button'
                        subtitle='Four variants, three sizes, icons, a loading state, and groups.'
                        code={`<Button variant='primary' onclick={save}>Save</Button>`}
                    >
                        <div class='specimen__stack'>
                            <div class='specimen__row'>
                                <Button variant='primary'>Primary</Button>
                                <Button>Secondary</Button>
                                <Button variant='ghost'>Ghost</Button>
                                <Button variant='danger'>Delete</Button>
                                <Button variant='primary' disabled>
                                    Disabled
                                </Button>
                            </div>
                            <div class='specimen__row'>
                                <Button size='sm'>Small</Button>
                                <Button size='md'>Medium</Button>
                                <Button size='lg' variant='primary'>
                                    Large
                                </Button>
                                <Button variant='primary' loading>
                                    Saving
                                </Button>
                                <Button icon='+'>With icon</Button>
                                <Button iconOnly icon='⚙' aria-label='Settings' title='Settings' />
                                <Button href='#buttons' variant='ghost'>
                                    A link
                                </Button>
                            </div>
                            <div class='specimen__row'>
                                <ButtonGroup attached>
                                    <Button>Day</Button>
                                    <Button>Week</Button>
                                    <Button>Month</Button>
                                </ButtonGroup>
                                <ButtonGroup>
                                    <Button variant='ghost'>Cancel</Button>
                                    <Button variant='primary'>Continue</Button>
                                </ButtonGroup>
                            </div>
                        </div>
                    </Specimen>

                    <Specimen
                        id='badges'
                        title='Badge & Spinner'
                        subtitle='Small status labels in the shared tone vocabulary.'
                        code={`<Badge tone='success' dot>Online</Badge>`}
                    >
                        <div class='specimen__row'>
                            <Badge>Neutral</Badge>
                            <Badge tone='accent'>Accent</Badge>
                            <Badge tone='info'>Info</Badge>
                            <Badge tone='success' dot>
                                Online
                            </Badge>
                            <Badge tone='warning'>Pending</Badge>
                            <Badge tone='danger' dot>
                                Failed
                            </Badge>
                            <Spinner size='sm' />
                            <Spinner />
                            <Spinner size='lg' />
                        </div>
                    </Specimen>

                    <Specimen
                        id='feedback'
                        title='Alert & Progress'
                        subtitle='Inline messages, and progress that is either known or not.'
                        models={{upload: () => $s.upload}}
                        code={`<Progress value={$s.$upload} label='Uploading' showValue />`}
                    >
                        <div class='specimen__stack'>
                            <Alert tone='info' title='Heads up'>
                                The pipeline runs nightly; changes appear the next morning.
                            </Alert>
                            <Alert tone='success'>Saved. Everyone on the server sees it now.</Alert>
                            <Alert tone='warning' title='Unverified'>
                                This address has not been confirmed yet.
                            </Alert>
                            <Alert tone='danger' title='Could not save' ondismiss={() => {}}>
                                The server refused the change: you don’t own this building.
                            </Alert>
                            <Progress value={$s.$upload} label='Uploading model.glb' showValue />
                            <FieldSlider model={$s.$upload} label='Drive the bar' />
                            <Progress label='Waiting for the server' tone='info' />
                        </div>
                    </Specimen>

                    <Specimen
                        id='toasts'
                        title='Toaster'
                        subtitle='Transient messages: toast(model, {…}) adds one, and it removes itself.'
                        models={{toasts: () => toasts.value.length}}
                        code={`const toasts = signal<Toast[]>([])\n<Toaster model={toasts} />\ntoast(toasts, {tone: 'success', message: 'Saved'})`}
                    >
                        <div class='specimen__row'>
                            {(['info', 'success', 'warning', 'danger'] as const).map((tone) => (
                                <Button
                                    onclick={() =>
                                        toast(toasts, {
                                            tone,
                                            title: tone[0]!.toUpperCase() + tone.slice(1),
                                            message: `A ${tone} toast, gone in five seconds.`,
                                        })
                                    }
                                >
                                    {tone}
                                </Button>
                            ))}
                        </div>
                    </Specimen>

                    <Specimen
                        id='tabs'
                        title='Tabs'
                        subtitle='The model is the active key. Arrow keys, Home and End move between tabs.'
                        models={{tab: () => $s.tab, pillTab: () => $s.pillTab}}
                        code={`<Tabs model={$s.$tab} tabs={[{key: 'overview', label: 'Overview', content: () => …}]} />`}
                    >
                        <div class='specimen__stack'>
                            <Tabs
                                model={$s.$tab}
                                tabs={[
                                    {
                                        key: 'overview',
                                        label: 'Overview',
                                        content: () => <p>Who you are and what you’ve built.</p>,
                                    },
                                    {
                                        key: 'builds',
                                        label: 'Builds',
                                        badge: 12,
                                        content: () => <p>Twelve buildings, three in progress.</p>,
                                    },
                                    {
                                        key: 'settings',
                                        label: 'Settings',
                                        content: () => <p>Notifications, privacy and your account.</p>,
                                    },
                                    {key: 'billing', label: 'Billing', disabled: true},
                                ]}
                            />
                            <Tabs
                                model={$s.$pillTab}
                                variant='pill'
                                tabs={[
                                    {key: 'all', label: 'All'},
                                    {key: 'mine', label: 'Mine', badge: 3},
                                    {key: 'shared', label: 'Shared'},
                                ]}
                            />
                        </div>
                    </Specimen>

                    <Specimen
                        id='collapse'
                        title='Collapse'
                        subtitle='A section whose open state is a model, so the app can open it from anywhere.'
                        models={{advanced: () => $s.advanced, faq: () => $s.faq}}
                        code={`<Collapse model={$s.$advanced} title='Advanced'>…</Collapse>`}
                    >
                        <Collapse
                            model={$s.$advanced}
                            title='Advanced settings'
                            actions={<Badge tone='warning'>Experimental</Badge>}
                        >
                            <div class='specimen__stack'>
                                <FieldSwitch model={$s.$autosave} label='Autosave' />
                                <FieldNumber model={$s.$quantity} label='Retries' min={0} max={10} />
                            </div>
                        </Collapse>
                        <Collapse model={$s.$faq} title='Why a model and not the DOM’s open state?'>
                            Because then the app can open it — a link, a keyboard shortcut, a validation error that points into it
                            — by writing one signal.
                        </Collapse>
                        <div class='specimen__row' style='margin-top: 12px'>
                            <Button
                                size='sm'
                                onclick={() => {
                                    $s.advanced = !$s.advanced
                                }}
                            >
                                Toggle from outside
                            </Button>
                        </div>
                    </Specimen>

                    <Specimen
                        id='dialog'
                        title='Dialog'
                        subtitle='A native modal dialog; Escape, the backdrop and ✕ write false to the model. A sheet on phones.'
                        models={{dialog: () => $s.dialog, confirm: () => $s.confirm}}
                        code={`<Dialog model={$s.$dialog} title='Edit profile' footer={…}>…</Dialog>`}
                    >
                        <div class='specimen__row'>
                            <Button
                                variant='primary'
                                onclick={() => {
                                    $s.dialog = true
                                }}
                            >
                                Edit profile
                            </Button>
                            <Button
                                variant='danger'
                                onclick={() => {
                                    $s.confirm = true
                                }}
                            >
                                Delete account…
                            </Button>
                        </div>
                        <Dialog
                            model={$s.$dialog}
                            title='Edit profile'
                            footer={[
                                <Button
                                    variant='ghost'
                                    onclick={() => {
                                        $s.dialog = false
                                    }}
                                >
                                    Cancel
                                </Button>,
                                <Button
                                    variant='primary'
                                    onclick={() => {
                                        $s.dialog = false
                                        toast(toasts, {tone: 'success', message: 'Profile saved'})
                                    }}
                                >
                                    Save
                                </Button>,
                            ]}
                        >
                            <div class='specimen__stack'>
                                <FieldText model={$s.$name} label='Name' />
                                <FieldTextarea model={$s.$bio} label='Bio' autosize maxlength={160} />
                                <FieldSegmented model={$s.$view} label='Default view' options={['map', 'list', 'grid']} />
                            </div>
                        </Dialog>
                        <Dialog
                            model={$s.$confirm}
                            size='sm'
                            modal
                            title='Delete account?'
                            footer={[
                                <Button
                                    variant='ghost'
                                    onclick={() => {
                                        $s.confirm = false
                                    }}
                                >
                                    Keep it
                                </Button>,
                                <Button
                                    variant='danger'
                                    onclick={() => {
                                        $s.confirm = false
                                        toast(toasts, {tone: 'danger', title: 'Not really', message: 'This is a sandbox.'})
                                    }}
                                >
                                    Delete
                                </Button>,
                            ]}
                        >
                            Your buildings stay; they become the server’s. This can’t be undone. (A <code>modal</code> dialog:
                            Escape and the backdrop don’t close it.)
                        </Dialog>
                    </Specimen>

                    <Specimen
                        id='table'
                        title='Table'
                        subtitle='Columns and rows; the sort is a model the app sorts by.'
                        models={{sort: () => sort.value}}
                        code={`<Table columns={columns} rows={sorted()} rowKey={(a) => a.id} sort={sort} />`}
                    >
                        <Table<Account> columns={columns} rows={sortedAccounts()} rowKey={(a) => a.id} sort={sort} />
                    </Specimen>

                    <Specimen
                        id='layout'
                        title='Shell'
                        subtitle='Navigation left, the main column in the middle, a context panel right. It responds to its own width, so switch the frame: on a tablet the context slides over main, on a phone the nav is a drawer too. Three columns need 1100 px: open it full page.'
                        models={{
                            navOpen: () => shell.navOpen.value,
                            contextOpen: () => shell.contextOpen.value,
                            navWidth: () => shell.navWidth.value,
                            contextWidth: () => shell.contextWidth.value,
                        }}
                        code={`
<Shell
    nav={…} navHeader={…} navFooter={…}
    header={[<ShellMenuButton model={navOpen} />, <h2>Title</h2>]}
    footer={composer}
    context={form} contextTitle='Ada Lovelace' contextFooter={[cancel, save]}
    navOpen={navOpen} contextOpen={contextOpen}       // signals
    navWidth={navWidth} contextWidth={contextWidth}   // drag the edges
>
    main content
</Shell>`}
                    >
                        <div class='specimen__row' style='margin-bottom: 16px'>
                            <FieldSegmented
                                model={$s.$frame}
                                size='sm'
                                options={[
                                    {value: 'phone', label: 'Phone · 390'},
                                    {value: 'tablet', label: 'Tablet · 820'},
                                    {value: 'desktop', label: 'Card width'},
                                ]}
                            />
                            <Button size='sm' variant='ghost' href='?shell'>
                                Open full page
                            </Button>
                        </div>
                        <div
                            class='shell-frame'
                            style={`width: ${$s.frame === 'phone' ? '390px' : $s.frame === 'tablet' ? '820px' : '100%'}; max-width: 100%`}
                        >
                            <ShellDemo />
                        </div>
                    </Specimen>

                    <Specimen
                        id='validation'
                        title='Validation'
                        subtitle='validation($signal, [rules]) per field, gathered in $v; each field takes its entry as validation, and $v answers for the whole form.'
                        models={{'$v.$valid': () => $v.$valid}}
                        code={`
import {validation, validations, required, email, minLength} from '@bitstillery/mithril/validation'

const $v = validations({
    username: validation($signup.$username, [required, minLength(3)]).pattern(/^[a-z0-9_]+$/),
    email: validation($signup.$email, [required, email]),
    confirm: validation($signup.$confirm).required().matches($signup.$password),
})

<FieldText model={$signup.$email} validation={$v.email} />
<Button disabled={!$v.$valid}>Create account</Button>
$v.$validate()   // show every error at once, as a submit does`}
                    >
                        <form
                            onsubmit={(event: SubmitEvent) => {
                                event.preventDefault()
                                if ($v.$validate()) {
                                    toast(toasts, {
                                        tone: 'success',
                                        title: 'Account created',
                                        message: `Welcome, ${$signup.username}.`,
                                    })
                                }
                            }}
                        >
                            <div class='specimen__grid'>
                                <FieldText
                                    model={$signup.$username}
                                    validation={$v.username}
                                    label='Username'
                                    autocomplete='username'
                                />
                                <FieldText
                                    model={$signup.$email}
                                    validation={$v.email}
                                    type='email'
                                    label='Email'
                                    autocomplete='email'
                                />
                                <FieldText
                                    model={$signup.$password}
                                    validation={$v.password}
                                    type='password'
                                    label='Password'
                                    autocomplete='new-password'
                                    help='At least 10 characters, letters and digits'
                                />
                                <FieldText
                                    model={$signup.$confirm}
                                    validation={$v.confirm}
                                    type='password'
                                    label='Repeat password'
                                    autocomplete='new-password'
                                />
                                <FieldText
                                    model={$signup.$website}
                                    validation={$v.website}
                                    type='url'
                                    label='Website'
                                    placeholder='https://'
                                    help='Optional'
                                />
                                <FieldNumber model={$signup.$age} validation={$v.age} label='Age' min={0} plain />
                                <FieldText
                                    model={$signup.$postcode}
                                    validation={$v.postcode}
                                    label='Postcode'
                                    placeholder='9711 AB'
                                    help='Optional'
                                />
                                <FieldSelect
                                    model={$signup.$plan}
                                    validation={$v.plan}
                                    label='Plan'
                                    placeholder='Choose a plan…'
                                    options={['Free', 'Builder', 'Studio']}
                                />
                            </div>
                            <div class='specimen__stack' style='margin-top: 20px'>
                                <FieldTags
                                    model={interests}
                                    validation={$v.interests}
                                    label='Interests'
                                    placeholder='Add one to five'
                                    suggestions={['architecture', 'cycling', 'history', 'maps', 'trains']}
                                />
                                <FieldCheckbox model={$signup.$terms} validation={$v.terms} label='I accept the terms' />
                            </div>
                            <div class='specimen__row' style='margin-top: 20px'>
                                <Button type='submit' variant='primary' disabled={!$v.$valid}>
                                    Create account
                                </Button>
                                <Button
                                    onclick={() => {
                                        $v.$validate()
                                    }}
                                >
                                    Check everything
                                </Button>
                                <Button
                                    variant='ghost'
                                    onclick={() => {
                                        $v.$reset()
                                    }}
                                >
                                    Hide errors
                                </Button>
                                {$v.$valid ? (
                                    <Badge tone='success' dot>
                                        Ready to submit
                                    </Badge>
                                ) : (
                                    <Badge tone='warning' dot>
                                        {Object.values($v.$errors).filter(Boolean).length} to fix
                                    </Badge>
                                )}
                            </div>
                        </form>
                    </Specimen>

                    <Specimen
                        id='form'
                        title='A whole form'
                        subtitle='The same components composed, inside a card with a footer. Pinned dark, whatever the page is.'
                    >
                        <div data-theme='dark' style='padding: 16px; background: var(--m-bg); border-radius: 12px'>
                            <Card
                                title='Create account'
                                subtitle='Players can build once an admin approves them.'
                                actions={<Badge tone='accent'>New</Badge>}
                                footer={[
                                    <Button variant='ghost'>Cancel</Button>,
                                    <Button variant='primary' disabled={!$demo.$valid}>
                                        Create
                                    </Button>,
                                ]}
                            >
                                <div class='specimen__grid'>
                                    <FieldText model={$s.$name} label='Name' required />
                                    <FieldText model={$s.$email} type='email' label='Email' validation={$demo.email} />
                                    <FieldSelect<Role> model={$s.$role} label='Role' options={['admin', 'builder', 'player']} />
                                    <FieldTags model={tags} label='Interests' placeholder='Add…' />
                                </div>
                                <div class='specimen__stack' style='margin-top: 16px'>
                                    <FieldSwitch model={$s.$newsletter} label='Send me updates' />
                                    <FieldCheckbox model={$s.$terms} label='I accept the terms' validation={$demo.terms} />
                                </div>
                            </Card>
                        </div>
                    </Specimen>
                </main>

                <Toaster model={toasts} />
            </div>
        )
    },
}
