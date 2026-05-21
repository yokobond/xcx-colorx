/**
 * ColorX color utility functions.
 * RGB↔HSV conversion wrappers and HSV-space median calculation.
 *
 * All public values use 0–100 scale for consistency with Scratch users.
 * Internal conversions handle scratch-editor's native scales:
 *   R/G/B: 0–255, H: 0–360, S/V: 0–1, A: 0–255
 */

import Color from '../../util/color';
import Cast from '../../util/cast';

// ─── Scale conversion helpers ───────────────────────────────────────

/**
 * Clamps a value between 0 and 100.
 * @param {number} val
 * @returns {number}
 */
export function clamp100 (val) {
    return Math.max(0, Math.min(100, val));
}

/**
 * Convert internal RGB (0–255) + A (0–255) to 0–100 scale for a given component.
 * @param {{r:number, g:number, b:number, a?:number}} rgb - internal RGB object
 * @param {string} component - 'R','G','B','H','S','V','A'
 * @returns {number} value in 0–100
 */
export function componentFromRgb (rgb, component) {
    switch (component) {
    case 'R': return Math.round(rgb.r / 255 * 100);
    case 'G': return Math.round(rgb.g / 255 * 100);
    case 'B': return Math.round(rgb.b / 255 * 100);
    case 'A': return Math.round((typeof rgb.a === 'number' ? rgb.a : 255) / 255 * 100);
    case 'H':
    case 'S':
    case 'V': {
        const hsv = Color.rgbToHsv(rgb);
        if (component === 'H') return Math.round(hsv.h / 360 * 100);
        if (component === 'S') return Math.round(hsv.s * 100);
        return Math.round(hsv.v * 100);
    }
    default: return 0;
    }
}

/**
 * Parses a Scratch color argument into an {r, g, b, a} object.
 * Supports #RRGGBBAA hex strings and standard Scratch numerical representation.
 * Explicitly preserves a=0 when given as a number, avoiding Scratch VM's a=255 fallback.
 * @param {*} value - Scratch color argument (Hex string or number)
 * @returns {{r:number, g:number, b:number, a:number}}
 */
export function parseScratchColor (value) {
    if (typeof value === 'string' && value.startsWith('#')) {
        // Custom support for #RRGGBBAA
        if (value.length === 9) {
            return {
                r: parseInt(value.slice(1, 3), 16),
                g: parseInt(value.slice(3, 5), 16),
                b: parseInt(value.slice(5, 7), 16),
                a: parseInt(value.slice(7, 9), 16)
            };
        }
        // Fallback to Scratch VM standard Hex parser
        const color = Color.hexToRgb(value);
        return color || {r: 0, g: 0, b: 0, a: 255};
    }
    
    // Parse as numerical ARGB representation
    const decimal = Cast.toNumber(value);
    const a = (decimal >> 24) & 0xFF;
    const r = (decimal >> 16) & 0xFF;
    const g = (decimal >> 8) & 0xFF;
    const b = decimal & 0xFF;
    
    // Maintain standard Scratch behavior for the pure '0' fallback,
    // otherwise preserve a=0 transparent cases.
    return {
        r, g, b, 
        a: (a === 0 && decimal === 0) ? 255 : a
    };
}

/**
 * Convert user-facing 0–100 RGB values to internal 0–255 RGB object.
 * @param {number} r100 - R in 0–100
 * @param {number} g100 - G in 0–100
 * @param {number} b100 - B in 0–100
 * @returns {{r:number, g:number, b:number}}
 */
export function rgb100ToInternal (r100, g100, b100) {
    return {
        r: Math.round(clamp100(r100) / 100 * 255),
        g: Math.round(clamp100(g100) / 100 * 255),
        b: Math.round(clamp100(b100) / 100 * 255)
    };
}

/**
 * Convert user-facing 0–100 HSV values to internal HSV object.
 * @param {number} h100 - H in 0–100
 * @param {number} s100 - S in 0–100
 * @param {number} v100 - V in 0–100
 * @returns {{h:number, s:number, v:number}}
 */
export function hsv100ToInternal (h100, s100, v100) {
    return {
        h: clamp100(h100) / 100 * 360,
        s: clamp100(s100) / 100,
        v: clamp100(v100) / 100
    };
}

