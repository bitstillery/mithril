/*
 * WCAG contrast of what the browser actually renders: a token is resolved on a probe element, so the
 * numbers follow the current theme, the brand seeds and any override the page applies.
 */

type Rgb = [number, number, number]

function oklchToSrgb(l: number, c: number, h: number): Rgb {
    const rad = (h * Math.PI) / 180
    const a = c * Math.cos(rad)
    const b = c * Math.sin(rad)
    const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
    const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
    const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
    const toGamma = (v: number) => {
        const x = Math.min(1, Math.max(0, v))
        return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055
    }
    return [
        toGamma(4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_),
        toGamma(-1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_),
        toGamma(-0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_),
    ]
}

/** Parses the serialisations browsers give a computed colour: `oklch()`, `rgb()`, `color(srgb …)`. */
export function parseColor(value: string): Rgb | null {
    const numbers = (value.match(/-?[\d.]+%?/g) ?? []).map((n) => (n.endsWith('%') ? parseFloat(n) / 100 : parseFloat(n)))
    if (value.startsWith('oklch(') && numbers.length >= 3) return oklchToSrgb(numbers[0]!, numbers[1]!, numbers[2]!)
    if (value.startsWith('rgb') && numbers.length >= 3) return [numbers[0]! / 255, numbers[1]! / 255, numbers[2]! / 255]
    if (value.startsWith('color(srgb') && numbers.length >= 3) return [numbers[0]!, numbers[1]!, numbers[2]!]
    return null
}

function luminance([r, g, b]: Rgb): number {
    const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

export function contrast(a: Rgb, b: Rgb): number {
    const [x, y] = [luminance(a), luminance(b)]
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

let probe: HTMLElement | null = null

/** The colour a token renders as, here and now. */
export function resolveToken(token: string): Rgb | null {
    if (typeof document === 'undefined') return null
    if (!probe) {
        probe = document.createElement('div')
        probe.style.display = 'none'
        document.body.append(probe)
    }
    probe.style.color = `var(${token})`
    return parseColor(getComputedStyle(probe).color)
}
