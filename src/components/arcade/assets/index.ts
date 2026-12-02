/**
 * Optimized Arcade art (WebP). Source PNGs live in the design folder `assets/`.
 * Vite fingerprints these on build; the platform can also serve them from a CDN
 * by replacing these imports with URLs.
 */
import type { GameKind } from "../api/types";
import clawMachine from "./games/claw-machine.webp";
import plinko from "./games/plinko.webp";
import scratchAndWin from "./games/scratch-and-win.webp";
import spinWheel from "./games/spin-wheel.webp";
import arcadeLogo from "./layers/arcade-logo.webp";
import floor from "./layers/floor.webp";
import grunge from "./layers/grunge.webp";
import shards from "./layers/shards.webp";
import letterA1 from "./letters/letter-01-A-ice.webp";
import letterR from "./letters/letter-02-R-cyan.webp";
import letterC from "./letters/letter-03-C-magenta.webp";
import letterA2 from "./letters/letter-04-A-yellow.webp";
import letterD from "./letters/letter-05-D-pink.webp";
import letterE from "./letters/letter-06-E-foil.webp";
import underwaterBackground from "./themes/underwater-bg.webp";
import underwaterRim from "./themes/underwater-rim.webp";
import winterBackground from "./themes/winter-bg.webp";
import winterClawHub from "./themes/winter/claw-hub.webp";
import winterClawProng from "./themes/winter/claw-prong.webp";
import winterPresent1Box from "./themes/winter/present-1-box.webp";
import winterPresent1Lid from "./themes/winter/present-1-lid.webp";
import winterPresent2Box from "./themes/winter/present-2-box.webp";
import winterPresent2Lid from "./themes/winter/present-2-lid.webp";
import winterPresent3Box from "./themes/winter/present-3-box.webp";
import winterPresent3Lid from "./themes/winter/present-3-lid.webp";
import winterPresent4Box from "./themes/winter/present-4-box.webp";
import winterPresent4Lid from "./themes/winter/present-4-lid.webp";
import winterPresent5Box from "./themes/winter/present-5-box.webp";
import winterPresent5Lid from "./themes/winter/present-5-lid.webp";
import winterPresent6Box from "./themes/winter/present-6-box.webp";
import winterPresent6Lid from "./themes/winter/present-6-lid.webp";
import winterSign from "./themes/winter/sign.webp";

export const layers = { arcadeLogo, floor, grunge, shards };

/** Order, timing and color from `assets/arcade-letters/letters.json`. */
export const wordmarkLetters = [
    { glyph: "A", src: letterA1, delayMs: 0, color: "#E9F9FF" },
    { glyph: "R", src: letterR, delayMs: 100, color: "#00E7F2" },
    { glyph: "C", src: letterC, delayMs: 200, color: "#F000EC" },
    { glyph: "A", src: letterA2, delayMs: 300, color: "#EEFF00" },
    { glyph: "D", src: letterD, delayMs: 400, color: "#F000EC" },
    { glyph: "E", src: letterE, delayMs: 500, color: "#FF79E9" },
] as const;

export const gameArt: Record<GameKind, string> = {
    "claw-machine": clawMachine,
    plinko,
    "scratch-and-win": scratchAndWin,
    "spin-wheel": spinWheel,
};

/** Art for game themes that need images (Spin to Win, Claw Machine). Neon themes are drawn in code. */
export const themeArt = {
    underwater: { background: underwaterBackground, rim: underwaterRim },
    winter: {
        background: winterBackground,
        sign: winterSign,
        clawHub: winterClawHub,
        clawProng: winterClawProng,
        /** Open box and its lid (with bow), cut apart so the lid can lift off. */
        presents: [
            { box: winterPresent1Box, lid: winterPresent1Lid },
            { box: winterPresent2Box, lid: winterPresent2Lid },
            { box: winterPresent3Box, lid: winterPresent3Lid },
            { box: winterPresent4Box, lid: winterPresent4Lid },
            { box: winterPresent5Box, lid: winterPresent5Lid },
            { box: winterPresent6Box, lid: winterPresent6Lid },
        ],
    },
};
