/**
 * WINTER-SNOW
 * -----------
 * Gentle snowfall behind the Claw Machine's Winter Holiday theme: soft round flakes in three
 * depths (small, slow and faint far away; larger, quicker and brighter up close), each drifting
 * side to side as it falls.
 *
 * Drawn on a 2D canvas like the Underwater bubbles. Cost is kept low:
 * - capped at 30 frames per second and drawn at 1× pixels;
 * - paused while the tab is hidden or the stage is off screen;
 * - reduced motion draws one still frame;
 * - sits in the backdrop layer, behind the cabinet and panels, and never takes pointer events.
 *
 * TO REMOVE: delete this file, then search the codebase for "WINTER-SNOW" and delete each
 * marked line or block (the `snow` field in claw-themes.ts and the render in claw-machine-screen.tsx).
 */
import { useEffect, useRef } from "react";
import { cx } from "@/utils/cx";

interface Flake {
    x: number;
    y: number;
    r: number;
    speed: number;
    sway: number;
    rate: number;
    phase: number;
    alpha: number;
}

const FPS = 30;

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** About one flake per 9,000 px² of screen, 60 to 180 in all. */
const countFor = (w: number, h: number) => Math.max(60, Math.min(180, Math.round((w * h) / 9000)));

/** Three depths: far (55%), middle (33%), near (12%). Nearer flakes are bigger, faster and brighter. */
const makeFlake = (w: number, h: number, y = -10 - Math.random() * h * 0.2): Flake => {
    const roll = Math.random();
    const depth = roll < 0.55 ? 0 : roll < 0.88 ? 1 : 2;
    const r = [0.8, 1.6, 2.6][depth] + Math.random() * [0.6, 0.8, 1.2][depth];
    return {
        x: Math.random() * w,
        y,
        r,
        speed: [14, 26, 42][depth] + Math.random() * 10,
        sway: [6, 12, 20][depth] * (0.6 + Math.random() * 0.8),
        rate: 0.4 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
        alpha: [0.45, 0.7, 0.9][depth],
    };
};

export interface WinterSnowProps {
    /** Draw one still frame instead of animating. OS-level reduced motion is always honored. */
    reducedMotion?: boolean;
    className?: string;
}

/** WINTER-SNOW: the animated snowfall layer. Fills its (positioned) parent. */
export const WinterSnow = ({ reducedMotion, className }: WinterSnowProps) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) return;

        let w = 0;
        let h = 0;
        let flakes: Flake[] = [];
        let frame = 0;
        let last = 0;
        let time = 0;
        let visible = true;
        const still = reducedMotion || prefersReducedMotion();

        const draw = () => {
            ctx.clearRect(0, 0, w, h);
            for (const f of flakes) {
                const x = f.x + Math.sin(time * f.rate + f.phase) * f.sway;
                // Soft edge: a bright core fading out.
                const g = ctx.createRadialGradient(x, f.y, 0, x, f.y, f.r * 1.8);
                g.addColorStop(0, `rgba(255,255,255,${f.alpha})`);
                g.addColorStop(0.5, `rgba(240,248,255,${f.alpha * 0.6})`);
                g.addColorStop(1, "rgba(240,248,255,0)");
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(x, f.y, f.r * 1.8, 0, Math.PI * 2);
                ctx.fill();
            }
        };

        const step = (now: number) => {
            frame = requestAnimationFrame(step);
            if (now - last < 1000 / FPS) return;
            const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
            last = now;
            time += dt;
            for (let i = 0; i < flakes.length; i++) {
                const f = flakes[i];
                f.y += f.speed * dt;
                if (f.y > h + 10) flakes[i] = makeFlake(w, h);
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
            // Spread over the whole height to start, so it's already snowing on load.
            flakes = Array.from({ length: countFor(w, h) }, () => makeFlake(w, h, Math.random() * h));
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
