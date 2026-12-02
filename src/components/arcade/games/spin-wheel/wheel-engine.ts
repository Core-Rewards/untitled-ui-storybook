/**
 * Spin to Win math, with no React or DOM so it's easy to test.
 *
 * Slice `i` is centered `i × step` degrees clockwise from the pointer at the
 * top when the wheel is at rest at 0°. Rotating the wheel clockwise by R moves
 * the slice under the pointer backwards, so slice `i` sits under the pointer
 * when R ≡ −i × step (mod 360).
 */
import type { Prize, SpinWheelConfig, SpinWheelSlice } from "../../api/types";

export const MIN_SLICES = 6;
export const MAX_SLICES = 12;

export const sliceStep = (count: number) => 360 / count;

const mod = (n: number, m: number) => ((n % m) + m) % m;

/**
 * Which slice to land on for a prize: the server's `presentation.wheelSlice` if it sent one,
 * else a random slice showing that prize id, else a random slice of its tier, else the
 * slice of the nearest tier.
 */
export const sliceForPrize = (config: SpinWheelConfig, prize: Prize, presentationSlice?: number, rand = Math.random): number => {
    const { slices } = config;
    if (presentationSlice !== undefined && presentationSlice >= 0 && presentationSlice < slices.length) return presentationSlice;
    const pick = (indexes: number[]) => indexes[Math.floor(rand() * indexes.length)];
    const all = slices.map((_, i) => i);
    const byId = prize.id ? all.filter((i) => slices[i].prizeId === prize.id) : [];
    if (byId.length) return pick(byId);
    if (prize.tier !== undefined) {
        const byTier = all.filter((i) => slices[i].tier === prize.tier);
        if (byTier.length) return pick(byTier);
        const nearest = Math.min(...slices.map((s) => Math.abs(s.tier - prize.tier!)));
        return pick(all.filter((i) => Math.abs(slices[i].tier - prize.tier!) === nearest));
    }
    // No id or tier: the most common prize (highest tier number).
    const common = Math.max(...slices.map((s) => s.tier));
    return pick(all.filter((i) => slices[i].tier === common));
};

/**
 * Rotation to stop at so `index` ends under the pointer, after at least `turns` full turns.
 * The stop point lands somewhere inside the slice (not dead center), so spins don't look canned.
 */
export const targetRotation = (current: number, index: number, count: number, { turns = 5, rand = Math.random } = {}) => {
    const step = sliceStep(count);
    const jitter = (rand() - 0.5) * step * 0.7;
    const want = -(index * step + jitter);
    return current + turns * 360 + mod(want - current, 360);
};

/** The slice under the pointer at rotation `r`. */
export const sliceAt = (r: number, count: number) => {
    const step = sliceStep(count);
    return mod(Math.round(mod(-r, 360) / step), count);
};

/** Which slice edge last passed the pointer. Changes once per edge, for the tick sound. */
export const edgeIndex = (r: number, count: number) => Math.floor((r + sliceStep(count) / 2) / sliceStep(count));

/** Fast start, long gentle stop, with a tiny settle at the end. */
export const spinEase = (t: number) => {
    if (t >= 1) return 1;
    // easeOutQuart, then a small overshoot-and-return in the last 6%.
    const base = 1 - Math.pow(1 - t, 4);
    const settle = t > 0.94 ? Math.sin(((t - 0.94) / 0.06) * Math.PI) * 0.0025 : 0;
    return base + settle;
};

export const SPIN_DURATION_MS = 5200;

/**
 * The bonus wheel's slices: the main wheel's points slices only (no merchandise),
 * repeated in order until there are at least six.
 */
export const miniWheelConfig = (main: SpinWheelConfig): SpinWheelConfig => {
    const points = main.slices.filter((s) => s.type === "points");
    const base: SpinWheelSlice[] = points.length ? points : [{ tier: 0, type: "points", label: "?" }];
    const slices: SpinWheelSlice[] = [];
    while (slices.length < MIN_SLICES) slices.push(...base);
    return { theme: main.theme, slices: slices.slice(0, Math.max(MIN_SLICES, Math.min(MAX_SLICES, slices.length))) };
};
