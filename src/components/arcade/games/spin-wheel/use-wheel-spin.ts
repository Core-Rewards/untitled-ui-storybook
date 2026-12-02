import { useCallback, useEffect, useRef, useState } from "react";
import type { SpinWheelConfig } from "../../api/types";
import { SPIN_DURATION_MS, edgeIndex, spinEase, targetRotation } from "./wheel-engine";

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export interface WheelSpinOptions {
    config: SpinWheelConfig;
    reducedMotion?: boolean;
    /** Length of a full spin. */
    durationMs?: number;
    /** Minimum full turns before it stops. */
    turns?: number;
    /** Called each time a slice edge passes the pointer (tick sound, pointer flick). */
    onEdge?: () => void;
}

/**
 * The spin animation shared by the main wheel and the Spin 5 mini wheels. Writes the
 * rotation straight to `faceRef` each frame, so React never re-renders mid-spin.
 */
export const useWheelSpin = ({ config, reducedMotion, durationMs = SPIN_DURATION_MS, turns = 5, onEdge }: WheelSpinOptions) => {
    const n = config.slices.length;
    const faceRef = useRef<SVGGElement>(null);
    const rotation = useRef(0);
    const frame = useRef(0);
    const onEdgeRef = useRef(onEdge);
    useEffect(() => {
        onEdgeRef.current = onEdge;
    }, [onEdge]);
    const [spinning, setSpinning] = useState(false);
    // The win belongs to the slices it was won on, so a new config shows no winner.
    const [win, setWin] = useState<{ config: SpinWheelConfig; index: number } | null>(null);
    const winner = win?.config === config ? win.index : null;

    useEffect(() => () => cancelAnimationFrame(frame.current), []);

    const apply = (r: number) => {
        if (faceRef.current) faceRef.current.style.transform = `rotate(${r}deg)`;
    };

    const spin = useCallback(
        (index: number) =>
            new Promise<void>((resolve) => {
                cancelAnimationFrame(frame.current);
                const from = rotation.current;
                const to = targetRotation(from, index, n, { turns });
                setWin(null);
                setSpinning(true);
                const finish = () => {
                    rotation.current = to;
                    apply(to);
                    setSpinning(false);
                    setWin({ config, index });
                    resolve();
                };
                const reduced = reducedMotion || prefersReducedMotion();
                // Reduced motion: no long spin, just a short turn straight to the result.
                const length = reduced ? 450 : durationMs;
                const start = performance.now();
                const begin = reduced ? to - 40 : from;
                let lastEdge = edgeIndex(begin, n);
                const tick = (now: number) => {
                    const t = Math.min(1, (now - start) / length);
                    const r = begin + (to - begin) * (reduced ? 1 - Math.pow(1 - t, 3) : spinEase(t));
                    apply(r);
                    if (!reduced) {
                        const edge = edgeIndex(r, n);
                        if (edge !== lastEdge) {
                            lastEdge = edge;
                            onEdgeRef.current?.();
                        }
                    }
                    if (t < 1) frame.current = requestAnimationFrame(tick);
                    else finish();
                };
                frame.current = requestAnimationFrame(tick);
            }),
        [n, config, reducedMotion, durationMs, turns],
    );

    return { faceRef, spin, spinning, winner };
};
