import type { SpinWheelThemeId } from "../../api/types";
import { themeArt } from "../../assets";

/**
 * A wheel theme. Everything here is visual: swapping themes never changes the
 * slices, odds or prizes. The wheel is drawn in a 1000 × 1000 box, so radii are
 * in those units (the rim's outer edge is 500).
 */
export interface SpinWheelTheme {
    id: SpinWheelThemeId;
    name: string;
    /** `neon` uses the shared Arcade backdrop; an image fills the screen behind everything. */
    backdrop:
        | { kind: "neon" }
        | {
              kind: "image";
              src: string;
              /** CSS color laid over the image so the side panels stay readable. */ tint: string;
          };
    /** Radius of the slice face. Anything between it and 500 is rim. */
    faceRadius: number;
    /** Slice fills, used in order and repeated. */
    sliceFills: string[];
    /** Line between slices. */
    sliceStroke: string;
    sliceStrokeWidth: number;
    /** Glow behind the slice lines (neon). */
    sliceGlow?: string;
    /** Caption text under each badge ("PTS" or the prize name). */
    captionColor: string;
    /** Badge rings, used in order and repeated. The badge itself is always white, so JPGs on white blend in. */
    badgeRings: string[];
    /** Number color inside points badges. */
    badgeInk: string;
    rim:
        | {
              kind: "bulbs";
              band: string;
              outerStroke: string;
              innerStroke: string;
              bulbs: string[];
          }
        | { kind: "image"; src: string };
    pointer: { from: string; to: string; stroke: string; glow?: string };
    hub: { fill: string; stroke: string; inner: string };
    /** Overlay on the winning slice while it celebrates. */
    winGlow: string;
    /** Spin 5 mini wheels: a plain rim in the theme's colors (no bulbs or art). */
    miniRim: { band: string; edge: string; glow?: string };
    /** UNDERWATER-BUBBLES: drifting translucent bubbles behind the game (see underwater-bubbles.tsx). */
    bubbles?: boolean;
}

export const spinWheelThemes: Record<SpinWheelThemeId, SpinWheelTheme> = {
    neon: {
        id: "neon",
        name: "Neon",
        backdrop: { kind: "neon" },
        faceRadius: 436,
        sliceFills: ["#3a0d84", "#14094a", "#5b0b6e", "#0b2160"],
        sliceStroke: "#00e7f2",
        sliceStrokeWidth: 3,
        sliceGlow: "rgb(0 231 242 / 0.75)",
        captionColor: "#e9f9ff",
        badgeRings: ["#00e7f2", "#f000ec", "#eeff00"],
        badgeInk: "#10042d",
        rim: {
            kind: "bulbs",
            band: "#10042d",
            outerStroke: "#f000ec",
            innerStroke: "#00e7f2",
            bulbs: ["#eeff00", "#e9f9ff"],
        },
        pointer: {
            from: "#f8ff7a",
            to: "#d4e600",
            stroke: "#10042d",
            glow: "rgb(238 255 0 / 0.8)",
        },
        hub: { fill: "#10042d", stroke: "#f000ec", inner: "#00e7f2" },
        winGlow: "rgb(238 255 0 / 0.35)",
        miniRim: { band: "#10042d", edge: "#f000ec", glow: "rgb(240 0 236 / 0.7)" },
    },
    underwater: {
        id: "underwater",
        name: "Underwater",
        backdrop: {
            kind: "image",
            src: themeArt.underwater.background,
            // Darker at the sides and along the bottom, so the side panels and the status line stay readable.
            tint: "linear-gradient(180deg, rgb(6 30 40 / 0) 65%, rgb(6 30 40 / 0.7) 100%), linear-gradient(90deg, rgb(6 30 40 / 0.55) 0%, rgb(6 30 40 / 0) 30%, rgb(6 30 40 / 0) 70%, rgb(6 30 40 / 0.55) 100%)",
        },
        // The sea-glass ring's inner edge sits at ~0.72 of its radius; the face tucks just under the stones.
        faceRadius: 378,
        sliceFills: ["#86bdb3", "#c9a99a", "#9bbfa6", "#8fbfc6"],
        sliceStroke: "rgb(255 255 255 / 0.55)",
        sliceStrokeWidth: 2.5,
        captionColor: "#2e2c5e",
        badgeRings: ["#d6f1ea", "#bfe3e8", "#e3f3df"],
        badgeInk: "#2e2c5e",
        rim: { kind: "image", src: themeArt.underwater.rim },
        pointer: {
            from: "#ffd27a",
            to: "#e8951f",
            stroke: "rgb(120 70 10 / 0.6)",
            glow: "rgb(255 190 80 / 0.5)",
        },
        hub: { fill: "#f4fbf8", stroke: "#bfe3e8", inner: "#86bdb3" },
        winGlow: "rgb(255 255 255 / 0.4)",
        miniRim: { band: "#e6f4f0", edge: "#9cc9c4" },
        bubbles: true, // UNDERWATER-BUBBLES
    },
};

export const getWheelTheme = (id: SpinWheelThemeId = "neon") => spinWheelThemes[id] ?? spinWheelThemes.neon;
