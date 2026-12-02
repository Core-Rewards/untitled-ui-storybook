import type { ClawTheme, PresentSprite } from "./claw-themes";

/**
 * Where a painted present's pieces go at width `w`, from its bottom center. The lid sits a little
 * down over the box's open top, so it covers the opening.
 */
export const presentLayout = (sprite: PresentSprite, w: number) => {
    const k = w / sprite.box.w;
    const boxH = sprite.box.h * k;
    const lidW = sprite.lid.w * k;
    const lidH = sprite.lid.h * k;
    const seat = boxH * 0.16;
    return { boxH, lidW, lidH, lidY: -boxH + seat - lidH, height: boxH - seat + lidH };
};

/** One present or capsule in the cabinet. Drawn from its bottom center, so it sits on whatever is below. */
export interface ClawItem {
    id: number;
    /** Bottom center in cabinet units. */
    x: number;
    y: number;
    w: number;
    h: number;
    wrap: string;
    ribbon: string;
    pattern: "plain" | "dots" | "stripes";
    /** Slight tilt in degrees, so the pile looks tossed in. */
    rot: number;
    /** Index into `theme.art.presents` when the theme has painted presents. */
    sprite?: number;
}

/** Scale an item evenly (painted presents keep their aspect ratio). */
export const scaleItem = (item: ClawItem, k: number) => {
    item.w *= k;
    item.h *= k;
};

/** Small seeded PRNG so each visit's pile is stable while it's on screen. */
export const mulberry32 = (seed: number) => () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

let nextId = 1;

/** A new item at bottom center (x, y). Capsules are round, so their height matches their width. */
export const makeItem = (theme: ClawTheme, x: number, y: number, rand: () => number): ClawItem => {
    const capsule = theme.item === "capsule";
    const sprites = theme.art?.presents;
    if (sprites?.length) {
        const sprite = Math.floor(rand() * sprites.length);
        const w = 118 + rand() * 32;
        return {
            id: nextId++,
            x,
            y,
            w,
            h: presentLayout(sprites[sprite], w).height,
            wrap: "",
            ribbon: "",
            pattern: "plain",
            rot: (rand() - 0.5) * 8,
            sprite,
        };
    }
    const w = capsule ? 118 + rand() * 30 : 116 + rand() * 50;
    const wrap = theme.wraps[Math.floor(rand() * theme.wraps.length)];
    const others = theme.ribbons.filter((r) => r.toLowerCase() !== wrap.toLowerCase());
    const ribbons = others.length ? others : theme.ribbons;
    return {
        id: nextId++,
        x,
        y,
        w,
        h: capsule ? w : 96 + rand() * 50,
        wrap,
        // Never a ribbon the same color as its wrap.
        ribbon: ribbons[Math.floor(rand() * ribbons.length)],
        pattern: capsule ? "plain" : (["plain", "dots", "stripes"] as const)[Math.floor(rand() * 3)],
        rot: (rand() - 0.5) * (capsule ? 0 : 10),
    };
};

/**
 * Fill the cabinet floor between `left` and `right`: a bottom row edge to edge, then a second
 * row resting across the gaps, so it reads as a heap rather than a shelf.
 */
export const makePile = (theme: ClawTheme, left: number, right: number, floor: number, seed = Date.now()): ClawItem[] => {
    const rand = mulberry32(seed);
    const items: ClawItem[] = [];
    let x = left;
    while (true) {
        const item = makeItem(theme, 0, floor, rand);
        if (x + item.w > right) break;
        item.x = x + item.w / 2;
        items.push(item);
        x += item.w - 6;
    }
    // Upper rows: an item over each join between neighbors in the row below, resting on the taller of the two.
    // Each row is a little smaller (and the top row a little sparser), so the pile tapers into a heap.
    let row = [...items];
    for (const [shrink, skip] of [
        [0.9, 0],
        [0.82, 0.2],
    ]) {
        const next: ClawItem[] = [];
        for (let i = 0; i < row.length - 1; i++) {
            const a = row[i];
            const b = row[i + 1];
            if (Math.abs(a.x - b.x) > (a.w + b.w) / 2 + 12 || rand() < skip) continue;
            const item = makeItem(theme, (a.x + b.x) / 2 + (rand() - 0.5) * 16, Math.min(a.y - a.h, b.y - b.h) + 8, rand);
            if (item.sprite !== undefined || theme.item === "capsule") scaleItem(item, shrink);
            else {
                item.w *= shrink;
                item.h *= shrink * 0.92;
            }
            next.push(item);
        }
        items.push(...next);
        row = next;
    }
    return items;
};
