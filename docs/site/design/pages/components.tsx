import m, {MithrilComponent} from '../../../../src/index'
import {
    Alert,
    Badge,
    Breadcrumbs,
    Button,
    ButtonGroup,
    Card,
    Form,
    FormActions,
    FormRow,
    FormSection,
    Collapse,
    ContextMenu,
    Dialog,
    FieldCheckbox,
    FieldNumber,
    FieldRadio,
    FieldSegmented,
    FieldSelect,
    FieldRangeSlider,
    FieldSlider,
    FieldSwitch,
    FieldTags,
    FieldText,
    FieldTextarea,
    Grid,
    Icon,
    Inline,
    Menu,
    Pagination,
    Popover,
    Progress,
    Spinner,
    Stack,
    Stepper,
    Table,
    Tabs,
    Tooltip,
    toast,
} from '../../../../src/components'

import {Rules, Specimen} from '../frame'
import {ShellDemo, shell} from '../shell_demo'
import {$demo, $s, $signup, $v, accounts, cases, interests, menuPoint, sort, tags, toasts} from '../state'

import type {Column} from '../../../../src/components'
import type {Children} from '../../../../src/render/vnode'
import type {GuidePage} from '../frame'
import type {Account} from '../state'

const TONES = ['neutral', 'brand', 'info', 'success', 'warning', 'danger'] as const
const VARIANTS = ['solid', 'soft', 'outline', 'ghost', 'link'] as const

// ── Buttons ──────────────────────────────────────────────────────────────────

function buttons(): Children {
    return (
        <Stack gap={5}>
            <Specimen
                code={`<Button tone='brand' variant='solid'>Save</Button>`}
                subtitle='Emphasis is the variant, colour the tone; any combination works.'
                title='Variants × tones'
            >
                <div class='guide-matrix'>
                    <span />
                    {VARIANTS.map((v) => (
                        <code>{v}</code>
                    ))}
                    {TONES.map((tone) => [
                        <code>{tone}</code>,
                        ...VARIANTS.map((variant) => (
                            <span>
                                <Button tone={tone} variant={variant}>
                                    {variant === 'link' ? 'Link' : 'Button'}
                                </Button>
                            </span>
                        )),
                    ])}
                </div>
            </Specimen>
            <Specimen
                code={`<Button icon='download' size='sm'>Export</Button>\n<Button aria-label='Settings' icon='settings' iconOnly variant='ghost' />`}
                title='Sizes, icons and states'
            >
                <Stack gap={3}>
                    <Inline gap={2}>
                        <Button size='sm'>Small</Button>
                        <Button>Medium</Button>
                        <Button size='lg'>Large</Button>
                        <Button icon='download'>Export</Button>
                        <Button aria-label='Settings' icon='settings' iconOnly title='Settings' variant='ghost' />
                        <Button aria-label='Delete' icon='trash' iconOnly title='Delete' tone='danger' variant='soft' />
                    </Inline>
                    <Inline gap={2}>
                        <Button disabled tone='brand' variant='solid'>
                            Disabled
                        </Button>
                        <Button loading tone='brand' variant='solid'>
                            Saving
                        </Button>
                        <Button href='#buttons' icon='external-link' variant='link'>
                            A link that looks like one
                        </Button>
                    </Inline>
                </Stack>
            </Specimen>
            <Specimen
                code={`<ButtonGroup attached>…<Button pressed={$s.view === 'map'} …/></ButtonGroup>`}
                models={{view: () => $s.view}}
                subtitle='`pressed` makes a toggle; `attached` joins a group into one bar.'
                title='Groups and toggles'
            >
                <Inline gap={4}>
                    <ButtonGroup attached>
                        {['map', 'list', 'grid'].map((view) => (
                            <Button
                                onclick={() => {
                                    $s.view = view
                                }}
                                pressed={$s.view === view}
                            >
                                {view}
                            </Button>
                        ))}
                    </ButtonGroup>
                    <ButtonGroup>
                        <Button variant='ghost'>Cancel</Button>
                        <Button tone='brand' variant='solid'>
                            Continue
                        </Button>
                    </ButtonGroup>
                </Inline>
            </Specimen>
            <Rules
                do={[
                    'One solid brand button per view: the action the view is for.',
                    'Label with a verb that says what happens: “Save changes”, not “OK”.',
                    'Give an icon-only button an aria-label and a title.',
                ]}
                dont={[
                    'Use a link variant for an action that changes data.',
                    'Disable a submit button without saying why next to it.',
                ]}
            />
        </Stack>
    )
}

