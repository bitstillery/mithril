/**
 * The component library: `import {FieldText, Button} from '@bitstillery/mithril/components'`, and the
 * stylesheet from `@bitstillery/mithril/components.css`.
 *
 * Every component that holds state takes it as `model`, a signal (`state.$key` or `signal(…)`): the
 * view reads it and input writes it, so the component and the rest of the app can never disagree.
 */
export {Field, FieldComponent, cx, field, normalizeOptions, uid} from './core'
export type {BaseAttrs, FieldAttrs, FieldLayout, Model, NormalizedOption, Option} from './core'

export {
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
} from './fields'
export type {
    FieldCheckboxAttrs,
    FieldChoiceAttrs,
    FieldNumberAttrs,
    FieldRadioAttrs,
    FieldSelectAttrs,
    FieldSliderAttrs,
    FieldTagsAttrs,
    FieldTextAttrs,
    FieldTextareaAttrs,
} from './fields'

export {
    Alert,
    Badge,
    Button,
    ButtonGroup,
    Card,
    CloseButton,
    Collapse,
    Dialog,
    Progress,
    Spinner,
    Table,
    Tabs,
    ThemeSwitch,
    Toaster,
    applyTheme,
    dismissToast,
    storedTheme,
    toast,
} from './elements'
export type {
    AlertAttrs,
    BadgeAttrs,
    ButtonAttrs,
    CardAttrs,
    CollapseAttrs,
    Column,
    DialogAttrs,
    ProgressAttrs,
    Size,
    TabItem,
    TableAttrs,
    TableSort,
    TabsAttrs,
    Theme,
    Toast,
    Tone,
} from './elements'

export {NavGroup, NavItem, Shell, ShellMenuButton} from './shell'
export type {NavGroupAttrs, NavItemAttrs, ShellAttrs} from './shell'
