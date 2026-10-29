/**
 * Model validation: `import {validation, validations, required, email} from '@bitstillery/mithril/validation'`.
 *
 * `validation(model, rules)` holds the rules for one model and chains more; `validations({...})`
 * gathers a form's into one object that can be checked as a whole. The component library's fields
 * take one as their `validation` prop. Nothing here depends on the DOM, so a server can run the same
 * rules on what it receives.
 */
export {Validation, validation, validations} from './validation'
export type {Source, ValidationGroup, ValidationGroupMembers} from './validation'
export {
    check,
    email,
    integer,
    isEmpty,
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
} from './rules'
export type {Rule} from './rules'
