/**
 * UNDERWATER-BUBBLES
 * ------------------
 * Translucent bubbles drifting up behind the Spin to Win Underwater theme: a thin bright rim,
 * a highlight dot, small and medium sizes only, a gentle side-to-side wobble, and the odd
 * cluster of two or three rising together.
 *
 * Drawn on a 2D canvas (no WebGL): with no large lens bubbles there's no background bending
 * to compute, so a shader isn't needed. Cost is kept low:
 * - capped at 30 frames per second and drawn at 1× pixels (soft bubbles don't need retina);
 * - paused while the tab is hidden or the stage is off screen;
 * - reduced motion draws one still frame;
 * - sits in the backdrop layer, behind the wheel and panels, and never takes pointer events.
 *
 * TO REMOVE: delete this file, then search the codebase for "UNDERWATER-BUBBLES" and delete each
 * marked line or block (the `bubbles` field in wheel-themes.ts and the render in spin-wheel-screen.tsx).
 */
import { useEffect, useRef } from "react";
import { cx } from "@/utils/cx";

interface Bubble {
    x: number;
    y: number;
    r: number;
    /** Rise speed in px/s. */
    speed: number;
    /** Wobble amplitude (px), rate and phase. */
    wobble: number;
    rate: number;
    phase: number;
}

const FPS = 30;

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** About one bubble per 55,000 px² of screen, 12 to 26 in all. */
const countFor = (w: number, h: number) => Math.max(12, Math.min(26, Math.round((w * h) / 55000)));

/** 70% small (5–11 px radius), 30% medium (12–22 px). */
const randomRadius = () => (Math.random() < 0.7 ? 5 + Math.random() * 6 : 12 + Math.random() * 10);

const makeBubble = (w: number, h: number, y = h + 30 + Math.random() * h * 0.3, x = Math.random() * w, r = randomRadius()): Bubble => ({
    x,
    y,
    r,
    // Smaller bubbles rise a little faster, as they wobble less.
    speed: 16 + (22 - r) * 0.9 + Math.random() * 8,
    wobble: 3 + Math.random() * 7,
    rate: 0.6 + Math.random() * 0.9,
    phase: Math.random() * Math.PI * 2,
});

/** A small group rising together: 2 or 3 bubbles touching, sharing speed and wobble. */
const makeCluster = (w: number, h: number, y?: number): Bubble[] => {
    const lead = makeBubble(w, h, y);
    const size = 2 + Math.round(Math.random());
    const group = [lead];
    for (let i = 1; i < size; i++) {
        const prev = group[i - 1];
        const r = 5 + Math.random() * 8;
        const angle = Math.PI * (0.15 + Math.random() * 0.7) * (Math.random() < 0.5 ? 1 : -1);
        group.push({ ...lead, r, x: prev.x + Math.sin(angle) * (prev.r + r) * 0.92, y: prev.y + Math.cos(angle) * (prev.r + r) * 0.92 });
    }
    return group;
};

const drawBubble = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number) => {
    ctx.globalAlpha = alpha;

    // Film: clear in the middle, brighter toward the rim, like looking through more soap at the edge.
    const film = ctx.createRadialGradient(x, y, r * 0.55, x, y, r);
    film.addColorStop(0, "rgba(255,255,255,0)");
    film.addColorStop(0.8, "rgba(225,250,255,0.10)");
    film.addColorStop(1, "rgba(235,252,255,0.38)");
    ctx.fillStyle = film;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Thin bright rim.
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.strokeStyle = "rgba(240,253,255,0.75)";
    ctx.stroke();

    // Faint darker line along the bottom so bubbles still read against pale water.
    ctx.lineWidth = Math.max(0.8, r * 0.06);
    ctx.strokeStyle = "rgba(10,60,70,0.28)";
    ctx.beginPath();
    ctx.arc(x, y, r * 0.9, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();

    // Highlight dot, upper left, and a faint glint lower right.
    const hx = x - r * 0.42;
    const hy = y - r * 0.42;
    const hl = ctx.createRadialGradient(hx, hy, 0, hx, hy, r * 0.28);
    hl.addColorStop(0, "rgba(255,255,255,0.95)");
    hl.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hl;
    ctx.beginPath();
    ctx.arc(hx, hy, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath();
    ctx.arc(x + r * 0.45, y + r * 0.4, Math.max(0.8, r * 0.08), 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
};

export interface UnderwaterBubblesProps {
    /** Draw one still frame instead of animating. OS-level reduced motion is always honored. */
    reducedMotion?: boolean;
    className?: string;
}

/** UNDERWATER-BUBBLES: the animated bubble layer. Fills its (positioned) parent. */
export const UnderwaterBubbles = ({ reducedMotion, className }: UnderwaterBubblesProps) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) return;

        let w = 0;
        let h = 0;
        let bubbles: Bubble[] = [];
        let frame = 0;
        let last = 0;
        let time = 0;
        let visible = true;
        const still = reducedMotion || prefersReducedMotion();

        const seed = () => {
            bubbles = [];
            const target = countFor(w, h);
            while (bubbles.length < target) {
                // Spread across the whole height to start, so the screen isn't empty on load.
                const y = Math.random() * h;
                bubbles.push(...(Math.random() < 0.15 ? makeCluster(w, h, y) : [makeBubble(w, h, y)]));
            }
        };

        const draw = () => {
            ctx.clearRect(0, 0, w, h);
            for (const b of bubbles) {
                const x = b.x + Math.sin(time * b.rate + b.phase) * b.wobble;
                // Fade in from the bottom and out near the top.
                const fadeIn = Math.min(1, (h - b.y) / 80);
                const fadeOut = Math.min(1, (b.y + b.r) / 120);
                const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
                if (alpha > 0) drawBubble(ctx, x, b.y, b.r, alpha);
            }
        };

        const step = (now: number) => {
            frame = requestAnimationFrame(step);
            if (now - last < 1000 / FPS) return;
            const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
            last = now;
            time += dt;
            for (let i = 0; i < bubbles.length; i++) {
                const b = bubbles[i];
                b.y -= b.speed * dt;
                if (b.y < -b.r * 2) {
                    // Respawn below the screen; now and then as a small cluster.
                    if (Math.random() < 0.12) {
                        const group = makeCluster(w, h);
                        bubbles.splice(i, 1, ...group.slice(0, 1));
                        if (bubbles.length < countFor(w, h) + 4) bubbles.push(...group.slice(1));
                    } else {
                        bubbles[i] = makeBubble(w, h);
                    }
                }
            }
            draw();
        };

        const start = () => {
            cancelAnimationFrame(frame);
            if (still || !visible || document.hidden) return;
            last = 0;
            frame = requestAnimationFrame(step);
        };

        const resize = new ResizeObserver(([entry]) => {
            w = Math.round(entry.contentRect.width);
            h = Math.round(entry.contentRect.height);
            canvas.width = w;
            canvas.height = h;
            seed();
            draw();
            start();
        });
        resize.observe(canvas);

        const intersection = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            start();
        });
        intersection.observe(canvas);

        const onVisibility = () => start();
        document.addEventListener("visibilitychange", onVisibility);

        return () => {
            cancelAnimationFrame(frame);
            resize.disconnect();
            intersection.disconnect();
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, [reducedMotion]);

    return <canvas ref={canvasRef} aria-hidden="true" className={cx("pointer-events-none absolute inset-0 size-full", className)} />;
};
