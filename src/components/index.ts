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
    FieldRadioCards,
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
    FieldNumberLabels,
    FieldRadioAttrs,
    FieldRadioCardsAttrs,
    FieldSegmentedAttrs,
    FieldSelectAttrs,
    RadioCardOption,
    FieldSliderAttrs,
    FieldTagsAttrs,
    FieldTextAttrs,
    FieldTextareaAttrs,
} from './fields'

export {Form, FormActions, FormRow, FormSection} from './form'
export type {FormActionsAttrs, FormAttrs, FormRowAttrs, FormSectionAttrs} from './form'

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
    ButtonGroupAttrs,
    CardAttrs,
    CollapseAttrs,
    Column,
    DialogAttrs,
    ProgressAttrs,
    Size,
    SpinnerAttrs,
    TabItem,
    TableAttrs,
    TableSort,
    TabsAttrs,
    Theme,
    ThemeSwitchAttrs,
    Toast,
    ToasterAttrs,
    Tone,
} from './elements'

export {FieldDate, formatDate, parseDate} from './date'
export type {FieldDateAttrs, FieldDateLabels} from './date'

export {FieldUpload, formatBytes} from './upload'
export type {FieldUploadAttrs, FieldUploadLabels} from './upload'

export {FieldCurrency, formatAmount, parseAmount} from './currency'
export type {FieldCurrencyAttrs} from './currency'

export {Stepper} from './stepper'
export type {StepState, StepperAttrs, StepperStep} from './stepper'

export {Pagination} from './pagination'
export type {PaginationAttrs, PaginationLabels} from './pagination'

export {Breadcrumbs} from './breadcrumbs'
export type {BreadcrumbItem, BreadcrumbsAttrs} from './breadcrumbs'

export {FieldCombobox, FieldMultiSelect} from './combobox'
export type {ComboboxOption, ComboboxSharedAttrs, FieldComboboxAttrs, FieldMultiSelectAttrs} from './combobox'

export {Grid, Inline, Stack} from './layout'
export type {Gap, GridAttrs, InlineAttrs, StackAttrs} from './layout'

export {Icon, hasIcon, iconNames, registerIcons} from './icon'
export type {IconAttrs, IconDefinition} from './icon'

export {ContextMenu, Floating, Menu, Popover, Tooltip, place} from './popover'
export type {
    ContextMenuAttrs,
    FloatingOptions,
    MenuAction,
    MenuAttrs,
    MenuItem,
    Placement,
    PopoverAttrs,
    Side,
    TooltipAttrs,
} from './popover'

export {NavGroup, NavItem, Shell, ShellCollapseButton, ShellMenuButton, SidePanel} from './shell'
export type {
    NavGroupAttrs,
    NavItemAttrs,
    ShellAttrs,
    ShellCollapseButtonAttrs,
    ShellMenuButtonAttrs,
    SidePanelAttrs,
} from './shell'

export {Link, isCurrent, isExternal} from './link'
export type {LinkAttrs} from './link'

export {confirm} from './confirm'
export type {ConfirmOptions} from './confirm'

export {formatNumber, numberSeparators, parseNumber} from './number'
export type {NumberDigits, NumberSeparators} from './number'

export {
    FieldMonth,
    FieldTime,
    FieldWeek,
    formatMonth,
    isMonth,
    isTime,
    isWeek,
    isoWeek,
    parseMonth,
    parseWeek,
    weekStartDate,
    weeksInYear,
} from './time'
export type {FieldMonthAttrs, FieldPeriodAttrs, FieldTimeAttrs, FieldWeekAttrs, PeriodLabels} from './time'

export {FieldDateRange, FieldNumberRange, FieldRangeSlider} from './range'
export type {FieldDateRangeAttrs, FieldNumberRangeAttrs, FieldRangeSliderAttrs, Range, RangeLabels} from './range'

export {ColumnPicker, DataGrid, NO_SELECTION, isSelected, selectionCount} from './grid'
export type {ColumnPickerAttrs, DataGridAttrs, DataGridLabels, GridColumn, GridSelection, GridWindow, RowKey} from './grid'

export {FilterBar, isActive, withFilter} from './filters'
export type {
    BooleanFilter,
    CustomFilter,
    DateFilter,
    DateRangeFilter,
    FilterBarAttrs,
    FilterBarLabels,
    FilterDefinition,
    Filters,
    MultiFilter,
    NumberRangeFilter,
    SelectFilter,
    TextFilter,
} from './filters'
