/**
 * The wireframe globe and small accent glyphs drawn behind the supplier logos
 * (SupplierSphere version A). Everything sits on, or just off, the same unit
 * sphere as the logos and turns with them, so the lines and glyphs read as one
 * object with the logos riding on it.
 */

type Vec3 = [number, number, number];

export type GlyphKind = "cross" | "square" | "grid" | "ring";

interface Glyph {
    p: Vec3;
    kind: GlyphKind;
    /** RGB triple, e.g. "73, 107, 63". */
    color: string;
    /** Size in CSS px at the front of the globe. */
    size: number;
    /** Twinkle phase and rate, so glyphs don't pulse in step. */
    phase: number;
    rate: number;
}

export interface GlobeScene {
    /** Meridians and parallels only, each as points on the unit sphere. */
    curves: Vec3[][];
    glyphs: Glyph[];
}

export interface GlobeColors {
    line: string;
    glyphs: string[];
}

/** Brand-leaning defaults for a light panel: muted AD green lines with green, gold and grey accents. */
export const DEFAULT_GLOBE_COLORS: GlobeColors = {
    line: "73, 107, 63",
    glyphs: ["73, 107, 63", "73, 107, 63", "242, 169, 30", "102, 112, 133"],
};

const SEGMENTS = 96;
const DEG = Math.PI / 180;
/** Line alpha at the very front of the globe, before `intensity`. */
const LINE_ALPHA = 0.18;
/** Line alpha is bucketed into this many steps so each frame strokes a handful of paths, not one per segment. */
const ALPHA_STEPS = 16;

/**
 * How visible something is at a given depth (0 = far side, 1 = nearest). Logos and lines share it, so the
 * grid fades out exactly where the logos do: solid across the front face, a faint hint at the back.
 */
export function depthFade(depth: number): number {
    const f = Math.min(1, Math.max(0, (depth - 0.2) / 0.6));
    return 0.05 + 0.95 * f * f * (3 - 2 * f);
}