// ── Status ───────────────────────────────────────────────────────────────────

function status(): Children {
    return (
        <Stack gap={5}>
            <Specimen code={`<Badge tone='success' dot>Active</Badge>`} title='Badges'>
                <Stack gap={3}>
                    {(['soft', 'solid', 'outline'] as const).map((variant) => (
                        <Inline gap={2}>
                            {TONES.map((tone) => (
                                <Badge tone={tone} variant={variant}>
                                    {tone}
                                </Badge>
                            ))}
                            <Badge dot tone='success' variant={variant}>
                                Online
                            </Badge>
                        </Inline>
                    ))}
                </Stack>
            </Specimen>
            <Specimen
                code={`<Progress label='Uploading' showValue value={$s.$upload} />`}
                models={{upload: () => $s.upload}}
                title='Progress and spinners'
            >
                <Stack gap={4}>
                    <Progress label='Uploading report.pdf' showValue value={$s.$upload} />
                    <FieldSlider label='Drive the bar' model={$s.$upload} />
                    <Progress label='Waiting for the server' tone='info' />
                    <Inline gap={3}>
                        <Spinner size='sm' />
                        <Spinner />
                        <Spinner size='lg' />
                    </Inline>
                </Stack>
            </Specimen>
            <Specimen code={`<Alert title='Could not save' tone='danger'>…</Alert>`} title='Alerts'>
                <Stack gap={3}>
                    <Alert title='Heads up' tone='info'>
                        The import runs nightly; changes appear the next morning.
                    </Alert>
                    <Alert tone='success'>Saved. Everyone sees it now.</Alert>
                    <Alert title='Unverified' tone='warning'>
                        This address has not been confirmed yet.
                    </Alert>
                    <Alert ondismiss={() => {}} title='Could not save' tone='danger'>
                        The server refused the change: the record was edited by someone else.
                    </Alert>
                </Stack>
            </Specimen>
            <Specimen
                code={`const toasts = signal<Toast[]>([])\n<Toaster model={toasts} />\ntoast(toasts, {message: 'Saved', tone: 'success'})`}
                models={{toasts: () => toasts.value.length}}
                subtitle='Transient: toast(model, {…}) adds one, and it removes itself.'
                title='Toasts'
            >
                <Inline gap={2}>
                    {(['info', 'success', 'warning', 'danger'] as const).map((tone) => (
                        <Button
                            onclick={() =>
                                toast(toasts, {
                                    message: `A ${tone} toast, gone in five seconds.`,
                                    title: tone[0]!.toUpperCase() + tone.slice(1),
                                    tone,
                                })
                            }
                        >
                            {tone}
                        </Button>
                    ))}
                </Inline>
            </Specimen>
        </Stack>
    )
}

// ── Forms ────────────────────────────────────────────────────────────────────

