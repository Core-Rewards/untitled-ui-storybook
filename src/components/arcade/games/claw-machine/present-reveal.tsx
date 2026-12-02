import { useEffect, useId, useRef, useState } from "react";
import { cx } from "@/utils/cx";
import type { Prize } from "../../api/types";
import { sfx } from "../../sound/arcade-sound";
import { ItemPatterns, ItemShape } from "./claw-items";
import type { ClawItem } from "./claw-pile";
import type { ClawTheme } from "./claw-themes";

export interface PresentRevealProps {
    /** The present or capsule that was grabbed, drawn big. */
    item: ClawItem;
    prize: Prize;
    theme: ClawTheme;
    reducedMotion?: boolean;
    /** Fires once the reveal has finished (or was tapped to skip). */
    onDone: () => void;
}

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * The unwrapping moment: the grabbed present grows in, gives a shake, the lid pops off
 * with a burst of sparkles, and the prize rises out in a round white badge (the same frame
 * Spin to Win uses). Capsules split in two instead. Tap to skip.
 */
export const PresentReveal = ({ item, prize, theme, reducedMotion, onDone }: PresentRevealProps) => {
    const uid = useId().replace(/:/g, "");
    const still = reducedMotion || prefersReducedMotion();
    const [open, setOpen] = useState(still ? 1 : 0);
    const [shown, setShown] = useState(still);
    const shakeRef = useRef<SVGGElement>(null);
    const doneRef = useRef(onDone);
    useEffect(() => {
        doneRef.current = onDone;
    }, [onDone]);

    useEffect(() => {
        const timers: number[] = [];
        let frame = 0;
        if (still) {
            timers.push(window.setTimeout(() => doneRef.current(), 1600));
        } else {
            timers.push(
                window.setTimeout(() => {
                    shakeRef.current?.animate(
                        [
                            { transform: "rotate(0deg)" },
                            { transform: "rotate(-7deg)" },
                            { transform: "rotate(6deg)" },
                            { transform: "rotate(-5deg)" },
                            { transform: "rotate(3deg)" },
                            { transform: "rotate(0deg)" },
                        ],
                        { duration: 520, easing: "ease-in-out" },
                    );
                }, 360),
            );
            timers.push(
                window.setTimeout(() => {
                    sfx.land(true);
                    const start = performance.now();
                    const step = (now: number) => {
                        const t = Math.min(1, (now - start) / 420);
                        setOpen(1 - Math.pow(1 - t, 3));
                        if (t < 1) frame = requestAnimationFrame(step);
                    };
                    frame = requestAnimationFrame(step);
                    setShown(true);
                }, 940),
            );
            timers.push(window.setTimeout(() => doneRef.current(), 3200));
        }
        return () => {
            timers.forEach(clearTimeout);
            cancelAnimationFrame(frame);
        };
    }, [still]);

    const isPoints = prize.type === "points";
    // Draw the item big: scale so the box is about 300 units wide in a 600 × 600 stage.
    const scale = 300 / item.w;

    return (
        <button
            type="button"
            onClick={() => doneRef.current()}
            aria-label={`You won ${prize.label}. Continue.`}
            className="absolute inset-0 z-30 flex cursor-pointer flex-col items-center justify-center bg-black/35 outline-none duration-300 animate-in fade-in"
        >
            <div className="relative aspect-square w-[82%] max-w-[420px] duration-300 ease-[cubic-bezier(.2,1.4,.4,1)] animate-in zoom-in-50">
                <svg viewBox="0 0 600 600" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
                    <defs>
                        <ItemPatterns uid={uid} />
                    </defs>
                    {/* Burst of sparkles as it opens */}
                    {shown && !still && (
                        <g>
                            {Array.from({ length: 14 }, (_, i) => {
                                const a = (i / 14) * Math.PI * 2;
                                const color = theme.sparkles[i % theme.sparkles.length];
                                return (
                                    <g key={i} transform={`translate(300 300) rotate(${(a * 180) / Math.PI})`}>
                                        <path
                                            d="M 0 -10 L 3 -3 L 10 0 L 3 3 L 0 10 L -3 3 L -10 0 L -3 -3 Z"
                                            fill={color}
                                            style={{ filter: `drop-shadow(0 0 6px ${color})` }}
                                            className="duration-700 ease-out animate-out fill-mode-forwards fade-out"
                                        >
                                            <animateTransform
                                                attributeName="transform"
                                                type="translate"
                                                from="0 0"
                                                to={`${170 + (i % 3) * 40} 0`}
                                                dur="0.8s"
                                                fill="freeze"
                                            />
                                        </path>
                                    </g>
                                );
                            })}
                        </g>
                    )}
                    <g ref={shakeRef} style={{ transformOrigin: "300px 520px", transformBox: "view-box" }}>
                        <g
                            transform={`translate(300 520) scale(${scale})`}
                            opacity={
                                theme.item === "capsule"
                                    ? 1 - Math.max(0, open - 0.4) / 0.6
                                    : theme.art?.presents
                                      ? 1 // painted presents are open boxes: the prize rises out of a solid box
                                      : 1 - Math.max(0, open - 0.6) * 1.8
                            }
                        >
                            <ItemShape
                                item={item}
                                kind={theme.item}
                                uid={uid}
                                sprites={theme.art?.presents}
                                lidLift={theme.item === "present" ? open : 0}
                                split={theme.item === "capsule" ? open : 0}
                            />
                        </g>
                    </g>
                </svg>

                {/* The prize rises out in a round white badge */}
                <div
                    className={cx(
                        "absolute inset-x-0 top-[18%] flex flex-col items-center gap-3 transition-all duration-500 ease-[cubic-bezier(.2,1.4,.4,1)]",
                        shown ? "translate-y-0 opacity-100" : "translate-y-16 opacity-0",
                    )}
                >
                    <span className="grid size-36 place-items-center rounded-full bg-white shadow-xl ring-8 ring-white/40">
                        {isPoints ? (
                            <span className="font-arcade-display text-6xl leading-none font-black text-arcade-night italic tabular-nums">
                                {(prize.points ?? 0) >= 1000 ? `${(prize.points ?? 0) / 1000}K` : prize.points}
                            </span>
                        ) : prize.imageUrl ? (
                            <img src={prize.imageUrl} alt="" className="size-28 rounded-full object-contain p-2" />
                        ) : (
                            <span className="font-arcade-display text-3xl font-black text-arcade-night uppercase italic">Prize</span>
                        )}
                    </span>
                    <span className="font-arcade-display text-4xl leading-none font-black text-white uppercase italic drop-shadow-[0_2px_12px_rgb(0_0_0/0.6)]">
                        {isPoints ? `+${(prize.points ?? 0).toLocaleString()} pts` : prize.label}
                    </span>
                </div>
            </div>
            <span className="mt-2 font-arcade-mono text-[11px] tracking-[0.2em] text-white/70 uppercase">Tap to continue</span>
        </button>
    );
};
