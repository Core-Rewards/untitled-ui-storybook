import { forwardRef, useId, useImperativeHandle, useRef } from "react";
import { cx } from "@/utils/cx";
import type { SpinWheelConfig, SpinWheelSlice } from "../../api/types";
import { sfx } from "../../sound/arcade-sound";
import { useWheelSpin } from "./use-wheel-spin";
import { sliceStep } from "./wheel-engine";
import type { SpinWheelTheme } from "./wheel-themes";

export interface SpinWheelHandle {
    /** Spin until slice `index` is under the pointer. Resolves when the wheel has stopped. */
    spin: (index: number) => Promise<void>;
}

export interface SpinWheelProps {
    config: SpinWheelConfig;
    theme: SpinWheelTheme;
    /** Largest width in px. The wheel shrinks to fit its container below this. */
    maxSize?: number;
    reducedMotion?: boolean;
    className?: string;
}

const C = 500; // center of the 1000 × 1000 drawing

/** Point on a circle of radius r, `deg` clockwise from straight up. */
const polar = (r: number, deg: number) => {
    const a = (deg * Math.PI) / 180;
    return [C + r * Math.sin(a), C - r * Math.cos(a)] as const;
};

const slicePath = (r: number, from: number, to: number) => {
    const [x0, y0] = polar(r, from);
    const [x1, y1] = polar(r, to);
    return `M ${C} ${C} L ${x0} ${y0} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x1} ${y1} Z`;
};

const sliceName = (s: SpinWheelSlice) => (s.type === "points" ? `${s.label} points` : s.label);

/** Long prize names go on two lines, split at the space nearest the middle, so they can stay large. */
const captionLines = (text: string) => {
    if (text.length <= 8 || !text.includes(" ")) return [text];
    const spaces = [...text.matchAll(/ /g)].map((m) => m.index!);
    const cut = spaces.reduce((best, i) => (Math.abs(i - text.length / 2) < Math.abs(best - text.length / 2) ? i : best));
    return [text.slice(0, cut), text.slice(cut + 1)];
};

/**
 * The Spin to Win wheel. Draws the slices, the round prize badges, the rim and the
 * pointer for the given theme, and spins to a slice on request. It never picks the
 * prize: the screen asks the server, then calls `spin(index)`.
 *
 * Every badge is white with a themed ring, so merchandise JPGs on white sit in it
 * cleanly, and points slices use the same badge with the number inside.
 */