function forms(): Children {
    return (
        <Stack gap={5}>
            <Specimen
                code={`<FieldText label='Name' model={$s.$name} />`}
                models={{email: () => $s.email, name: () => $s.name, search: () => $s.search}}
                subtitle='The model is the signal: typing writes it, writing it updates the box.'
                title='Text'
            >
                <Grid gap={4} min='15rem'>
                    <FieldText autocomplete='name' label='Name' model={$s.$name} />
                    <FieldText label='Email' model={$s.$email} type='email' validation={$demo.fields.email} />
                    <FieldText
                        label='Password'
                        model={$s.$password}
                        type='password'
                        reveal={{hide: 'Hide password', show: 'Show password'}}
                        help='At least 10 characters'
                    />
                    <FieldText
                        label='Search'
                        model={$s.$search}
                        placeholder='Search…'
                        prefix={<Icon name='search' />}
                        type='search'
                    />
                    <FieldText disabled label='Disabled' model={$s.$name} />
                    <FieldText error='This name is taken' label='With an error' model={$s.$name} />
                </Grid>
            </Specimen>
            <Specimen models={{bio: () => $s.bio}} title='Textarea'>
                <FieldTextarea autosize label='Bio' maxlength={160} model={$s.$bio} />
            </Specimen>
            <Specimen
                models={{quantity: () => $s.quantity}}
                subtitle='A number or null; steps and typed values are clamped to min and max.'
                title='Number'
            >
                <Grid gap={4} min='14rem'>
                    <FieldNumber label='Quantity' max={10} min={0} model={$s.$quantity} />
                    <FieldNumber label='Weight' model={$s.$quantity} plain step={0.5} unit='kg' />
                </Grid>
            </Specimen>
            <Specimen
                models={{newsletter: () => $s.newsletter, notifications: () => $s.notifications, terms: () => $s.terms}}
                subtitle='A checkbox selects; a switch applies a setting at once.'
                title='Checkbox and switch'
            >
                <Stack gap={3}>
                    <FieldCheckbox label='Send me the newsletter' model={$s.$newsletter} />
                    <FieldCheckbox label='I accept the terms' model={$s.$terms} validation={$demo.fields.terms} />
                    <FieldSwitch help='Push and email' label='Notifications' model={$s.$notifications} />
                </Stack>
            </Specimen>
            <Specimen models={{plan: () => $s.plan, role: () => $s.role, size: () => $s.size}} title='Choices'>
                <Grid gap={4} min='15rem'>
                    <FieldSelect
                        label='Plan'
                        model={$s.$plan}
                        options={[
                            {label: 'Monthly', value: 'monthly'},
                            {label: 'Yearly', value: 'yearly'},
                            {disabled: true, label: 'Lifetime (sold out)', value: 'lifetime'},
                        ]}
                        placeholder='Choose a plan…'
                    />
                    <FieldRadio label='Role' model={$s.$role} options={['admin', 'editor', 'viewer']} />
                    <FieldSegmented label='Size' model={$s.$size} options={['sm', 'md', 'lg']} />
                </Grid>
            </Specimen>
            <Specimen models={{opacity: () => $s.opacity, volume: () => $s.volume}} title='Slider'>
                <Grid gap={4} min='15rem'>
                    <FieldSlider label='Volume' model={$s.$volume} />
                    <FieldSlider
                        format={(v) => `${Math.round(v * 100)}%`}
                        label='Opacity'
                        max={1}
                        model={$s.$opacity}
                        step={0.05}
                    />
                </Grid>
            </Specimen>
            <Specimen models={{cases: () => cases.value}} title='Range slider'>
                <FieldRangeSlider format={(v) => `${v} cs`} label='Cases in stock' max={600} min={0} model={cases} step={10} />
            </Specimen>
            <Specimen models={{tags: () => tags.value}} title='Tags'>
                <FieldTags
                    label='Topics'
                    model={tags}
                    placeholder='Add a topic'
                    suggestions={['components', 'routing', 'signals', 'ssr', 'state']}
                />
            </Specimen>
            <Rules
                do={[
                    'Label every field; a placeholder is an example, not a label.',
                    'Show an error once the field is left or the form submitted, not at the first keystroke.',
                    'Say what is wrong and how to fix it: “At least 10 characters”.',
                ]}
                dont={['Use a switch for something that only takes effect on Save.', 'Mark optional fields with *.']}
            />
        </Stack>
    )
}

// ── Navigation ───────────────────────────────────────────────────────────────

