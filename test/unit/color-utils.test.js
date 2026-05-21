import {
    componentFromRgb,
    rgb100ToInternal,
    hsv100ToInternal,
    linearMedian,
    circularMedian,
    computeMedianHSV,
    getMedianComponent,
    clamp100
} from '../../src/vm/extensions/block/color-utils.js';

describe('color-utils', () => {

    // ─── componentFromRgb ───────────────────────────────────────

    describe('componentFromRgb', () => {
        test('R from {r:255, g:0, b:0} → 100', () => {
            expect(componentFromRgb({r: 255, g: 0, b: 0}, 'R')).toBe(100);
        });

        test('G from {r:0, g:128, b:0} → 50', () => {
            expect(componentFromRgb({r: 0, g: 128, b: 0}, 'G')).toBe(50);
        });

        test('B from {r:0, g:0, b:0} → 0', () => {
            expect(componentFromRgb({r: 0, g: 0, b: 0}, 'B')).toBe(0);
        });

        test('H from pure red {r:255, g:0, b:0} → 0', () => {
            expect(componentFromRgb({r: 255, g: 0, b: 0}, 'H')).toBe(0);
        });

        test('S from pure red {r:255, g:0, b:0} → 100', () => {
            expect(componentFromRgb({r: 255, g: 0, b: 0}, 'S')).toBe(100);
        });

        test('V from pure red {r:255, g:0, b:0} → 100', () => {
            expect(componentFromRgb({r: 255, g: 0, b: 0}, 'V')).toBe(100);
        });

        // ── A (opacity) tests ──

        test('A from {r:255, g:0, b:0, a:255} → 100 (fully opaque)', () => {
            expect(componentFromRgb({r: 255, g: 0, b: 0, a: 255}, 'A')).toBe(100);
        });

        test('A from {r:255, g:0, b:0, a:128} → 50 (half transparent)', () => {
            expect(componentFromRgb({r: 255, g: 0, b: 0, a: 128}, 'A')).toBe(50);
        });

        test('A from {r:255, g:0, b:0, a:0} → 0 (fully transparent)', () => {
            expect(componentFromRgb({r: 255, g: 0, b: 0, a: 0}, 'A')).toBe(0);
        });

        test('A from hex-parsed object (no a property) → should default to 100', () => {
            // Color.hexToRgb returns {r, g, b} without 'a' property
            expect(componentFromRgb({r: 255, g: 0, b: 0}, 'A')).toBe(100);
        });

        test('unknown component returns 0', () => {
            expect(componentFromRgb({r: 255, g: 0, b: 0}, 'X')).toBe(0);
        });
    });

    describe('clamp100', () => {
        test('clamps negative values to 0', () => {
            expect(clamp100(-50)).toBe(0);
        });

        test('clamps values over 100 to 100', () => {
            expect(clamp100(150)).toBe(100);
        });

        test('leaves values between 0 and 100 unchanged', () => {
            expect(clamp100(42)).toBe(42);
        });
    });

    // ─── Scale conversions ──────────────────────────────────────

    describe('rgb100ToInternal', () => {
        test('100,0,0 → {r:255, g:0, b:0}', () => {
            const result = rgb100ToInternal(100, 0, 0);
            expect(result).toEqual({r: 255, g: 0, b: 0});
        });

        test('100,0,0 → {r:255, g:0, b:0}', () => {
            const result = rgb100ToInternal(100, 0, 0);
            expect(result.r).toBe(255);
            expect(result.g).toBe(0);
            expect(result.b).toBe(0);
        });

        test('clamps out-of-bounds inputs', () => {
            const result = rgb100ToInternal(150, -50, 42);
            expect(result.r).toBe(255); // clamped to 100
            expect(result.g).toBe(0);   // clamped to 0
            expect(result.b).toBe(107); // 42/100 * 255 = 107
        });
    });

    describe('hsv100ToInternal', () => {
        test('0,100,100 → {h:0, s:1, v:1}', () => {
            const result = hsv100ToInternal(0, 100, 100);
            expect(result).toEqual({h: 0, s: 1, v: 1});
        });

        test('100,50,50 → {h:360, s:0.5, v:0.5}', () => {
            const result = hsv100ToInternal(100, 50, 50);
            expect(result.h).toBe(360);
            expect(result.s).toBe(0.5);
            expect(result.v).toBe(0.5);
        });

        test('clamps out-of-bounds inputs', () => {
            const result = hsv100ToInternal(150, -10, 50);
            expect(result.h).toBe(360); // 150 clamped to 100
            expect(result.s).toBe(0);   // -10 clamped to 0
            expect(result.v).toBe(0.5);
        });
    });

    // ─── linearMedian ───────────────────────────────────────────

    describe('linearMedian', () => {
        test('empty array → 0', () => {
            expect(linearMedian([])).toBe(0);
        });

        test('[5] → 5', () => {
            expect(linearMedian([5])).toBe(5);
        });

        test('[1,3,5] → 3 (odd)', () => {
            expect(linearMedian([1, 3, 5])).toBe(3);
        });

        test('[1,3,5,7] → 4 (even, rounded)', () => {
            expect(linearMedian([1, 3, 5, 7])).toBe(4);
        });
    });

    // ─── circularMedian (maximum-gap method) ────────────────────

    describe('circularMedian', () => {
        test('empty → 0', () => {
            expect(circularMedian([])).toBe(0);
        });

        test('[90] → 90', () => {
            expect(circularMedian([90])).toBe(90);
        });

        test('[10, 20, 30] → 20 (no wraparound)', () => {
            expect(circularMedian([10, 20, 30])).toBe(20);
        });

        test('[0, 1, 358, 359] → ~359.5 or 0 (wraparound, near 0/360)', () => {
            const result = circularMedian([0, 1, 358, 359]);
            // Should be near 0° (red), not 179.5° (cyan)
            expect(result > 355 || result < 5).toBe(true);
        });

        test('[350, 355, 5, 10] → near 0 (wraparound)', () => {
            const result = circularMedian([350, 355, 5, 10]);
            // Median should be near 0°
            expect(result > 345 || result < 15).toBe(true);
        });

        test('[180] → 180', () => {
            expect(circularMedian([180])).toBe(180);
        });

        test('returns integer even for even-sized arrays with fractional average (e.g., [0, 9] -> 5 or 4)', () => {
            const result = circularMedian([0, 9]);
            expect(Number.isInteger(result)).toBe(true);
        });

        test('handles exactly opposite angles [0, 180] consistently and returns an integer', () => {
            const result = circularMedian([0, 180]);
            expect(Number.isInteger(result)).toBe(true);
            expect(result).toBe(270); // Current implementation returns 270
        });
    });

    // ─── computeMedianHSV ───────────────────────────────────────

    describe('computeMedianHSV', () => {
        test('empty → {h:0, s:0, v:0}', () => {
            expect(computeMedianHSV([])).toEqual({h: 0, s: 0, v: 0});
        });

        test('single pure red pixel', () => {
            const result = computeMedianHSV([[255, 0, 0]]);
            expect(result.h).toBe(0);
            expect(result.s).toBe(100);
            expect(result.v).toBe(100);
        });

        test('multiple similar reds (wraparound test)', () => {
            // Red pixels with hues near 0° and 360°
            const result = computeMedianHSV([
                [255, 0, 0],   // h=0
                [255, 5, 0],   // h≈1
                [255, 0, 5],   // h≈359
                [255, 0, 3]    // h≈359
            ]);
            // Median hue should be near 0°, not 180°
            expect(result.h < 10 || result.h > 350).toBe(true);
        });
    });

    // ─── getMedianComponent ─────────────────────────────────────

    describe('getMedianComponent', () => {
        const medianHSV = {h: 0, s: 100, v: 100}; // pure red

        test('H → 0', () => {
            expect(getMedianComponent(medianHSV, 'H')).toBe(0);
        });

        test('S → 100', () => {
            expect(getMedianComponent(medianHSV, 'S')).toBe(100);
        });

        test('V → 100', () => {
            expect(getMedianComponent(medianHSV, 'V')).toBe(100);
        });

        test('R → 100 (inverse conversion)', () => {
            expect(getMedianComponent(medianHSV, 'R')).toBe(100);
        });

        test('G → 0 (inverse conversion)', () => {
            expect(getMedianComponent(medianHSV, 'G')).toBe(0);
        });

        test('B → 0 (inverse conversion)', () => {
            expect(getMedianComponent(medianHSV, 'B')).toBe(0);
        });

        test('A → 100 (always 100 for median)', () => {
            expect(getMedianComponent(medianHSV, 'A')).toBe(100);
        });
    });
});