export const SpinWheel = forwardRef<SpinWheelHandle, SpinWheelProps>(({ config, theme, maxSize = 620, reducedMotion, className }, ref) => {
    const uid = useId().replace(/:/g, "");
    const { slices } = config;
    const n = slices.length;
    const step = sliceStep(n);
    const R = theme.faceRadius;

    const pointerRef = useRef<SVGGElement>(null);
    const flick = () => {
        pointerRef.current?.animate([{ transform: "rotate(-14deg)" }, { transform: "rotate(0deg)" }], { duration: 140, easing: "ease-out" });
    };
    const { faceRef, spin, spinning, winner } = useWheelSpin({
        config,
        reducedMotion,
        onEdge: () => {
            sfx.tick();
            flick();
        },
    });

    useImperativeHandle(ref, () => ({ spin }), [spin]);

    // Badge sits about 60% of the way out; it grows to fill the slice but never past 17% of the face.
    const badgeCenter = R * 0.6;
    const badgeR = Math.min(R * 0.17, badgeCenter * Math.sin((step * Math.PI) / 360) * 0.86);
    const ringW = badgeR * 0.15;
    const captionR = badgeCenter - badgeR - ringW - R * 0.07;
    /** Room for text at radius r: the slice's width there, less a margin. */
    const widthAt = (r: number) => 2 * r * Math.tan((step * Math.PI) / 360) * 0.9;
    const captionBase = R * 0.072;
    const neon = theme.rim.kind === "bulbs";

    const pointerTip = C - R + 46;
    const bulbCount = 24;

    return (
        <div className={cx("relative aspect-square w-full", className)} style={{ maxWidth: maxSize }}>
            {/* Face: slices, lines and badges. Only this layer turns. */}
            <svg
                viewBox="0 0 1000 1000"
                className="absolute inset-0 size-full overflow-visible"
                role="img"
                aria-label={`Prize wheel with ${n} slices: ${slices.map(sliceName).join(", ")}.`}
            >
                <defs>
                    <clipPath id={`${uid}-badge`}>
                        <circle cx={C} cy={C - badgeCenter} r={badgeR - ringW / 2} />
                    </clipPath>
                    <radialGradient id={`${uid}-shade`}>
                        <stop offset="55%" stopColor="#000" stopOpacity="0" />
                        <stop offset="100%" stopColor="#000" stopOpacity={neon ? 0.35 : 0.14} />
                    </radialGradient>
                </defs>

                <g
                    ref={faceRef}
                    style={{
                        transformOrigin: `${C}px ${C}px`,
                        transformBox: "view-box",
                    }}
                >
                    {slices.map((_, i) => (
                        <path key={`fill-${i}`} d={slicePath(R, (i - 0.5) * step, (i + 0.5) * step)} fill={theme.sliceFills[i % theme.sliceFills.length]} />
                    ))}
                    {/* Edge shading so the face reads as a disc, not a flat pie. */}
                    <circle cx={C} cy={C} r={R} fill={`url(#${uid}-shade)`} />
                    {winner !== null && (
                        <path
                            d={slicePath(R, (winner - 0.5) * step, (winner + 0.5) * step)}
                            fill={theme.winGlow}
                            className="animate-pulse motion-reduce:animate-none"
                        />
                    )}
                    <g style={theme.sliceGlow ? { filter: `drop-shadow(0 0 6px ${theme.sliceGlow})` } : undefined}>
                        {slices.map((_, i) => {
                            const [x, y] = polar(R, (i + 0.5) * step);
                            return <line key={`edge-${i}`} x1={C} y1={C} x2={x} y2={y} stroke={theme.sliceStroke} strokeWidth={theme.sliceStrokeWidth} />;
                        })}
                    </g>

                    {slices.map((slice, i) => {
                        const ring = theme.badgeRings[i % theme.badgeRings.length];
                        const isPoints = slice.type === "points" || !slice.imageUrl;
                        const lines = captionLines(slice.type === "points" ? "PTS" : slice.label);
                        // Each line sits a little nearer the hub than the one before, where the slice is narrower.
                        const captionSize = Math.max(
                            15,
                            Math.min(captionBase, ...lines.map((line, k) => widthAt(captionR - k * captionBase * 1.05) / Math.max(3, line.length * 0.52))),
                        );
                        const number = slice.label;
                        const numberSize = badgeR * (number.length <= 3 ? 0.92 : number.length === 4 ? 0.74 : 0.6);
                        const isWinner = winner === i;
                        return (
                            <g key={`slice-${i}`} transform={`rotate(${i * step} ${C} ${C})`}>
                                <g
                                    style={{
                                        filter: neon ? `drop-shadow(0 0 10px ${ring})` : "drop-shadow(0 4px 6px rgb(20 40 50 / 0.25))",
                                        transformOrigin: `${C}px ${C - badgeCenter}px`,
                                        transformBox: "view-box",
                                        transform: isWinner ? "scale(1.12)" : undefined,
                                        transition: "transform 300ms cubic-bezier(.2,1.4,.4,1)",
                                    }}
                                >
                                    <circle cx={C} cy={C - badgeCenter} r={badgeR} fill="#fff" stroke={ring} strokeWidth={ringW} />
                                    {isPoints ? (
                                        <text
                                            x={C}
                                            y={C - badgeCenter + numberSize * 0.34}
                                            textAnchor="middle"
                                            fill={theme.badgeInk}
                                            fontSize={numberSize}
                                            className="font-arcade-display font-black italic"
                                        >
                                            {number}
                                        </text>
                                    ) : (
                                        <image
                                            href={slice.imageUrl}
                                            x={C - badgeR * 0.72}
                                            y={C - badgeCenter - badgeR * 0.72}
                                            width={badgeR * 1.44}
                                            height={badgeR * 1.44}
                                            preserveAspectRatio="xMidYMid meet"
                                            clipPath={`url(#${uid}-badge)`}
                                        />
                                    )}
                                </g>
                                <text
                                    textAnchor="middle"
                                    fill={theme.captionColor}
                                    fontSize={captionSize}
                                    className="font-arcade-display font-extrabold tracking-wide uppercase italic"
                                    style={neon ? { filter: "drop-shadow(0 0 6px rgb(0 0 0 / 0.6))" } : undefined}
                                >
                                    {lines.map((line, k) => (
                                        <tspan key={k} x={C} y={C - captionR + captionSize * (0.35 + k * 1.05)}>
                                            {line}
                                        </tspan>
                                    ))}
                                </text>
                            </g>
                        );
                    })}
                </g>
            </svg>

            {/* Rim art sits over the face edge. */}
            {theme.rim.kind === "image" && (
                <img src={theme.rim.src} alt="" aria-hidden="true" draggable={false} className="pointer-events-none absolute inset-0 size-full select-none" />
            )}

            {/* Rim (drawn), hub and pointer: they stay still while the face turns. */}
            <svg viewBox="0 0 1000 1000" aria-hidden="true" className="pointer-events-none absolute inset-0 size-full overflow-visible">
                <defs>
                    <linearGradient id={`${uid}-pointer`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={theme.pointer.from} />
                        <stop offset="100%" stopColor={theme.pointer.to} />
                    </linearGradient>
                </defs>

                {theme.rim.kind === "bulbs" && (
                    <g>
                        <circle cx={C} cy={C} r={(500 + R) / 2} fill="none" stroke={theme.rim.band} strokeWidth={500 - R} />
                        <circle
                            cx={C}
                            cy={C}
                            r={496}
                            fill="none"
                            stroke={theme.rim.outerStroke}
                            strokeWidth={6}
                            style={{
                                filter: `drop-shadow(0 0 12px ${theme.rim.outerStroke})`,
                            }}
                        />
                        <circle
                            cx={C}
                            cy={C}
                            r={R + 2}
                            fill="none"
                            stroke={theme.rim.innerStroke}
                            strokeWidth={5}
                            style={{
                                filter: `drop-shadow(0 0 10px ${theme.rim.innerStroke})`,
                            }}
                        />
                        {Array.from({ length: bulbCount }, (_, i) => {
                            const [x, y] = polar((500 + R) / 2, (i * 360) / bulbCount);
                            const color = theme.rim.kind === "bulbs" ? theme.rim.bulbs[i % theme.rim.bulbs.length] : "#fff";
                            return (
                                <circle
                                    key={i}
                                    cx={x}
                                    cy={y}
                                    r={11}
                                    fill={color}
                                    className="animate-arcade-bulb"
                                    style={{
                                        filter: `drop-shadow(0 0 8px ${color})`,
                                        // Alternate bulbs blink in turn; the chase speeds up while the wheel spins.
                                        animationDelay: `${(i % 2) * (spinning ? 0.12 : 0.6)}s`,
                                        animationDuration: spinning ? "0.24s" : "1.2s",
                                    }}
                                />
                            );
                        })}
                    </g>
                )}

                {/* Hub */}
                <g style={neon ? { filter: `drop-shadow(0 0 14px ${theme.hub.stroke})` } : { filter: "drop-shadow(0 4px 8px rgb(20 40 50 / 0.3))" }}>
                    <circle cx={C} cy={C} r={R * 0.13} fill={theme.hub.fill} stroke={theme.hub.stroke} strokeWidth={8} />
                    <circle cx={C} cy={C} r={R * 0.055} fill={theme.hub.inner} />
                </g>

                {/* Pointer, pivoting from its top so each slice edge flicks it. */}
                <g
                    ref={pointerRef}
                    style={{
                        transformOrigin: `${C}px ${pointerTip - 118}px`,
                        transformBox: "view-box",
                        filter: theme.pointer.glow ? `drop-shadow(0 0 10px ${theme.pointer.glow})` : undefined,
                    }}
                >
                    <path
                        d={`M ${C - 30} ${pointerTip - 120} H ${C + 30} V ${pointerTip - 58} H ${C + 52} L ${C} ${pointerTip} L ${C - 52} ${pointerTip - 58} H ${C - 30} Z`}
                        fill={`url(#${uid}-pointer)`}
                        stroke={theme.pointer.stroke}
                        strokeWidth={5}
                        strokeLinejoin="round"
                    />
                </g>
            </svg>
        </div>
    );
});

SpinWheel.displayName = "SpinWheel";