function navigation(): Children {
    return (
        <Stack gap={5}>
            <Specimen
                code={`<Tabs model={$s.$tab} tabs={[{content: () => …, key: 'overview', label: 'Overview'}]} />`}
                models={{pillTab: () => $s.pillTab, tab: () => $s.tab}}
                subtitle='The model is the active key. Arrow keys, Home and End move between tabs.'
                title='Tabs'
            >
                <Stack gap={4}>
                    <Tabs
                        model={$s.$tab}
                        tabs={[
                            {content: () => <p>Who you are and what you work on.</p>, key: 'overview', label: 'Overview'},
                            {
                                badge: 12,
                                content: () => <p>Twelve documents, three in review.</p>,
                                key: 'documents',
                                label: 'Documents',
                            },
                            {content: () => <p>Notifications, privacy and your account.</p>, key: 'settings', label: 'Settings'},
                            {disabled: true, key: 'billing', label: 'Billing'},
                        ]}
                    />
                    <Tabs
                        model={$s.$pillTab}
                        tabs={[
                            {key: 'all', label: 'All'},
                            {badge: 3, key: 'mine', label: 'Mine'},
                            {key: 'shared', label: 'Shared'},
                        ]}
                        variant='pill'
                    />
                </Stack>
            </Specimen>
            <Specimen
                code={`<Menu items={[{icon: 'edit', label: 'Rename', onselect: rename}, 'separator', {label: 'Delete', tone: 'danger'}]} trigger={<Button>Actions</Button>} />`}
                models={{menuOpen: () => $s.menuOpen}}
                subtitle='A popover menu: arrow keys move, Enter runs, Escape returns to the trigger.'
                title='Menu'
            >
                <Inline gap={3}>
                    <Menu
                        items={[
                            {icon: 'edit', label: 'Rename', onselect: () => toast(toasts, {message: 'Rename', tone: 'info'})},
                            {
                                icon: 'copy',
                                label: 'Duplicate',
                                onselect: () => toast(toasts, {message: 'Duplicate', tone: 'info'}),
                            },
                            {description: 'Only as a PDF for now', icon: 'download', label: 'Export'},
                            {disabled: true, icon: 'file', label: 'Archive'},
                            'separator',
                            {
                                icon: 'trash',
                                label: 'Delete',
                                onselect: () => toast(toasts, {message: 'Deleted', tone: 'danger'}),
                                tone: 'danger',
                            },
                        ]}
                        label='Actions'
                        model={$s.$menuOpen}
                        trigger={<Button icon='more'>Actions</Button>}
                    />
                    <Menu
                        items={[{label: 'Profile'}, {label: 'Settings'}, 'separator', {label: 'Sign out'}]}
                        placement='bottom-end'
                        trigger={<Button aria-label='Account' icon='user' iconOnly variant='ghost' />}
                    />
                </Inline>
            </Specimen>
            <Specimen
                code={`<div oncontextmenu={(event) => { event.preventDefault(); point.value = {x: event.clientX, y: event.clientY} }} />
<ContextMenu items={[…]} model={point} />`}
                models={{menuPoint: () => menuPoint.value}}
                subtitle='The same menu at the pointer, for a right-click. Offer its actions elsewhere too: touch has no right-click.'
                title='Context menu'
            >
                <Card>
                    <div
                        oncontextmenu={(event: MouseEvent) => {
                            event.preventDefault()
                            menuPoint.value = {x: event.clientX, y: event.clientY}
                        }}
                    >
                        Right-click here
                    </div>
                </Card>
                <ContextMenu
                    items={[
                        {icon: 'edit', label: 'Rename'},
                        {icon: 'copy', label: 'Duplicate'},
                        'separator',
                        {icon: 'trash', label: 'Delete', tone: 'danger'},
                    ]}
                    label='Actions'
                    model={menuPoint}
                />
            </Specimen>
            <Specimen
                code={`<Stepper clickable model={$s.$step} steps={[{key: 'account', label: 'Account'}, …]} />`}
                models={{step: () => $s.step}}
                subtitle='Where a multi-step flow is. Completed steps can be revisited with `clickable`.'
                title='Stepper'
            >
                <Stack gap={5}>
                    <Stepper
                        clickable
                        model={$s.$step}
                        steps={[
                            {key: 'account', label: 'Account'},
                            {description: 'Where we deliver', key: 'address', label: 'Address'},
                            {key: 'payment', label: 'Payment'},
                            {key: 'review', label: 'Review'},
                        ]}
                    />
                    <Inline gap={2}>
                        {['account', 'address', 'payment', 'review'].map((step) => (
                            <Button
                                onclick={() => {
                                    $s.step = step
                                }}
                                pressed={$s.step === step}
                                size='sm'
                            >
                                {step}
                            </Button>
                        ))}
                    </Inline>
                </Stack>
            </Specimen>
            <Specimen
                code={`<Pagination model={$s.$page} pages={20} />`}
                models={{page: () => $s.page}}
                subtitle='The model is the 1-based page; the number of buttons stays the same while paging.'
                title='Pagination'
            >
                <Stack gap={3}>
                    <Pagination model={$s.$page} pages={20} />
                    <Pagination model={$s.$page} pages={20} size='sm' />
                </Stack>
            </Specimen>
            <Specimen
                code={`<Breadcrumbs items={[{href: '/', label: 'Home'}, …, {label: 'Edit'}]} max={4} />`}
                subtitle='The last item is the current page; a long trail collapses its middle.'
                title='Breadcrumbs'
            >
                <Stack gap={3}>
                    <Breadcrumbs
                        items={[{href: '#', label: 'Home'}, {href: '#', label: 'Documents'}, {label: 'Annual report'}]}
                    />
                    <Breadcrumbs
                        items={[
                            {href: '#', label: 'Home'},
                            {href: '#', label: 'Workspace'},
                            {href: '#', label: 'Projects'},
                            {href: '#', label: '2026'},
                            {href: '#', label: 'Design system'},
                            {label: 'Edit'},
                        ]}
                        max={4}
                    />
                </Stack>
            </Specimen>
        </Stack>
    )
}

