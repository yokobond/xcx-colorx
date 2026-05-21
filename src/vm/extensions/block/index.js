import BlockType from '../../extension-support/block-type';
import ArgumentType from '../../extension-support/argument-type';
import Cast from '../../util/cast';
import Color from '../../util/color';
import translations from './translations.json';
import blockIcon from './block-icon.png';

import {
    componentFromRgb,
    rgb100ToInternal,
    hsv100ToInternal,
    computeMedianHSV,
    getMedianComponent,
    clamp100,
    parseScratchColor
} from './color-utils';

/**
 * Formatter which is used for translation.
 * This will be replaced which is used in the runtime.
 * @param {object} messageData - format-message object
 * @returns {string} - message for the locale
 */
let formatMessage = messageData => messageData.default;

/**
 * Setup format-message for this extension.
 */
const setupTranslations = () => {
    const localeSetup = formatMessage.setup();
    if (localeSetup && localeSetup.translations[localeSetup.locale]) {
        Object.assign(
            localeSetup.translations[localeSetup.locale],
            translations[localeSetup.locale]
        );
    }
};

const EXTENSION_ID = 'colorx';

/**
 * Maximum number of sample points for median color calculation.
 * When the costume bounding box exceeds this, step interval increases to maintain performance.
 * @type {number}
 */
const MAX_SAMPLES = 10000;

/**
 * URL to get this extension as a module.
 * When it was loaded as a module, 'extensionURL' will be replaced a URL which is retrieved from.
 * @type {string}
 */
let extensionURL = 'https://yokobond.github.io/xcx-colorx/dist/colorx.mjs';

/**
 * Scratch 3.0 blocks for ColorX — numerical color data extraction.
 */
class ExtensionBlocks {
    /**
     * A translation object which is used in this class.
     * @param {FormatObject} formatter - translation object
     */
    static set formatMessage (formatter) {
        formatMessage = formatter;
        if (formatMessage) setupTranslations();
    }

    /**
     * @return {string} - the name of this extension.
     */
    static get EXTENSION_NAME () {
        return formatMessage({
            id: 'colorx.name',
            default: 'ColorX',
            description: 'name of the extension'
        });
    }

    /**
     * @return {string} - the ID of this extension.
     */
    static get EXTENSION_ID () {
        return EXTENSION_ID;
    }

    /**
     * URL to get this extension.
     * @type {string}
     */
    static get extensionURL () {
        return extensionURL;
    }

    /**
     * Set URL to get this extension.
     * The extensionURL will be changed to the URL of the loading server.
     * @param {string} url - URL
     */
    static set extensionURL (url) {
        extensionURL = url;
    }

    /**
     * Construct a set of blocks for ColorX.
     * @param {Runtime} runtime - the Scratch 3.0 runtime.
     */
    constructor (runtime) {
        /**
         * The Scratch 3.0 runtime.
         * @type {Runtime}
         */
        this.runtime = runtime;

        if (runtime.formatMessage) {
            // Replace 'formatMessage' to a formatter which is used in the runtime.
            formatMessage = runtime.formatMessage;
        }
    }

