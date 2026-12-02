import type { ClawThemeId } from "../../api/types";
import { themeArt } from "../../assets";

/**
 * A Claw Machine theme. Purely visual: themes never change prizes or odds.
 * The cabinet is drawn in a 1000 × 1140 box; colors are CSS colors.
 */
export interface ClawTheme {
    id: ClawThemeId;
    name: string;
    /** `neon` uses the shared Arcade backdrop; an image fills the screen behind everything. */
    backdrop: { kind: "neon" } | { kind: "image"; src: string; /** Laid over the image so side panels stay readable. */ tint: string };
    /** Text in the marquee sign at the top of the cabinet. */
    marquee: string;
    cabinet: {
        body: string;
        bodyDark: string;
        trim: string;
        /** Glow around the cabinet edge (neon). */
        glow?: string;
        marqueeBg: string;
        marqueeText: string;
        /** Marquee bulbs, used in turn. */
        lights: string[];
        /** Back wall of the glass case, top to bottom. */
        glassBack: string;
        glassBackLow: string;
        glassEdge: string;
        floor: string;
        chute: string;
        /** Pine garland with bulbs along the marquee (holiday themes). */
        garland?: { leaf: string; leafDark: string; bulbs: string[] };
        /** Frost in the glass corners (winter). */
        frost?: boolean;
    };
    claw: { metal: string; metalDark: string; accent: string; cable: string };
    /** What fills the cabinet. Presents unwrap on reveal; capsules split open. */
    item: "present" | "capsule";
    /** Present wraps or capsule tops, used in turn. */
    wraps: string[];
    /** Ribbons (presents) or capsule bottoms. */
    ribbons: string[];
    /** Reveal sparkle colors. */
    sparkles: string[];
    /** WINTER-SNOW: gentle snowfall behind the game (see winter-snow.tsx). */
    snow?: boolean;
    /** Painted art. Anything left out is drawn in code from the colors above. */
    art?: {
        /** Sign board behind the marquee text. `panel` is the blank area for the text, as fractions of the image. */
        sign?: ArtImage & { panel: { x0: number; x1: number; y0: number; y1: number } };
        /** Claw head and one prong (mirrored for the other side). */
        claw?: { hub: ArtImage; prong: ArtImage };
        /** Presents, each an open box and its lid so the lid can lift off on reveal. */
        presents?: PresentSprite[];
    };
}

/** An image with its pixel size, so it can be laid out at the right aspect ratio. */
export interface ArtImage {
    src: string;
    w: number;
    h: number;
}

export interface PresentSprite {
    box: ArtImage;
    lid: ArtImage;
}

// Pixel sizes of the WebPs in assets/themes/winter (boxes are all 400 wide).
const winterBoxH = [287, 288, 287, 291, 290, 288];
const winterLid = [
    [417, 211],
    [418, 212],
    [417, 211],
    [415, 210],
    [415, 210],
    [416, 209],
];

export const clawThemes: Record<ClawThemeId, ClawTheme> = {
    neon: {
        id: "neon",
        name: "Neon",
        backdrop: { kind: "neon" },
        marquee: "Claw Machine",
        cabinet: {
            body: "#1a0848",
            bodyDark: "#0d0329",
            trim: "#00e7f2",
            glow: "rgb(240 0 236 / 0.55)",
            marqueeBg: "#10042d",
            marqueeText: "#eeff00",
            lights: ["#eeff00", "#f000ec", "#00e7f2"],
            glassBack: "#170a3f",
            glassBackLow: "#0a0222",
            glassEdge: "rgb(0 231 242 / 0.6)",
            floor: "#0d0329",
            chute: "#07011a",
        },
        claw: { metal: "#d9e6f2", metalDark: "#8a9bb0", accent: "#f000ec", cable: "#b9c6d6" },
        item: "capsule",
        wraps: ["#f000ec", "#00e7f2", "#eeff00", "#ff79e9", "#7b13e9"],
        ribbons: ["#e9f9ff"],
        sparkles: ["#eeff00", "#00e7f2", "#f000ec", "#ffffff"],
    },
    winter: {
        id: "winter",
        name: "Winter Holiday",
        backdrop: {
            kind: "image",
            src: themeArt.winter.background,
            tint: "linear-gradient(180deg, rgb(5 10 30 / 0) 60%, rgb(5 10 30 / 0.65) 100%), linear-gradient(90deg, rgb(5 10 30 / 0.5) 0%, rgb(5 10 30 / 0) 30%, rgb(5 10 30 / 0) 70%, rgb(5 10 30 / 0.5) 100%)",
        },
        marquee: "Holiday Grab",
        cabinet: {
            body: "#9b1c2c",
            bodyDark: "#6a0f1c",
            trim: "#f3e9d2",
            marqueeBg: "#123d2b",
            marqueeText: "#f6e7b4",
            lights: ["#ffd76a", "#fff4d6"],
            glassBack: "#22406b",
            glassBackLow: "#0d1a33",
            glassEdge: "rgb(220 238 255 / 0.55)",
            floor: "#efe7dc",
            chute: "#2a0a10",
            garland: { leaf: "#2f6b3a", leafDark: "#1d4a27", bulbs: ["#ff4b4b", "#ffd24a", "#4bb3ff", "#7ee081"] },
            frost: true,
        },
        claw: { metal: "#e6e1d6", metalDark: "#a8a091", accent: "#d4a537", cable: "#cfc8ba" },
        item: "present",
        wraps: ["#c8102e", "#1f6f43", "#d4a537", "#f3ead8", "#1d3557", "#7a1f3d"],
        ribbons: ["#f6d36b", "#ffffff", "#c8102e"],
        sparkles: ["#ffd76a", "#ffffff", "#ff4b4b", "#7ee081"],
        snow: true, // WINTER-SNOW
        art: {
            sign: { src: themeArt.winter.sign, w: 1400, h: 531, panel: { x0: 0.077, x1: 0.909, y0: 0.18, y1: 0.743 } },
            claw: {
                hub: { src: themeArt.winter.clawHub, w: 240, h: 488 },
                prong: { src: themeArt.winter.clawProng, w: 110, h: 368 },
            },
            presents: themeArt.winter.presents.map((p, i) => ({
                box: { src: p.box, w: 400, h: winterBoxH[i] },
                lid: { src: p.lid, w: winterLid[i][0], h: winterLid[i][1] },
            })),
        },
    },
};

export const getClawTheme = (id: ClawThemeId = "neon") => clawThemes[id] ?? clawThemes.neon;