// ── Overlays ─────────────────────────────────────────────────────────────────

function overlays(): Children {
    return (
        <Stack gap={5}>
            <Specimen
                code={`<Dialog footer={…} model={$s.$dialog} title='Edit profile'>…</Dialog>`}
                models={{confirm: () => $s.confirm, dialog: () => $s.dialog}}
                subtitle='A native modal dialog: Escape, the backdrop and ✕ write false. A sheet on phones.'
                title='Dialog'
            >
                <Inline gap={2}>
                    <Button
                        onclick={() => {
                            $s.dialog = true
                        }}
                        tone='brand'
                        variant='solid'
                    >
                        Edit profile
                    </Button>
                    <Button
                        onclick={() => {
                            $s.confirm = true
                        }}
                        tone='danger'
                        variant='soft'
                    >
                        Delete account…
                    </Button>
                </Inline>
                <Dialog
                    footer={[
                        <Button
                            onclick={() => {
                                $s.dialog = false
                            }}
                            variant='ghost'
                        >
                            Cancel
                        </Button>,
                        <Button
                            onclick={() => {
                                $s.dialog = false
                                toast(toasts, {message: 'Profile saved', tone: 'success'})
                            }}
                            tone='brand'
                            variant='solid'
                        >
                            Save
                        </Button>,
                    ]}
                    model={$s.$dialog}
                    title='Edit profile'
                >
                    <Stack gap={4}>
                        <FieldText label='Name' model={$s.$name} />
                        <FieldTextarea autosize label='Bio' maxlength={160} model={$s.$bio} />
                    </Stack>
                </Dialog>
                <Dialog
                    footer={[
                        <Button
                            onclick={() => {
                                $s.confirm = false
                            }}
                            variant='ghost'
                        >
                            Keep it
                        </Button>,
                        <Button
                            onclick={() => {
                                $s.confirm = false
                            }}
                            tone='danger'
                            variant='solid'
                        >
                            Delete
                        </Button>,
                    ]}
                    modal
                    model={$s.$confirm}
                    size='sm'
                    title='Delete account?'
                >
                    This can’t be undone. (A <code>modal</code> dialog: Escape and the backdrop don’t close it.)
                </Dialog>
            </Specimen>
            <Specimen
                code={`<Popover model={$s.$popover} trigger={<Button>Filters</Button>}>…</Popover>`}
                models={{popover: () => $s.popover}}
                subtitle='A panel beside its trigger, in the top layer; a click outside or Escape closes it.'
                title='Popover'
            >
                <Popover label='Filters' model={$s.$popover} trigger={<Button icon='filter'>Filters</Button>}>
                    <Stack gap={3}>
                        <FieldCheckbox label='Only active' model={$s.$newsletter} />
                        <FieldSelect label='Role' model={$s.$role} options={['admin', 'editor', 'viewer']} />
                        <Inline justify='end'>
                            <Button
                                onclick={() => {
                                    $s.popover = false
                                }}
                                size='sm'
                                tone='brand'
                                variant='solid'
                            >
                                Apply
                            </Button>
                        </Inline>
                    </Stack>
                </Popover>
            </Specimen>
            <Specimen
                code={`<Tooltip content='Copy to clipboard'><Button icon='copy' iconOnly … /></Tooltip>`}
                subtitle='Hover or focus. A phrase, never a link or a button: a tooltip cannot be reached.'
                title='Tooltip'
            >
                <Inline gap={3}>
                    <Tooltip content='Copy to clipboard'>
                        <Button aria-label='Copy' icon='copy' iconOnly variant='ghost' />
                    </Tooltip>
                    <Tooltip content='Shown below' placement='bottom'>
                        <Button>Below</Button>
                    </Tooltip>
                    <Tooltip content='On the right' placement='right'>
                        <Button>Right</Button>
                    </Tooltip>
                </Inline>
            </Specimen>
        </Stack>
    )
}

