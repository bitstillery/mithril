/**
 * Screenshots a page of a running dev server in headless Chromium, over the DevTools protocol, so a
 * visual change can be checked without a browser window — including what only shows after a click or
 * a key press, such as a popover. Console errors and uncaught exceptions are printed.
 *
 *   bun scripts/shot.ts /design/colour --theme dark
 *   bun scripts/shot.ts /design/date --click '.m-date-toggle' --key ArrowRight --key PageDown
 *
 * Writes /tmp/shot/<path>[-<name>]-<theme>.png and prints the path.
 */
import {mkdir} from 'node:fs/promises'
import {parseArgs} from 'node:util'

const {positionals, values} = parseArgs({
    allowPositionals: true,
    options: {
        base: {default: 'http://localhost:3000', type: 'string'},
        /** CSS selectors to click, in order. */
        click: {multiple: true, type: 'string'},
        /** JavaScript to run in the page after the clicks. */
        eval: {type: 'string'},
        full: {default: false, type: 'boolean'},
        height: {default: '1000', type: 'string'},
        /** Keys to press after the clicks (`Enter`, `ArrowDown`, `a`…). */
        key: {multiple: true, type: 'string'},
        name: {type: 'string'},
        theme: {default: 'light', type: 'string'},
        /** Text to type into the focused element after the clicks. */
        type: {type: 'string'},
        width: {default: '1440', type: 'string'},
    },
})

const browser = ['chromium', 'chromium-browser', 'google-chrome'].find((name) => Bun.which(name))
if (!browser) throw new Error('No Chromium found on PATH')
await mkdir('/tmp/shot', {recursive: true})

const port = 9300 + Math.floor(Math.random() * 600)
const chrome = Bun.spawn(
    [
        browser,
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        `--remote-debugging-port=${port}`,
        `--user-data-dir=/tmp/shot/profile-${port}`,
        `--window-size=${values.width},${values.height}`,
        'about:blank',
    ],
    {stderr: 'ignore', stdout: 'ignore'},
)

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function target(): Promise<string> {
    for (let attempt = 0; attempt < 50; attempt++) {
        try {
            const list = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as Array<{
                type: string
                webSocketDebuggerUrl: string
            }>
            const page = list.find((t) => t.type === 'page')
            if (page) return page.webSocketDebuggerUrl
        } catch {
            // Not listening yet.
        }
        await sleep(100)
    }
    throw new Error('Chromium did not start')
}

const ws = new WebSocket(await target())
await new Promise((resolve) => ws.addEventListener('open', resolve, {once: true}))
let nextId = 0
const pending = new Map<number, (result: unknown) => void>()
ws.addEventListener('message', (event) => {
    const msg = JSON.parse(String(event.data)) as {
        id?: number
        method?: string
        params?: {
            exceptionDetails?: {exception?: {description?: string}; text?: string}
            type?: string
            args?: Array<{value?: unknown; description?: string}>
        }
        result?: unknown
    }
    if (msg.id != null) pending.get(msg.id)?.(msg.result)
    else if (msg.method === 'Runtime.exceptionThrown') {
        const details = msg.params?.exceptionDetails
        console.error('exception:', details?.exception?.description ?? details?.text)
    } else if (msg.method === 'Runtime.consoleAPICalled' && (msg.params?.type === 'error' || msg.params?.type === 'warning')) {
        console.error(`console.${msg.params.type}:`, msg.params.args?.map((a) => a.value ?? a.description).join(' '))
    }
})

function send<T = unknown>(method: string, params: object = {}): Promise<T> {
    const id = ++nextId
    ws.send(JSON.stringify({id, method, params}))
    return new Promise((resolve) => pending.set(id, resolve as (result: unknown) => void))
}

async function evaluate(expression: string): Promise<unknown> {
    const result = await send<{result?: {value?: unknown}}>('Runtime.evaluate', {
        awaitPromise: true,
        expression,
        returnByValue: true,
    })
    return result.result?.value
}

async function press(key: string): Promise<void> {
    const text = key.length === 1 ? key : key === 'Enter' ? '\r' : undefined
    const code = key.length === 1 ? `Key${key.toUpperCase()}` : key
    const keyCodes: Record<string, number> = {
        ArrowDown: 40,
        ArrowLeft: 37,
        ArrowRight: 39,
        ArrowUp: 38,
        Backspace: 8,
        End: 35,
        Enter: 13,
        Escape: 27,
        Home: 36,
        PageDown: 34,
        PageUp: 33,
        Tab: 9,
    }
    const base = {code, key, windowsVirtualKeyCode: keyCodes[key] ?? key.toUpperCase().charCodeAt(0)}
    await send('Input.dispatchKeyEvent', {...base, text, type: text ? 'keyDown' : 'rawKeyDown'})
    await send('Input.dispatchKeyEvent', {...base, type: 'keyUp'})
    await sleep(80)
}

await send('Runtime.enable')
await send('Page.enable')
// A headless page never has focus, and without it focus and focusin events don't fire.
await send('Emulation.setFocusEmulationEnabled', {enabled: true})

for (const path of positionals.length ? positionals : ['/design']) {
    const url = new URL(path, values.base)
    url.searchParams.set('theme', values.theme)
    await send('Page.navigate', {url: url.href})
    await evaluate(`new Promise((resolve) => {
        const ready = () => document.querySelector('#app')?.children.length && document.fonts.status === 'loaded'
        const check = () => (ready() ? resolve(true) : setTimeout(check, 50))
        check()
    })`)
    await sleep(300)

    for (const selector of values.click ?? []) {
        const box = (await evaluate(`(() => {
            const el = document.querySelector(${JSON.stringify(selector)})
            if (!el) return null
            el.scrollIntoView({block: 'center'})
            const r = el.getBoundingClientRect()
            return {x: r.x + r.width / 2, y: r.y + r.height / 2}
        })()`)) as {x: number; y: number} | null
        if (!box) {
            console.error(`click: nothing matches ${selector}`)
            continue
        }
        for (const type of ['mousePressed', 'mouseReleased']) {
            await send('Input.dispatchMouseEvent', {button: 'left', clickCount: 1, type, x: box.x, y: box.y})
        }
        await sleep(250)
    }
    if (values.type) await send('Input.insertText', {text: values.type})
    for (const key of values.key ?? []) await press(key)
    if (values.eval) console.log('eval:', JSON.stringify(await evaluate(values.eval)))
    await sleep(400)

    const shot = await send<{data: string}>('Page.captureScreenshot', {captureBeyondViewport: values.full, format: 'png'})
    const slug = path.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'index'
    const out = `/tmp/shot/${slug}${values.name ? `-${values.name}` : ''}-${values.theme}.png`
    await Bun.write(out, Buffer.from(shot.data, 'base64'))
    console.log(out)
}

ws.close()
chrome.kill()