/** Small seeded PRNG so the glyph layout is the same on every visit. */
function mulberry32(seed: number) {
    return () => {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function fromLatLon(lat: number, lon: number, r = 1): Vec3 {
    const c = Math.cos(lat);
    return [Math.cos(lon) * c * r, Math.sin(lat) * r, Math.sin(lon) * c * r];
}

function parallel(lat: number): Vec3[] {
    return Array.from({ length: SEGMENTS + 1 }, (_, i) => fromLatLon(lat, (i / SEGMENTS) * Math.PI * 2));
}

function meridian(lon: number): Vec3[] {
    return Array.from({ length: SEGMENTS + 1 }, (_, i) => fromLatLon(-Math.PI / 2 + (i / SEGMENTS) * Math.PI, lon));
}

export function buildGlobeScene(colors: GlobeColors = DEFAULT_GLOBE_COLORS, glyphCount = 34, seed = 7): GlobeScene {
    const lats = [-62, -36, -12, 12, 36, 62];
    // Vertical lines (meridians every 30°) and horizontal lines (parallels) only.
    const curves: Vec3[][] = [...Array.from({ length: 12 }, (_, k) => meridian(k * 30 * DEG)), ...lats.map((lat) => parallel(lat * DEG))];

    const rand = mulberry32(seed);
    const glyphs: Glyph[] = [];
    const kinds: GlyphKind[] = ["cross", "cross", "square", "square", "grid", "ring"];

    for (let i = 0; i < glyphCount; i++) {
        let p: Vec3;
        const roll = rand();
        if (roll < 0.45) {
            // On a grid intersection, so some glyphs sit right on the lines.
            p = fromLatLon(lats[Math.floor(rand() * lats.length)] * DEG, Math.floor(rand() * 12) * 30 * DEG);
        } else if (roll < 0.8) {
            // Anywhere on the surface.
            p = fromLatLon(Math.asin(rand() * 2 - 1), rand() * Math.PI * 2);
        } else {
            // Floating just off the surface, among the logos.
            p = fromLatLon(Math.asin(rand() * 2 - 1), rand() * Math.PI * 2, 1.06 + rand() * 0.1);
        }
        const kind = kinds[Math.floor(rand() * kinds.length)];
        glyphs.push({
            p,
            kind,
            color: colors.glyphs[Math.floor(rand() * colors.glyphs.length)],
            size: kind === "grid" ? 11 : kind === "cross" ? 10 : kind === "ring" ? 7 : 5,
            phase: rand() * Math.PI * 2,
            rate: 0.6 + rand() * 0.9,
        });
    }

    return { curves, glyphs };
}

export interface GlobeFrame {
    /** Spin about Y, as cos/sin. */
    cosA: number;
    sinA: number;
    /** Fixed tilt about X, as cos/sin. */
    cosT: number;
    sinT: number;
    /** Globe radius in CSS px. */
    radius: number;
    /** Canvas size in CSS px. */
    width: number;
    height: number;
    dpr: number;
    /** Seconds, for the twinkle. Pass 0 to hold every glyph steady. */
    time: number;
    /** Overall strength, 0–1. */
    intensity: number;
}

function project(p: Vec3, f: GlobeFrame): Vec3 {
    const [px, py, pz] = p;
    const x = px * f.cosA + pz * f.sinA;
    const z1 = -px * f.sinA + pz * f.cosA;
    const y = py * f.cosT - z1 * f.sinT;
    const z = py * f.sinT + z1 * f.cosT;
    return [x, y, z];
}

export function drawGlobe(ctx: CanvasRenderingContext2D, scene: GlobeScene, colors: GlobeColors, f: GlobeFrame) {
    const { dpr, width, height, radius: R, intensity } = f;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (!R) return;
    const cx = width / 2;
    const cy = height / 2;

    ctx.lineWidth = 1;
    ctx.lineCap = "round";

    // Each segment takes the same depth fade as the logos, so lines dim as they turn away with them.
    // Segments are grouped by alpha step and each group is stroked as one path.
    const paths = Array.from({ length: ALPHA_STEPS }, () => new Path2D());
    for (const curve of scene.curves) {
        let prev = project(curve[0], f);
        for (let i = 1; i < curve.length; i++) {
            const q = project(curve[i], f);
            const depth = ((prev[2] + q[2]) / 2 + 1) / 2;
            const step = Math.min(ALPHA_STEPS - 1, Math.floor(depthFade(depth) * ALPHA_STEPS));
            paths[step].moveTo(cx + prev[0] * R, cy + prev[1] * R);
            paths[step].lineTo(cx + q[0] * R, cy + q[1] * R);
            prev = q;
        }
    }
    for (let step = 0; step < ALPHA_STEPS; step++) {
        const alpha = LINE_ALPHA * ((step + 0.5) / ALPHA_STEPS) * intensity;
        ctx.strokeStyle = `rgba(${colors.line}, ${alpha.toFixed(3)})`;
        ctx.stroke(paths[step]);
    }

    for (const g of scene.glyphs) {
        const [x, y, z] = project(g.p, f);
        const depth = (z + 1) / 2;
        const twinkle = f.time ? 0.7 + 0.3 * Math.sin(f.time * g.rate * 2 + g.phase) : 1;
        const alpha = (0.12 + 0.68 * depth * depth) * twinkle * intensity;
        const s = g.size * (0.55 + 0.45 * depth);
        const gx = cx + x * R;
        const gy = cy + y * R;
        const color = `rgba(${g.color}, ${alpha.toFixed(3)})`;

        switch (g.kind) {
            case "cross": {
                const h = s / 2;
                ctx.strokeStyle = color;
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(gx - h, gy - h);
                ctx.lineTo(gx + h, gy + h);
                ctx.moveTo(gx + h, gy - h);
                ctx.lineTo(gx - h, gy + h);
                ctx.stroke();
                ctx.lineWidth = 1;
                break;
            }
            case "square":
                ctx.fillStyle = color;
                ctx.fillRect(gx - s / 2, gy - s / 2, s, s);
                break;
            case "grid": {
                ctx.fillStyle = color;
                const cell = s / 3;
                const dot = Math.max(1, cell * 0.7);
                for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) ctx.fillRect(gx - s / 2 + c * cell, gy - s / 2 + r * cell, dot, dot);
                break;
            }
            case "ring":
                ctx.strokeStyle = color;
                ctx.beginPath();
                ctx.arc(gx, gy, s / 2, 0, Math.PI * 2);
                ctx.stroke();
                break;
        }
    }
}
