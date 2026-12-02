import { forwardRef, useImperativeHandle } from "react";
import { cx } from "@/utils/cx";
import type { SpinWheelConfig } from "../../api/types";
import type { SpinWheelHandle } from "./spin-wheel";
import { useWheelSpin } from "./use-wheel-spin";
import { sliceStep } from "./wheel-engine";
import type { SpinWheelTheme } from "./wheel-themes";

const C = 500;
const R = 440; // face radius; 440–500 is the plain rim

const polar = (r: number, deg: number) => {
    const a = (deg * Math.PI) / 180;
    return [C + r * Math.sin(a), C - r * Math.cos(a)] as const;
};

const slicePath = (from: number, to: number) => {
    const [x0, y0] = polar(R, from);
    const [x1, y1] = polar(R, to);
    return `M ${C} ${C} L ${x0} ${y0} A ${R} ${R} 0 0 1 ${x1} ${y1} Z`;
};

export interface MiniWheelProps {
    config: SpinWheelConfig;
    theme: SpinWheelTheme;
    reducedMotion?: boolean;
    className?: string;
}

/**
 * A small, plain wheel for Spin 5's bonus spins: the theme's slice colors and a
 * simple rim, the points number in each slice, and a small pointer. Spins silently
 * and faster than the main wheel.
 */
export const MiniWheel = forwardRef<SpinWheelHandle, MiniWheelProps>(({ config, theme, reducedMotion, className }, ref) => {
    const { slices } = config;
    const step = sliceStep(slices.length);
    const { faceRef, spin, winner } = useWheelSpin({ config, reducedMotion, durationMs: 3600, turns: 4 });
    useImperativeHandle(ref, () => ({ spin }), [spin]);
    const neon = theme.rim.kind === "bulbs";
    const ink = neon ? theme.captionColor : theme.badgeInk;
    const labelSize = R * (slices.length <= 8 ? 0.24 : 0.19);

    return (
        <svg viewBox="-20 -60 1040 1080" aria-hidden="true" className={cx("overflow-visible", className)}>
            <g
                style={
                    theme.miniRim.glow ? { filter: `drop-shadow(0 0 18px ${theme.miniRim.glow})` } : { filter: "drop-shadow(0 8px 14px rgb(10 40 50 / 0.35))" }
                }
            >
                <circle cx={C} cy={C} r={470} fill={theme.miniRim.band} stroke={theme.miniRim.edge} strokeWidth={16} />
            </g>
            <g ref={faceRef} style={{ transformOrigin: `${C}px ${C}px`, transformBox: "view-box" }}>
                {slices.map((slice, i) => (
                    <g key={i}>
                        <path d={slicePath((i - 0.5) * step, (i + 0.5) * step)} fill={theme.sliceFills[i % theme.sliceFills.length]} />
                        {winner === i && (
                            <path d={slicePath((i - 0.5) * step, (i + 0.5) * step)} fill={theme.winGlow} className="animate-pulse motion-reduce:animate-none" />
                        )}
                        <text
                            transform={`rotate(${i * step} ${C} ${C})`}
                            x={C}
                            y={C - R * 0.62 + labelSize * 0.34}
                            textAnchor="middle"
                            fontSize={labelSize}
                            fill={ink}
                            className="font-arcade-display font-black italic"
                            style={neon ? { filter: "drop-shadow(0 0 8px rgb(0 0 0 / 0.7))" } : undefined}
                        >
                            {slice.label}
                        </text>
                    </g>
                ))}
                {slices.map((_, i) => {
                    const [x, y] = polar(R, (i + 0.5) * step);
                    return <line key={`edge-${i}`} x1={C} y1={C} x2={x} y2={y} stroke={theme.sliceStroke} strokeWidth={theme.sliceStrokeWidth * 2} />;
                })}
            </g>
            <circle cx={C} cy={C} r={70} fill={theme.hub.fill} stroke={theme.hub.stroke} strokeWidth={14} />
            <path
                d={`M ${C - 48} -40 H ${C + 48} V 30 H ${C + 80} L ${C} 120 L ${C - 80} 30 H ${C - 48} Z`}
                fill={theme.pointer.to}
                stroke={theme.pointer.stroke}
                strokeWidth={10}
                strokeLinejoin="round"
            />
        </svg>
    );
});

MiniWheel.displayName = "MiniWheel";