// ── Data ─────────────────────────────────────────────────────────────────────

const ROLE_TONE = {admin: 'brand', editor: 'info', viewer: 'neutral'} as const

const columns: Column<Account>[] = [
    {cell: (a) => <strong>{a.name}</strong>, key: 'name', label: 'Name', sortable: true},
    {cell: (a) => <Badge tone={ROLE_TONE[a.role]}>{a.role}</Badge>, key: 'role', label: 'Role', sortable: true},
    {align: 'end', key: 'edits', label: 'Edits', sortable: true},
    {
        cell: (a) => (
            <Badge dot tone={a.active ? 'success' : 'neutral'}>
                {a.active ? 'Active' : 'Away'}
            </Badge>
        ),
        key: 'active',
        label: 'Status',
    },
]

function sortedAccounts(): Account[] {
    const by = sort.value
    if (!by) return accounts
    const dir = by.dir === 'asc' ? 1 : -1
    return accounts.toSorted((a, b) => {
        const x = a[by.key as keyof Account]
        const y = b[by.key as keyof Account]
        return (x < y ? -1 : x > y ? 1 : 0) * dir
    })
}

function data(): Children {
    return (
        <Stack gap={5}>
            <Specimen
                code={`<Table columns={columns} rowKey={(a) => a.id} rows={sorted()} sort={sort} />`}
                models={{sort: () => sort.value}}
                subtitle='The sort is a model; sorting the rows is the app’s.'
                title='Table'
            >
                <Table<Account> columns={columns} rowKey={(a) => a.id} rows={sortedAccounts()} sort={sort} />
            </Specimen>
            <Specimen subtitle='Sections of aligned fields, and the bar that saves them.' title='Form'>
                <Form>
                    <FormSection subtitle='Shown on every invoice.' title='Address'>
                        <FieldText label='Street' model={$s.$name} />
                        <FieldText label='Email' model={$s.$email} />
                        <FormRow>
                            <FieldNumber label='Retries' model={$s.$quantity} />
                            <FieldSwitch label='Autosave' model={$s.$autosave} />
                        </FormRow>
                    </FormSection>
                    <FormActions>
                        <Button>Cancel</Button>
                        <Button tone='brand' type='submit' variant='solid'>
                            Save
                        </Button>
                    </FormActions>
                </Form>
            </Specimen>
            <Specimen title='Card'>
                <Grid gap={4} min='16rem'>
                    <Card subtitle='Resting content on the card surface.' title='A card'>
                        Cards hold one subject. Their elevation is the card surface and the first shadow.
                    </Card>
                    <Card
                        actions={<Badge tone='brand'>New</Badge>}
                        footer={[
                            <Button variant='ghost'>Later</Button>,
                            <Button tone='brand' variant='solid'>
                                Open
                            </Button>,
                        ]}
                        title='With actions and a footer'
                    >
                        The footer sits on the raised surface.
                    </Card>
                </Grid>
            </Specimen>
            <Specimen models={{advanced: () => $s.advanced, faq: () => $s.faq}} title='Collapse'>
                <Collapse actions={<Badge tone='warning'>Experimental</Badge>} model={$s.$advanced} title='Advanced settings'>
                    <Stack gap={3}>
                        <FieldSwitch label='Autosave' model={$s.$autosave} />
                        <FieldNumber label='Retries' max={10} min={0} model={$s.$quantity} />
                    </Stack>
                </Collapse>
                <Collapse model={$s.$faq} title='Why a model and not the DOM’s open state?'>
                    Because then the app can open it — a link, a shortcut, an error that points into it — by writing one signal.
                </Collapse>
            </Specimen>
        </Stack>
    )
}

