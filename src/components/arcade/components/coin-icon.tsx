import { useEffect, useId, useRef } from "react";
import { cx } from "@/utils/cx";

export interface CoinIconProps {
    /** Diameter in px. */
    size?: number;
    /** Turn on the spin. Off for empty balances; reduced motion leaves it face-on. */
    spinning?: boolean;
    className?: string;
}

// Drawing in a 20 × 20 box. The coin is 16 across with a 2.6-unit thick edge.
const R = 8;
const C = 10;
const THICK = 2.6;
// One loop: hold face-on, then ease through a full turn.
const HOLD_MS = 1300;
const TURN_MS = 1900;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const prefersReducedMotion = (el: Element | null) =>
    (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) || !!el?.closest('[data-reduced-motion="true"]');

/**
 * Arcade token: a simple coin (rim, inner ring, center bar) that turns like a real one.
 * It holds face-on, eases through a full turn showing its thick edge, and settles again; the
 * face darkens as it turns away from the light. Drawn as vector each frame (no CSS 3D), so it
 * stays crisp at icon sizes. Colors come from `currentColor`.
 */
export const CoinIcon = ({ size = 16, spinning = true, className }: CoinIconProps) => {
    const uid = useId().replace(/:/g, "");
    const svgRef = useRef<SVGSVGElement>(null);
    const faceRef = useRef<SVGGElement>(null);
    const shadeRef = useRef<SVGCircleElement>(null);
    const backRef = useRef<SVGEllipseElement>(null);
    const bandRef = useRef<SVGRectElement>(null);

    useEffect(() => {
        const draw = (angle: number) => {
            const c = Math.cos(angle);
            const s = Math.sin(angle);
            const half = (THICK / 2) * s;
            const sx = Math.max(Math.abs(c), 0.02);
            // Front face shifts toward the viewer's side, the back of the edge the other way.
            faceRef.current?.setAttribute("transform", `translate(${C + half} ${C}) scale(${sx} 1)`);
            shadeRef.current?.setAttribute("opacity", String((1 - Math.abs(c)) * 0.5));
            backRef.current?.setAttribute("cx", String(C - half));
            backRef.current?.setAttribute("rx", String(R * sx));
            bandRef.current?.setAttribute("x", String(C - Math.abs(half)));
            bandRef.current?.setAttribute("width", String(Math.abs(half) * 2));
        };
        draw(0);
        if (!spinning || prefersReducedMotion(svgRef.current)) return;
        let frame = 0;
        const start = performance.now();
        const step = (now: number) => {
            const t = (now - start) % (HOLD_MS + TURN_MS);
            draw(t < HOLD_MS ? 0 : easeInOut((t - HOLD_MS) / TURN_MS) * Math.PI * 2);
            frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [spinning]);

    return (
        <svg
            ref={svgRef}
            viewBox="0 0 20 20"
            width={size}
            height={size}
            aria-hidden="true"
            focusable="false"
            className={cx("shrink-0 overflow-visible", className)}
        >
            <defs>
                <clipPath id={`${uid}-face`}>
                    <circle r={R} />
                </clipPath>
                {/* Edge: the far face's outline plus the band between the two faces. Updated each frame. */}
                <g id={`${uid}-edge`}>
                    <ellipse ref={backRef} cx={C} cy={C} rx={R} ry={R} />
                    <rect ref={bandRef} x={C} y={C - R} width="0" height={R * 2} />
                </g>
            </defs>
            {/* The edge in the coin's color, darkened so it reads as the side */}
            <use href={`#${uid}-edge`} fill="currentColor" />
            <use href={`#${uid}-edge`} fill="rgb(0 0 0 / 0.4)" />
            {/* Face */}
            <g ref={faceRef} transform={`translate(${C} ${C})`}>
                <circle r={R} fill="currentColor" />
                <g clipPath={`url(#${uid}-face)`}>
                    <circle r={R - 0.5} fill="none" stroke="rgb(0 0 0 / 0.28)" strokeWidth="1" />
                    <circle r="4.8" fill="none" stroke="rgb(0 0 0 / 0.45)" strokeWidth="1.2" />
                    <rect x="-0.85" y="-3" width="1.7" height="6" rx="0.85" fill="rgb(0 0 0 / 0.58)" />
                    <path d="M -5.2 -1.6 A 5.4 5.4 0 0 1 -1.6 -5.2" fill="none" stroke="rgb(255 255 255 / 0.65)" strokeWidth="1" strokeLinecap="round" />
                    <circle ref={shadeRef} r={R} fill="#000" opacity="0" />
                </g>
            </g>
        </svg>
    );
};
