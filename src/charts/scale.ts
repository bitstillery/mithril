export interface Scale {
    max: number
    min: number
    /** From low to high; the first and last are the bounds. */
    ticks: number[]
}

/** The step of 1, 2, 2.5 or 5 times a power of ten that is at least `rough`. */
function niceStep(rough: number): number {
    const power = 10 ** Math.floor(Math.log10(rough))
    const fraction = [1, 2, 2.5, 5, 10].find((candidate) => candidate >= rough / power - 1e-9) ?? 10
    return fraction * power
}

/**
 * A scale with round ticks around the values.
 *
 * @param fromZero - Whether zero is on it whatever the values: the length of a bar only means something from there.
 */
export function niceScale(values: readonly number[], fromZero = true, count = 4): Scale {
    let min = values.length > 0 ? Math.min(...values) : 0
    let max = values.length > 0 ? Math.max(...values) : 0
    if (fromZero) {
        min = Math.min(min, 0)
        max = Math.max(max, 0)
    }
    if (min === max) {
        // One value has no range to divide; half of it on either side keeps it off the edges.
        const margin = Math.abs(max) / 2 || 1
        min = fromZero ? min : min - margin
        max += margin
    }
    const step = niceStep((max - min) / count)
    const first = Math.floor(min / step + 1e-9)
    const last = Math.ceil(max / step - 1e-9)
    // Multiplied rather than added up, and rounded, so that 0.1 steps don't end at 0.30000000000000004.
    const ticks = Array.from({length: last - first + 1}, (_, index) => Number(((first + index) * step).toPrecision(12)))
    return {max: ticks[ticks.length - 1]!, min: ticks[0]!, ticks}
}

/** Where a value is on the scale, as a percentage. */
export function position(scale: Scale, value: number): number {
    return ((value - scale.min) / (scale.max - scale.min)) * 100
}
