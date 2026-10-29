import m, {MithrilComponent, signal, state} from '../../src/index'
import {
    Badge,
    Button,
    FieldSelect,
    FieldSwitch,
    FieldText,
    FieldTextarea,
    NavGroup,
    NavItem,
    Shell,
    ShellMenuButton,
    toast,
} from '../../src/components'
import {email, required, validation, validations} from '../../src/validation'
import {accounts, toasts} from './state'

import type {Children} from '../../src/render/vnode'
import type {Account, Role} from './state'

/*
 * A Slack-shaped admin app in the Shell: channels and people in the nav, a list in the main column, and
 * the selected row's form in the context panel. Every panel's state is a signal, so the specimen's
 * width switch, the menu button and the rows all drive the same layout.
 */

const CHANNELS = [
    {id: 'general', unread: 0},
    {id: 'buildings', unread: 4},
    {id: 'pipelines', unread: 0},
    {id: 'releases', unread: 12},
]

export const shell = {
    navOpen: signal(false),
    contextOpen: signal(false),
    navWidth: signal(250),
    contextWidth: signal(380),
    channelsOpen: signal(true),
    peopleOpen: signal(true),
    channel: signal('buildings'),
    selected: signal<Account | null>(null),
}

/** The context panel's form: a draft of the selected account, so Cancel leaves the row as it was. */
const draft = state({name: '', email: '', role: 'player' as Role, active: true, note: ''}, 'sandbox.shell.draft')
const $v = validations({
    name: validation(draft.$name, [required]).minLength(2),
    email: validation(draft.$email, [required, email]),
})

function select(account: Account): void {
    shell.selected.value = account
    Object.assign(draft, {
        name: account.name,
        email: `${account.name.split(' ')[0]!.toLowerCase()}@example.org`,
        role: account.role,
        active: account.active,
        note: '',
    })
    $v.$reset()
    shell.contextOpen.value = true
}

const ROLE_TONE = {admin: 'accent', builder: 'info', player: 'neutral'} as const

export class ShellDemo extends MithrilComponent {
    view(): Children {
        const selected = shell.selected.value
        return (
            <Shell
                navOpen={shell.navOpen}
                contextOpen={shell.contextOpen}
                navWidth={shell.navWidth}
                contextWidth={shell.contextWidth}
                navHeader={
                    <>
                        <span class='demo-logo' />
                        Workspace
                    </>
                }
                navFooter={
                    <>
                        <span class='demo-avatar'>AL</span>
                        <span style='flex: 1'>Ada Lovelace</span>
                        <Badge tone='success' dot>
                            On
                        </Badge>
                    </>
                }
                nav={[
                    <NavGroup
                        title='Channels'
                        model={shell.channelsOpen}
                        actions={<Button size='sm' variant='ghost' iconOnly icon='+' aria-label='Add channel' />}
                    >
                        {CHANNELS.map((channel) => (
                            <NavItem
                                icon='#'
                                active={shell.channel.value === channel.id}
                                badge={channel.unread || undefined}
                                onclick={() => {
                                    shell.channel.value = channel.id
                                }}
                            >
                                {channel.id}
                            </NavItem>
                        ))}
                    </NavGroup>,
                    <NavGroup title='People' model={shell.peopleOpen}>
                        {accounts.map((account) => (
                            <NavItem
                                icon={<span class='demo-dot' data-on={account.active ? '' : undefined} />}
                                muted={!account.active}
                                onclick={() => select(account)}
                            >
                                {account.name}
                            </NavItem>
                        ))}
                    </NavGroup>,
                ]}
                header={[
                    <ShellMenuButton model={shell.navOpen} />,
                    <h2># {shell.channel.value}</h2>,
                    <span style='flex: 1' />,
                    <Button
                        size='sm'
                        variant={shell.contextOpen.value ? 'primary' : 'secondary'}
                        onclick={() => {
                            if (!shell.selected.value) select(accounts[0]!)
                            else shell.contextOpen.value = !shell.contextOpen.value
                        }}
                    >
                        Details
                    </Button>,
                ]}
                footer={<div class='demo-composer'>Message #{shell.channel.value}</div>}
                contextTitle={selected ? selected.name : 'Details'}
                context={
                    selected ? (
                        <div class='specimen__stack'>
                            <FieldText model={draft.$name} validation={$v.name} label='Name' />
                            <FieldText model={draft.$email} validation={$v.email} type='email' label='Email' />
                            <FieldSelect<Role> model={draft.$role} label='Role' options={['admin', 'builder', 'player']} />
                            <FieldSwitch model={draft.$active} label='Active' help='A disabled account can’t sign in' />
                            <FieldTextarea model={draft.$note} label='Note' autosize placeholder='Only operators see this' />
                        </div>
                    ) : (
                        <p>Nothing selected.</p>
                    )
                }
                contextFooter={[
                    <Button
                        variant='ghost'
                        onclick={() => {
                            shell.contextOpen.value = false
                        }}
                    >
                        Cancel
                    </Button>,
                    <Button
                        variant='primary'
                        disabled={!$v.$valid}
                        onclick={() => {
                            if (!$v.$validate() || !selected) return
                            Object.assign(selected, {name: draft.name, role: draft.role, active: draft.active})
                            shell.contextOpen.value = false
                            toast(toasts, {tone: 'success', message: `${draft.name} saved`})
                        }}
                    >
                        Save
                    </Button>,
                ]}
            >
                <div class='demo-list'>
                    {accounts.map((account) => (
                        <button
                            type='button'
                            class='demo-row'
                            aria-current={selected?.id === account.id && shell.contextOpen.value ? 'true' : undefined}
                            onclick={() => select(account)}
                        >
                            <span class='demo-avatar'>
                                {account.name
                                    .split(' ')
                                    .map((part) => part[0])
                                    .join('')}
                            </span>
                            <span class='demo-row__text'>
                                <strong>{account.name}</strong>
                                <span>{account.builds} builds</span>
                            </span>
                            <Badge tone={ROLE_TONE[account.role]}>{account.role}</Badge>
                        </button>
                    ))}
                </div>
            </Shell>
        )
    }
}

/** The demo full-page, at `?shell`. */
export class ShellPage extends MithrilComponent {
    view(): Children {
        return (
            <div style='height: 100dvh'>
                <ShellDemo />
            </div>
        )
    }
}

// `?details` opens the first account's form and `?nav` the nav drawer on load, for screenshots.
const query = new URLSearchParams(location.search)
if (query.has('details')) select(accounts[0]!)
if (query.has('nav')) shell.navOpen.value = true
