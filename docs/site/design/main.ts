import m, {MithrilComponent} from '../../../src/index'
import {Toaster} from '../../../src/components'

import {Guide} from './frame'
import {COMPONENTS, LAYOUT} from './pages/components'
import {DATA} from './pages/data'
import {FOUNDATIONS} from './pages/foundations'
import {PICKERS} from './pages/pickers'
import {toasts} from './state'

import type {Children} from '../../../src/render/vnode'
import type {GuideSection} from './frame'

const SECTIONS: GuideSection[] = [
    {pages: FOUNDATIONS, title: 'Foundations'},
    {pages: COMPONENTS, title: 'Components'},
    {pages: PICKERS, title: 'Pickers'},
    {pages: DATA, title: 'Data and navigation'},
    {pages: LAYOUT, title: 'Layout and patterns'},
]

class Page extends MithrilComponent {
    view(): Children {
        const slug = m.route.param('slug')
        return [m(Guide, {sections: SECTIONS, slug: typeof slug === 'string' ? slug : 'overview'}), m(Toaster, {model: toasts})]
    }
}

const root = document.getElementById('app')
if (root) {
    m.route.prefix = '/design'
    m.route(root, '/overview', {'/:slug': Page})
}