    /**
     * @returns {object} metadata for this extension and its blocks.
     */
    getInfo () {
        setupTranslations();
        return {
            id: ExtensionBlocks.EXTENSION_ID,
            name: ExtensionBlocks.EXTENSION_NAME,
            extensionURL: ExtensionBlocks.extensionURL,
            blockIconURI: blockIcon,
            showStatusButton: false,
            blocks: [
                // ── Category 1: Color component extraction ──
                {
                    opcode: 'colorComponent',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'colorx.colorComponent',
                        default: '[COLOR] [COMPONENT]',
                        description: 'get a component value from a color'
                    }),
                    arguments: {
                        COLOR: {
                            type: ArgumentType.COLOR,
                            defaultValue: '#ff0000'
                        },
                        COMPONENT: {
                            type: ArgumentType.STRING,
                            menu: 'COMPONENT_MENU',
                            defaultValue: 'R'
                        }
                    }
                },
                '---',
                // ── Category 2: Color below costume (median) ──
                {
                    opcode: 'colorBelowCostume',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'colorx.colorBelowCostume',
                        default: 'color below costume [COMPONENT]',
                        description: 'get median color component below the costume'
                    }),
                    arguments: {
                        COMPONENT: {
                            type: ArgumentType.STRING,
                            menu: 'COMPONENT_NO_A_MENU',
                            defaultValue: 'R'
                        }
                    }
                },
                {
                    opcode: 'colorBelowCostumeColor',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'colorx.colorBelowCostumeColor',
                        default: 'color below costume [COLOR] [COMPONENT]',
                        description: 'get median color component below costume color'
                    }),
                    arguments: {
                        COLOR: {
                            type: ArgumentType.COLOR,
                            defaultValue: '#ff0000'
                        },
                        COMPONENT: {
                            type: ArgumentType.STRING,
                            menu: 'COMPONENT_NO_A_MENU',
                            defaultValue: 'R'
                        }
                    }
                },
                '---',
                // ── Category 3: Color composition ──
                {
                    opcode: 'rgbToColor',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'colorx.rgbToColor',
                        default: 'R [R] G [G] B [B] A [A] as color',
                        description: 'create a color from RGB + opacity values'
                    }),
                    arguments: {
                        R: {type: ArgumentType.NUMBER, defaultValue: 100},
                        G: {type: ArgumentType.NUMBER, defaultValue: 0},
                        B: {type: ArgumentType.NUMBER, defaultValue: 0},
                        A: {type: ArgumentType.NUMBER, defaultValue: 100}
                    }
                },
                {
                    opcode: 'hsvToColor',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'colorx.hsvToColor',
                        default: 'H [H] S [S] V [V] A [A] as color',
                        description: 'create a color from HSV + opacity values'
                    }),
                    arguments: {
                        H: {type: ArgumentType.NUMBER, defaultValue: 0},
                        S: {type: ArgumentType.NUMBER, defaultValue: 100},
                        V: {type: ArgumentType.NUMBER, defaultValue: 100},
                        A: {type: ArgumentType.NUMBER, defaultValue: 100}
                    }
                },
                '---',
                // ── Category 3: Color space conversion ──
                {
                    opcode: 'rgbToHsvComponent',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'colorx.rgbToHsvComponent',
                        default: 'R [R] G [G] B [B] [HSV_COMPONENT]',
                        description: 'convert RGB to an HSV component'
                    }),
                    arguments: {
                        R: {type: ArgumentType.NUMBER, defaultValue: 100},
                        G: {type: ArgumentType.NUMBER, defaultValue: 0},
                        B: {type: ArgumentType.NUMBER, defaultValue: 0},
                        HSV_COMPONENT: {
                            type: ArgumentType.STRING,
                            menu: 'HSV_MENU',
                            defaultValue: 'H'
                        }
                    }
                },
                {
                    opcode: 'hsvToRgbComponent',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'colorx.hsvToRgbComponent',
                        default: 'H [H] S [S] V [V] [RGB_COMPONENT]',
                        description: 'convert HSV to an RGB component'
                    }),
                    arguments: {
                        H: {type: ArgumentType.NUMBER, defaultValue: 0},
                        S: {type: ArgumentType.NUMBER, defaultValue: 100},
                        V: {type: ArgumentType.NUMBER, defaultValue: 100},
                        RGB_COMPONENT: {
                            type: ArgumentType.STRING,
                            menu: 'RGB_MENU',
                            defaultValue: 'R'
                        }
                    }
                }
            ],
            menus: {
                COMPONENT_MENU: {
                    acceptReporters: true,
                    items: ['R', 'G', 'B', 'H', 'S', 'V', 'A']
                },
                COMPONENT_NO_A_MENU: {
                    acceptReporters: true,
                    items: ['R', 'G', 'B', 'H', 'S', 'V']
                },
                RGB_MENU: {
                    acceptReporters: true,
                    items: ['R', 'G', 'B']
                },
                HSV_MENU: {
                    acceptReporters: true,
                    items: ['H', 'S', 'V']
                }
            }
        };
    }

    // ── Category 1: Color component extraction ──────────────────────

    /**
     * Get a component (R/G/B/H/S/V/A) from a color parameter.
     * @param {object} args - block arguments
     * @param {string} args.COLOR - color value from the color picker
     * @param {string} args.COMPONENT - which component to extract
     * @returns {number} component value in 0–100
     */
    colorComponent (args) {
        const rgb = parseScratchColor(args.COLOR);
        const component = Cast.toString(args.COMPONENT).toUpperCase();
        return componentFromRgb(rgb, component);
    }

    // ── Category 2: Color below costume ─────────────────────────────

    /**
     * Get the median color component below this sprite's costume.
     * When ghost >= 100 or costume is fully transparent, falls back to
     * sampling a single point at the sprite's rotation center.
     * @param {object} args - block arguments
     * @param {string} args.COMPONENT - which component to return
     * @param {object} util - block utility with target reference
     * @returns {number} component value in 0–100
     */
    colorBelowCostume (args, util) {
        const component = Cast.toString(args.COMPONENT).toUpperCase();
        const renderer = this.runtime.renderer;
        if (!renderer) return 0;

        const drawableID = util.target.drawableID;
        const drawable = renderer._allDrawables[drawableID];
        if (!drawable) return 0;

        const target = util.target;

        // Get candidate drawables (everything visible except self)
        const candidates = renderer._candidatesTouching(drawableID, renderer._visibleDrawList);
        const bounds = renderer._touchingBounds(drawableID);

        // ── Fallback: ghost >= 100 or fully transparent costume ──
        const ghostValue = target.effects ? (target.effects.ghost || 0) : 0;
        if (ghostValue >= 100 || bounds === null) {
            const point = [target.x, target.y];
            const color = new Uint8ClampedArray(3);
            renderer.constructor.sampleColor3b(point, candidates, color);
            const rgb = {r: color[0], g: color[1], b: color[2]};
            return componentFromRgb(rgb, component);
        }

        drawable.updateCPURenderAttributes();

        // ── Normal path: scan opaque region of the costume ──
        const rgbColors = [];
        const point = [0, 0];
        const color = new Uint8ClampedArray(3);

        // Dynamic step for performance: cap at MAX_SAMPLES
        const totalPixels = bounds.width * bounds.height;
        const step = Math.max(1, Math.ceil(Math.sqrt(totalPixels / MAX_SAMPLES)));

        for (let y = bounds.bottom; y <= bounds.top; y += step) {
            for (let x = bounds.left; x <= bounds.right; x += step) {
                point[0] = x;
                point[1] = y;
                if (drawable.isTouching(point)) {
                    // sampleColor3b automatically considers ghost on candidates
                    renderer.constructor.sampleColor3b(point, candidates, color);
                    rgbColors.push([color[0], color[1], color[2]]);
                }
            }
        }

        if (rgbColors.length === 0) return 0;

        // Compute median in HSV space
        const medianHSV = computeMedianHSV(rgbColors);
        return getMedianComponent(medianHSV, component);
    }

    /**
     * Get the median color component below the specified color in this sprite's costume.
     * @param {object} args - block arguments
     * @param {string} args.COLOR - which color to look below
     * @param {string} args.COMPONENT - which component to return
     * @param {object} util - block utility with target reference
     * @returns {number} component value in 0–100
     */
    colorBelowCostumeColor (args, util) {
        const targetColor = parseScratchColor(args.COLOR);
        const component = Cast.toString(args.COMPONENT).toUpperCase();
        const renderer = this.runtime.renderer;
        if (!renderer) return 0;

        const drawableID = util.target.drawableID;
        const drawable = renderer._allDrawables[drawableID];
        if (!drawable) return 0;

        const target = util.target;

        // Get candidate drawables (everything visible except self)
        const candidates = renderer._candidatesTouching(drawableID, renderer._visibleDrawList);
        const bounds = renderer._touchingBounds(drawableID);

        // Fallback: ghost >= 100 or fully transparent costume
        const ghostValue = target.effects ? (target.effects.ghost || 0) : 0;
        if (ghostValue >= 100 || bounds === null) {
            const point = [target.x, target.y];
            const color = new Uint8ClampedArray(3);
            renderer.constructor.sampleColor3b(point, candidates, color);
            const rgb = {r: color[0], g: color[1], b: color[2]};
            return componentFromRgb(rgb, component);
        }

        drawable.updateCPURenderAttributes();

        const rgbColors = [];
        const point = [0, 0];
        const color = new Uint8ClampedArray(3);
        const costumeColor = new Uint8ClampedArray(4);

        // Dynamic step for performance: cap at MAX_SAMPLES
        const totalPixels = bounds.width * bounds.height;
        const step = Math.max(1, Math.ceil(Math.sqrt(totalPixels / MAX_SAMPLES)));

        const ghostMask = (renderer._shaderManager &&
            renderer._shaderManager.constructor &&
            renderer._shaderManager.constructor.EFFECT_INFO &&
            renderer._shaderManager.constructor.EFFECT_INFO.ghost) ?
            renderer._shaderManager.constructor.EFFECT_INFO.ghost.mask :
            64; // 1 << 6
        const effectMask = ~ghostMask;

        const targetRGB = [targetColor.r, targetColor.g, targetColor.b];

        const maskMatches = (a, b) => (
            a[3] > 0 &&
            (a[0] & 0b11111100) === (b[0] & 0b11111100) &&
            (a[1] & 0b11111100) === (b[1] & 0b11111100) &&
            (a[2] & 0b11111100) === (b[2] & 0b11111100)
        );

        for (let y = bounds.bottom; y <= bounds.top; y += step) {
            for (let x = bounds.left; x <= bounds.right; x += step) {
                point[0] = x;
                point[1] = y;
                if (drawable.isTouching(point)) {
                    drawable.constructor.sampleColor4b(point, drawable, costumeColor, effectMask);
                    if (maskMatches(costumeColor, targetRGB)) {
                        renderer.constructor.sampleColor3b(point, candidates, color);
                        rgbColors.push([color[0], color[1], color[2]]);
                    }
                }
            }
        }

        if (rgbColors.length === 0) {
            const fallbackPoint = [target.x, target.y];
            renderer.constructor.sampleColor3b(fallbackPoint, candidates, color);
            const rgb = {r: color[0], g: color[1], b: color[2]};
            return componentFromRgb(rgb, component);
        }

        // Compute median in HSV space
        const medianHSV = computeMedianHSV(rgbColors);
        return getMedianComponent(medianHSV, component);
    }

    // ── Category 3: Color composition & conversion ──────────────────

    /**
     * Create a Scratch color number from RGB + opacity values (all 0–100).
     * @param {object} args - {R, G, B, A} all 0–100
     * @returns {string} color as hex string (e.g. '#ff0000')
     */
    rgbToColor (args) {
        const r = Math.round(clamp100(Cast.toNumber(args.R)) / 100 * 255);
        const g = Math.round(clamp100(Cast.toNumber(args.G)) / 100 * 255);
        const b = Math.round(clamp100(Cast.toNumber(args.B)) / 100 * 255);
        let a = Math.round(clamp100(Cast.toNumber(args.A)) / 100 * 255);
        // Prevent a=0 from being treated as fully opaque (255) by Scratch's decimalToRgb
        if (a === 0) a = 1;
        // Return as Scratch decimal color (ARGB)
        return ((a & 0xFF) << 24 | (r & 0xFF) << 16 | (g & 0xFF) << 8 | (b & 0xFF)) >>> 0;
    }

    /**
     * Create a Scratch color number from HSV + opacity values (all 0–100).
     * @param {object} args - {H, S, V, A} all 0–100
     * @returns {number} Scratch decimal color
     */
    hsvToColor (args) {
        const hsv = hsv100ToInternal(
            Cast.toNumber(args.H),
            Cast.toNumber(args.S),
            Cast.toNumber(args.V)
        );
        const rgb = Color.hsvToRgb(hsv);
        let a = Math.round(clamp100(Cast.toNumber(args.A)) / 100 * 255);
        if (a === 0) a = 1;
        return ((a & 0xFF) << 24 | (rgb.r & 0xFF) << 16 | (rgb.g & 0xFF) << 8 | (rgb.b & 0xFF)) >>> 0;
    }

    /**
     * Convert RGB (0–100) to an HSV component.
     * @param {object} args - {R, G, B, HSV_COMPONENT}
     * @returns {number} HSV component value in 0–100
     */
    rgbToHsvComponent (args) {
        const rgb = rgb100ToInternal(
            Cast.toNumber(args.R),
            Cast.toNumber(args.G),
            Cast.toNumber(args.B)
        );
        const hsv = Color.rgbToHsv(rgb);
        const comp = Cast.toString(args.HSV_COMPONENT).toUpperCase();
        switch (comp) {
        case 'H': return Math.round(hsv.h / 360 * 100);
        case 'S': return Math.round(hsv.s * 100);
        case 'V': return Math.round(hsv.v * 100);
        default: return 0;
        }
    }

    /**
     * Convert HSV (0–100) to an RGB component.
     * @param {object} args - {H, S, V, RGB_COMPONENT}
     * @returns {number} RGB component value in 0–100
     */
    hsvToRgbComponent (args) {
        const hsv = hsv100ToInternal(
            Cast.toNumber(args.H),
            Cast.toNumber(args.S),
            Cast.toNumber(args.V)
        );
        const rgb = Color.hsvToRgb(hsv);
        const comp = Cast.toString(args.RGB_COMPONENT).toUpperCase();
        switch (comp) {
        case 'R': return Math.round(rgb.r / 255 * 100);
        case 'G': return Math.round(rgb.g / 255 * 100);
        case 'B': return Math.round(rgb.b / 255 * 100);
        default: return 0;
        }
    }
}

export {ExtensionBlocks as default, ExtensionBlocks as blockClass};
