import { blockClass } from "../../src/vm/extensions/block/index.js";

describe("colorBelowCostumeColor", () => {
    let block;
    let runtime;
    let mockRenderer;
    let mockDrawable;
    let mockTarget;
    let mockUtil;

    beforeEach(() => {
        mockDrawable = {
            updateCPURenderAttributes: jest.fn(),
            isTouching: jest.fn(() => true),
            constructor: {
                sampleColor4b: jest.fn()
            }
        };

        mockRenderer = {
            _allDrawables: {
                1: mockDrawable
            },
            _candidatesTouching: jest.fn(() => [{ id: 2, drawable: {} }]),
            _touchingBounds: jest.fn(() => ({
                left: -2,
                right: 2,
                top: 2,
                bottom: -2,
                width: 5,
                height: 5
            })),
            _visibleDrawList: [1, 2],
            _shaderManager: {
                constructor: {
                    EFFECT_INFO: {
                        ghost: { mask: 64 }
                    }
                }
            },
            constructor: {
                sampleColor3b: jest.fn()
            }
        };

        runtime = {
            formatMessage: msg => msg.default,
            renderer: mockRenderer
        };

        mockTarget = {
            drawableID: 1,
            effects: { ghost: 0 },
            x: 0,
            y: 0
        };

        mockUtil = {
            target: mockTarget
        };

        block = new blockClass(runtime);
    });

    test("should return center background component when ghost >= 100", () => {
        mockTarget.effects.ghost = 100;
        mockRenderer.constructor.sampleColor3b.mockImplementation((point, candidates, dst) => {
            if (point[0] === 0 && point[1] === 0) {
                dst[0] = 255;
                dst[1] = 0;
                dst[2] = 0;
            }
            return dst;
        });
        const result = block.colorBelowCostumeColor({ COLOR: "#ff0000", COMPONENT: "R" }, mockUtil);
        expect(result).toBe(100);
    });

    test("should return center background component when bounds is null", () => {
        mockRenderer._touchingBounds.mockReturnValue(null);
        mockRenderer.constructor.sampleColor3b.mockImplementation((point, candidates, dst) => {
            if (point[0] === 0 && point[1] === 0) {
                dst[0] = 255;
                dst[1] = 0;
                dst[2] = 0;
            }
            return dst;
        });
        const result = block.colorBelowCostumeColor({ COLOR: "#ff0000", COMPONENT: "R" }, mockUtil);
        expect(result).toBe(100);
    });

    test("should only sample background at matching costume color pixels", () => {
        // Red color to search
        const targetColorHex = "#ff0000";

        // Setup mock for costume color sampling:
        // x: 0, y: 0 matches the target red (255, 0, 0, 255)
        // Others do not match (e.g. green 0, 255, 0, 255)
        mockDrawable.constructor.sampleColor4b.mockImplementation((point, drawable, dst) => {
            if (point[0] === 0 && point[1] === 0) {
                dst[0] = 255;
                dst[1] = 0;
                dst[2] = 0;
                dst[3] = 255;
            } else {
                dst[0] = 0;
                dst[1] = 255;
                dst[2] = 0;
                dst[3] = 255;
            }
            return dst;
        });

        // Setup mock for background color sampling:
        // Under x: 0, y: 0 is pure blue (0, 0, 255)
        const sampledPoints = [];
        mockRenderer.constructor.sampleColor3b.mockImplementation((point, candidates, dst) => {
            sampledPoints.push([...point]);
            if (point[0] === 0 && point[1] === 0) {
                dst[0] = 0;
                dst[1] = 0;
                dst[2] = 255;
            } else {
                dst[0] = 0;
                dst[1] = 0;
                dst[2] = 0;
            }
            return dst;
        });

        // Retrieve B component (which should be 100 since B=255/255*100)
        const resultB = block.colorBelowCostumeColor({ COLOR: targetColorHex, COMPONENT: "B" }, mockUtil);
        expect(resultB).toBe(100);

        // sampleColor3b should only be called once, for point [0, 0]
        expect(sampledPoints.length).toBe(1);
        expect(sampledPoints[0]).toEqual([0, 0]);

        // Clear mock and sampled points for next assertion
        mockRenderer.constructor.sampleColor3b.mockClear();
        sampledPoints.length = 0;

        // Retrieve R component (which should be 0 since R=0)
        const resultR = block.colorBelowCostumeColor({ COLOR: targetColorHex, COMPONENT: "R" }, mockUtil);
        expect(resultR).toBe(0);

        // sampleColor3b should be called again once
        expect(sampledPoints.length).toBe(1);
        expect(sampledPoints[0]).toEqual([0, 0]);
    });

    test("should return center background component when no costume pixels match target color", () => {
        // Look for red
        const targetColorHex = "#ff0000";

        // Costume is all green
        mockDrawable.constructor.sampleColor4b.mockImplementation((point, drawable, dst) => {
            dst[0] = 0;
            dst[1] = 255;
            dst[2] = 0;
            dst[3] = 255;
            return dst;
        });

        // Center background is red (R=255)
        mockRenderer.constructor.sampleColor3b.mockImplementation((point, candidates, dst) => {
            if (point[0] === 0 && point[1] === 0) {
                dst[0] = 255;
                dst[1] = 0;
                dst[2] = 0;
            }
            return dst;
        });

        const result = block.colorBelowCostumeColor({ COLOR: targetColorHex, COMPONENT: "R" }, mockUtil);
        expect(result).toBe(100);
        expect(mockRenderer.constructor.sampleColor3b).toHaveBeenCalled();
    });
});
