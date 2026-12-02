import { useEffect, useRef, useState } from "react";
import { cx } from "@/utils/cx";
import type { SessionWinningsTotals } from "../api/use-session-winnings";

const COUNT_MS = 600;

/** Rolls the displayed number up to `target` whenever it grows. */
const useCountUp = (target: number, animate: boolean) => {
    const [shown, setShown] = useState(target);
    const current = useRef(target);

    useEffect(() => {
        const start = current.current;
        if (!animate || start === target) {
            current.current = target;
            return;
        }
        const startedAt = performance.now();
        let frame = 0;
        const tick = (now: number) => {
            const progress = Math.min(1, (now - startedAt) / COUNT_MS);
            const value = Math.round(start + (target - start) * (1 - (1 - progress) ** 3));
            current.current = value;
            setShown(value);
            if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [target, animate]);

    return animate ? shown : target;
};

export interface SessionWinningsProps {
    totals: SessionWinningsTotals;
    /** `stack` for the left column under the game title; `strip` for one centered row (phones and tablets). */
    layout?: "stack" | "strip";
    reducedMotion?: boolean;
    className?: string;
}

/**
 * "Won this session" strip for a game screen: points won in this game during the
 * visit, how many plays that took, and any non-points prizes. Hidden until the
 * first play lands.
 */
export const SessionWinnings = ({ totals, layout = "strip", reducedMotion, className }: SessionWinningsProps) => {
    const points = useCountUp(totals.points, !reducedMotion);
    if (totals.plays === 0) return null;
    const showPoints = totals.points > 0 || totals.prizes === 0;
    const prizes = totals.prizes > 0 ? `${showPoints ? "+ " : ""}${totals.prizes} ${totals.prizes === 1 ? "prize" : "prizes"}` : null;
    const plays = `${totals.plays} ${totals.plays === 1 ? "play" : "plays"}`;

    if (layout === "stack") {
        return (
            <div className={cx("flex w-full max-w-72 flex-col gap-2 px-5 py-4 arcade-panel", className)}>
                <span className="font-arcade-mono text-[11px] tracking-[0.2em] text-white/60 uppercase">Won this session</span>
                {showPoints && (
                    <span className="font-arcade-display text-5xl leading-none font-black text-white italic tabular-nums">
                        {points.toLocaleString("en-US")} <span className="text-2xl text-white/70">pts</span>
                    </span>
                )}
                <span className="font-arcade-mono text-[11px] tracking-[0.18em] text-white/60 uppercase">
                    {prizes && <span className="text-white">{prizes} · </span>}
                    {plays}
                </span>
            </div>
        );
    }

    return (
        <p
            className={cx(
                "flex w-full max-w-xl flex-wrap items-baseline justify-center gap-x-3 gap-y-1 px-5 py-3 font-arcade-mono text-[11px] tracking-[0.18em] uppercase arcade-panel",
                className,
            )}
        >
            <span className="text-white/60">Won this session</span>
            {/* A session of gear only reads "1 prize", not "0 pts + 1 prize". */}
            {showPoints && (
                <span className="text-xl leading-none font-bold tracking-[0.08em] text-white tabular-nums">
                    {points.toLocaleString("en-US")} <span className="text-sm">pts</span>
                </span>
            )}
            {prizes && <span className="text-white">{prizes}</span>}
            <span className="text-white/60">{plays}</span>
        </p>
    );
};
