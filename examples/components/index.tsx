import m from '../../src/index'
import {Toaster} from '../../src/components'

import {App} from './app'
import {ShellPage} from './shell_demo'
import {toasts} from './state'

// `?shell` shows the Shell demo as a whole page, the way an app would use it.
if (new URLSearchParams(location.search).has('shell')) {
    m.mount(document.getElementById('app')!, {view: () => [m(ShellPage), m(Toaster, {model: toasts})]})
} else {
    m.mount(document.getElementById('app')!, App)
}
