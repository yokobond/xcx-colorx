import { blockClass } from "../../src/vm/extensions/block/index.js";
import Color from "../../src/vm/util/color.js";
import Cast from "../../src/vm/util/cast.js";

describe("ColorX ExtensionBlocks", () => {
    let block;

    beforeEach(() => {
        const runtime = {
            formatMessage: function (msg) {
                return msg.default;
            }
        };
        block = new blockClass(runtime);
    });

    describe("rgbToColor and colorComponent (Alpha channel evaluation)", () => {
        test("rgbToColor with A=100 and colorComponent A should be 100", () => {
            const colorNumber = block.rgbToColor({ R: 255, G: 0, B: 0, A: 100 });
            const extractedA = block.colorComponent({ COLOR: colorNumber, COMPONENT: 'A' });
            expect(extractedA).toBe(100);
        });

        test("rgbToColor with A=50 and colorComponent A should be 50", () => {
            const colorNumber = block.rgbToColor({ R: 255, G: 0, B: 0, A: 50 });
            const extractedA = block.colorComponent({ COLOR: colorNumber, COMPONENT: 'A' });
            expect(extractedA).toBe(50);
        });

        test("rgbToColor with A=0 and colorComponent A should be 0", () => {
            const colorNumber = block.rgbToColor({ R: 255, G: 0, B: 0, A: 0 });
            const extractedA = block.colorComponent({ COLOR: colorNumber, COMPONENT: 'A' });
            expect(extractedA).toBe(0); // This will fail if a=0 is treated as 255!
        });

        test("colorComponent A with color picker hex (#ff0000) should be 100", () => {
            const extractedA = block.colorComponent({ COLOR: '#ff0000', COMPONENT: 'A' });
            expect(extractedA).toBe(100);
        });
    });

    describe("hsvToColor", () => {
        test("hsvToColor with A=0 and colorComponent A should be 0", () => {
            const colorNumber = block.hsvToColor({ H: 0, S: 100, V: 100, A: 0 });
            const extractedA = block.colorComponent({ COLOR: colorNumber, COMPONENT: 'A' });
            expect(extractedA).toBe(0);
        });
    });
});