// ── Layout ───────────────────────────────────────────────────────────────────

const FRAMES = {desktop: '100%', phone: '390px', tablet: '820px'} as const

function layout(): Children {
    return (
        <Stack gap={5}>
            <Specimen
                code={`<Stack gap={4}>…</Stack>\n<Inline gap={2} justify='between'>…</Inline>\n<Grid min='14rem'>…</Grid>`}
                subtitle='Spacing belongs to the container: a component never carries an outer margin.'
                title='Stack, Inline, Grid'
            >
                <Stack gap={4}>
                    <Inline gap={2} justify='between'>
                        <Badge>Inline</Badge>
                        <Inline gap={2}>
                            <Button size='sm'>One</Button>
                            <Button size='sm'>Two</Button>
                        </Inline>
                    </Inline>
                    <Grid gap={3} min='10rem'>
                        {[1, 2, 3, 4, 5, 6].map((n) => (
                            <div class='guide-box'>Grid cell {n}</div>
                        ))}
                    </Grid>
                </Stack>
            </Specimen>
            <Specimen
                code={`<Shell nav={…} header={…} context={…} contextOpen={contextOpen} navOpen={navOpen}>main</Shell>`}
                models={{contextOpen: () => shell.contextOpen.value, navOpen: () => shell.navOpen.value}}
                subtitle='Nav left, main in the middle, context right. It answers to its own width: switch the frame.'
                title='Shell'
            >
                <Stack gap={3}>
                    <FieldSegmented
                        model={$s.$frame}
                        options={[
                            {label: 'Phone · 390', value: 'phone'},
                            {label: 'Tablet · 820', value: 'tablet'},
                            {label: 'Card width', value: 'desktop'},
                        ]}
                        size='sm'
                    />
                    <div class='guide-shell-frame' style={`width: ${FRAMES[$s.frame as keyof typeof FRAMES]}`}>
                        <ShellDemo />
                    </div>
                </Stack>
            </Specimen>
        </Stack>
    )
}

// ── Patterns ─────────────────────────────────────────────────────────────────