// ─── Median calculation ─────────────────────────────────────────────

/**
 * Linear median for non-circular values (S, V).
 * @param {number[]} arr - values to compute median of (will be sorted in-place)
 * @returns {number} median value
 */
export function linearMedian (arr) {
    if (arr.length === 0) return 0;
    arr.sort((a, b) => a - b);
    const mid = Math.floor(arr.length / 2);
    return (arr.length % 2)
        ? arr[mid]
        : Math.round((arr[mid - 1] + arr[mid]) / 2);
}

/**
 * Circular median using the maximum-gap method.
 * Correctly handles the wraparound nature of hue (0–360).
 *
 * Algorithm:
 * 1. Sort angles
 * 2. Find the largest gap between consecutive angles
 * 3. Use the angle just after the gap as a reference point
 * 4. Unwrap all angles relative to the reference
 * 5. Compute a standard linear median on unwrapped values
 * 6. Wrap the result back to 0–360
 *
 * @param {number[]} angles - hue values in 0–360
 * @returns {number} circular median in 0–360
 */
export function circularMedian (angles) {
    if (angles.length === 0) return 0;
    if (angles.length === 1) return angles[0];

    const sorted = [...angles].sort((a, b) => a - b);

    // Find the largest gap between consecutive angles
    let maxGap = 0;
    let maxGapIdx = -1;
    for (let i = 0; i < sorted.length; i++) {
        const next = (i + 1) % sorted.length;
        const gap = (next === 0)
            ? (360 - sorted[i] + sorted[0]) // wrap-around gap
            : (sorted[next] - sorted[i]);
        if (gap > maxGap) {
            maxGap = gap;
            maxGapIdx = i;
        }
    }

    // Reference point: just after the largest gap
    const refIdx = (maxGapIdx + 1) % sorted.length;
    const refAngle = sorted[refIdx];

    // Unwrap relative to reference
    const unwrapped = sorted.map(h => {
        let diff = h - refAngle;
        if (diff < 0) diff += 360;
        return diff;
    });

    // Standard median on unwrapped values
    unwrapped.sort((a, b) => a - b);
    const mid = Math.floor(unwrapped.length / 2);
    const medianVal = (unwrapped.length % 2)
        ? unwrapped[mid]
        : (unwrapped[mid - 1] + unwrapped[mid]) / 2;

    // Wrap back and ensure integer result
    return Math.round(medianVal + refAngle) % 360;
}

/**
 * Compute median color in HSV space from an array of RGB colors.
 * H uses circular median; S and V use linear median.
 * @param {Array<[number,number,number]>} rgbColors - array of [r, g, b] (0–255 each)
 * @returns {{h:number, s:number, v:number}} median HSV (h: 0–360, s: 0–100, v: 0–100)
 */
export function computeMedianHSV (rgbColors) {
    const n = rgbColors.length;
    if (n === 0) return {h: 0, s: 0, v: 0};

    const hsvColors = rgbColors.map(([r, g, b]) =>
        Color.rgbToHsv({r, g, b})
    );

    return {
        h: circularMedian(hsvColors.map(c => c.h)),
        s: linearMedian(hsvColors.map(c => Math.round(c.s * 100))),
        v: linearMedian(hsvColors.map(c => Math.round(c.v * 100)))
    };
}

/**
 * Extract a requested component (0–100) from a median HSV result.
 * If an RGB component is requested, performs HSV→RGB inverse conversion.
 * @param {{h:number, s:number, v:number}} medianHSV - h: 0–360, s: 0–100, v: 0–100
 * @param {string} component - 'R','G','B','H','S','V','A'
 * @returns {number} value in 0–100
 */
export function getMedianComponent (medianHSV, component) {
    switch (component) {
    case 'H': return Math.round(medianHSV.h / 360 * 100);
    case 'S': return medianHSV.s;
    case 'V': return medianHSV.v;
    case 'A': return 100; // opacity is N/A for colors below costume
    case 'R':
    case 'G':
    case 'B': {
        const rgb = Color.hsvToRgb({
            h: medianHSV.h,
            s: medianHSV.s / 100,
            v: medianHSV.v / 100
        });
        const key = component.toLowerCase();
        return Math.round(rgb[key] / 255 * 100);
    }
    default: return 0;
    }
}