class SignupForm extends MithrilComponent {
    view(): Children {
        return (
            <form
                onsubmit={(event: SubmitEvent) => {
                    event.preventDefault()
                    if ($v.validate()) {
                        toast(toasts, {message: `Welcome, ${$signup.username}.`, title: 'Account created', tone: 'success'})
                    }
                }}
            >
                <Stack gap={5}>
                    <Grid gap={4} min='15rem'>
                        <FieldText
                            autocomplete='username'
                            label='Username'
                            model={$signup.$username}
                            validation={$v.fields.username}
                        />
                        <FieldText
                            autocomplete='email'
                            label='Email'
                            model={$signup.$email}
                            type='email'
                            validation={$v.fields.email}
                        />
                        <FieldText
                            autocomplete='new-password'
                            help='10 or more, letters and digits'
                            label='Password'
                            model={$signup.$password}
                            type='password'
                            validation={$v.fields.password}
                        />
                        <FieldText
                            autocomplete='new-password'
                            label='Repeat password'
                            model={$signup.$confirm}
                            type='password'
                            validation={$v.fields.confirm}
                        />
                        <FieldText
                            help='Optional'
                            label='Website'
                            model={$signup.$website}
                            placeholder='https://'
                            type='url'
                            validation={$v.fields.website}
                        />
                        <FieldNumber label='Age' min={0} model={$signup.$age} plain validation={$v.fields.age} />
                        <FieldText
                            help='Optional'
                            label='Postcode'
                            model={$signup.$postcode}
                            placeholder='9711 AB'
                            validation={$v.fields.postcode}
                        />
                        <FieldSelect
                            label='Plan'
                            model={$signup.$plan}
                            options={['Free', 'Team', 'Enterprise']}
                            placeholder='Choose a plan…'
                            validation={$v.fields.plan}
                        />
                    </Grid>
                    <FieldTags
                        label='Interests'
                        model={interests}
                        placeholder='Add one to five'
                        suggestions={['design', 'performance', 'routing', 'state', 'testing']}
                        validation={$v.fields.interests}
                    />
                    <FieldCheckbox label='I accept the terms' model={$signup.$terms} validation={$v.fields.terms} />
                    <Inline gap={2}>
                        <Button disabled={!$v.valid} tone='brand' type='submit' variant='solid'>
                            Create account
                        </Button>
                        <Button
                            onclick={() => {
                                $v.validate()
                            }}
                        >
                            Check everything
                        </Button>
                        <Button
                            onclick={() => {
                                $v.reset()
                            }}
                            variant='ghost'
                        >
                            Hide errors
                        </Button>
                        {$v.valid ? (
                            <Badge dot tone='success'>
                                Ready to submit
                            </Badge>
                        ) : (
                            <Badge dot tone='warning'>
                                {Object.values($v.errors).filter(Boolean).length} to fix
                            </Badge>
                        )}
                    </Inline>
                </Stack>
            </form>
        )
    }
}

function patterns(): Children {
    return (
        <Stack gap={5}>
            <Specimen
                code={`
const $v = validations({
    email: validation($signup.$email, [required, email]),
    confirm: validation($signup.$confirm).required().matches($signup.$password),
})

<FieldText model={$signup.$email} validation={$v.fields.email} />
<Button disabled={!$v.valid}>Create account</Button>
$v.validate()   // every error at once, as a submit does`}
                models={{'$v.valid': () => $v.valid}}
                subtitle='Each field takes its validation; $v answers for the whole form.'
                title='A form with validation'
            >
                <SignupForm />
            </Specimen>
        </Stack>
    )
}

export const COMPONENTS: GuidePage[] = [
    {
        icon: 'square',
        intro: 'Actions, from the one main action to a link in a sentence.',
        slug: 'buttons',
        title: 'Buttons',
        view: buttons,
    },
    {icon: 'info', intro: 'Badges, progress, alerts and toasts.', slug: 'status', title: 'Status and feedback', view: status},
    {
        icon: 'form',
        intro: 'Every field binds one model, and shares label, help and error.',
        slug: 'forms',
        title: 'Form fields',
        view: forms,
    },
    {
        icon: 'navigation',
        intro: 'Tabs, menus, steps, pages and trails.',
        slug: 'navigation',
        title: 'Navigation',
        view: navigation,
    },
    {
        icon: 'layers',
        intro: 'Dialogs, popovers and tooltips, all in the top layer.',
        slug: 'overlays',
        title: 'Overlays',
        view: overlays,
    },
    {icon: 'table', intro: 'Tables, cards and collapsible sections.', slug: 'data', title: 'Data display', view: data},
]

export const LAYOUT: GuidePage[] = [
    {icon: 'layout', intro: 'Primitives for spacing, and the application frame.', slug: 'layout', title: 'Layout', view: layout},
    {
        icon: 'check-square',
        intro: 'How the components work together.',
        slug: 'patterns',
        title: 'Forms and validation',
        view: patterns,
    },
]
