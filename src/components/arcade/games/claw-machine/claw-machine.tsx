import { forwardRef, useCallback, useEffect, useId, useImperativeHandle, useRef, useState } from "react";
import { cx } from "@/utils/cx";
import { sfx } from "../../sound/arcade-sound";
import { ItemPatterns, ItemShape } from "./claw-items";
import { type ClawItem, makeItem, makePile, mulberry32, scaleItem } from "./claw-pile";
import type { ArtImage, ClawTheme } from "./claw-themes";

export interface ClawMachineHandle {
    /** Stop the claw where it is (Drop was pressed). */
    lock: () => void;
    /** Let the claw glide again (the play failed before the grab). */
    unlock: () => void;
    /** Lower, grab what's under the claw, carry it to the chute and let go. Resolves with the item as it falls in. */
    grab: () => Promise<ClawItem>;
    /** Drop a fresh item into the gap and send the claw back to gliding. */
    restock: () => void;
}

export interface ClawMachineProps {
    theme: ClawTheme;
    /** Largest width in px. The cabinet shrinks to fit its container below this. */
    maxSize?: number;
    reducedMotion?: boolean;
    className?: string;
}

// Cabinet geometry, in a 1000 × 1140 drawing whose top edge is at y = -120 (the sign rises above the frame).
// The cabinet is all glass inside a frame: no base, so the pile fills the bottom of the window.
const VIEW_W = 1000;
const VIEW_H = 1140;
const VIEW_Y = -120;
const FRAME = { x0: 30, x1: 970, y0: 120, y1: 1010 };
const GLASS = { x0: 80, x1: 920, y0: 190, y1: 960 };
const RAIL_Y = 232;
const REST_Y = 390; // claw hinge height while gliding
const SWEEP = { min: 360, max: 870 };
const PILE = { left: 300, right: 908, floor: 952 };
const CHUTE = { x0: 100, x1: 282, top: 720, dropX: 191 };
const PRONG_LEN = 108;

// Where the prongs hinge and the cable meets the head, for the drawn claw and the painted one.
const DRAWN_CLAW = { hingeX: 24, hingeY: -8, cableY: -60 };
const ART_CLAW = { hingeX: 29, hingeY: 0, cableY: -118, hubW: 66, hubTop: 0.91, prongLen: 104, prongPivot: 0.07 };

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * The Claw Machine cabinet. The claw glides along the rail until `lock()`; `grab()` then
 * picks up the topmost item under it and delivers it to the prize chute. It never decides
 * the prize: every item is wrapped, and the screen reveals the server's prize when it opens.
 */
export const ClawMachine = forwardRef<ClawMachineHandle, ClawMachineProps>(({ theme, maxSize = 560, reducedMotion, className }, ref) => {
    const uid = useId().replace(/:/g, "");
    const [items, setItems] = useState<ClawItem[]>(() => makePile(theme, PILE.left, PILE.right, PILE.floor));
    const [held, setHeld] = useState<ClawItem | null>(null);
    const [prevTheme, setPrevTheme] = useState(theme);
    if (prevTheme !== theme) {
        // A new theme refills the cabinet with its own items.
        setPrevTheme(theme);
        setItems(makePile(theme, PILE.left, PILE.right, PILE.floor));
        setHeld(null);
    }

    const svgRef = useRef<SVGSVGElement>(null);
    const clawRef = useRef<SVGGElement>(null);
    const carriageRef = useRef<SVGGElement>(null);
    const cableRef = useRef<SVGLineElement>(null);
    const prongL = useRef<SVGGElement>(null);
    const prongR = useRef<SVGGElement>(null);
    const heldRef = useRef<SVGGElement>(null);
    const itemsRef = useRef(items);
    useEffect(() => {
        itemsRef.current = items;
    }, [items]);

    // Everything the animation writes, outside React so a frame never re-renders.
    const s = useRef({
        x: (SWEEP.min + SWEEP.max) / 2,
        y: REST_Y,
        open: 0.35,
        hx: 0,
        hy: 0,
        hrot: 0,
        mode: "sweep" as "sweep" | "locked" | "busy",
        phase: 0,
        taken: null as ClawItem | null,
    });
    const frame = useRef(0);
    const still = reducedMotion || prefersReducedMotion();
    const speed = still ? 0.3 : 1; // reduced motion: same moves, much shorter

    const clawArt = theme.art?.claw;
    const look = clawArt ? ART_CLAW : DRAWN_CLAW;
    const paint = useCallback(() => {
        const st = s.current;
        clawRef.current?.setAttribute("transform", `translate(${st.x} ${st.y})`);
        carriageRef.current?.setAttribute("transform", `translate(${st.x} 0)`);
        cableRef.current?.setAttribute("x1", String(st.x));
        cableRef.current?.setAttribute("x2", String(st.x));
        cableRef.current?.setAttribute("y2", String(st.y + look.cableY));
        // Prongs swing about their hinges: open spreads the tips, grip closes them around an item.
        const angle = lerp(-6, 30, st.open);
        prongL.current?.setAttribute("transform", `translate(${-look.hingeX} ${look.hingeY}) rotate(${angle})`);
        prongR.current?.setAttribute("transform", `translate(${look.hingeX} ${look.hingeY}) rotate(${-angle})`);
        heldRef.current?.setAttribute("transform", `translate(${st.hx} ${st.hy}) rotate(${st.hrot})`);
    }, [look]);

    const tween = useCallback(
        (ms: number, fn: (t: number) => void) =>
            new Promise<void>((resolve) => {
                const start = performance.now();
                const step = (now: number) => {
                    const t = Math.min(1, (now - start) / (ms * speed));
                    fn(t);
                    paint();
                    if (t < 1) frame.current = requestAnimationFrame(step);
                    else resolve();
                };
                frame.current = requestAnimationFrame(step);
            }),
        [paint, speed],
    );

    // Gliding: a smooth back-and-forth, or for reduced motion a hop between five lanes.
    const sweep = useCallback(() => {
        cancelAnimationFrame(frame.current);
        const st = s.current;
        st.mode = "sweep";
        let last = 0;
        let hopAt = 0;
        const lanes = [0, 1, 2, 3, 4].map((i) => lerp(SWEEP.min, SWEEP.max, i / 4));
        const step = (now: number) => {
            if (st.mode !== "sweep") return;
            if (still) {
                if (now - hopAt > 900) {
                    hopAt = now;
                    st.phase = (Math.round(st.phase) + 1) % lanes.length;
                    st.x = lanes[st.phase];
                }
            } else {
                const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
                st.phase += dt * 1.9;
                st.x = lerp(SWEEP.min, SWEEP.max, (Math.sin(st.phase) + 1) / 2);
            }
            last = now;
            paint();
            frame.current = requestAnimationFrame(step);
        };
        frame.current = requestAnimationFrame(step);
    }, [paint, still]);

    useEffect(() => {
        paint();
        sweep();
        return () => cancelAnimationFrame(frame.current);
    }, [paint, sweep]);

    const grab = useCallback(async () => {
        const st = s.current;
        st.mode = "busy";
        cancelAnimationFrame(frame.current);

        // The topmost item whose span is under the claw; if the claw is over a gap, the nearest one.
        const pile = itemsRef.current;
        const under = pile.filter((it) => Math.abs(it.x - st.x) < it.w / 2 + 18);
        const target = (under.length ? under : pile).reduce((best, it) =>
            under.length ? (it.y - it.h < best.y - best.h ? it : best) : Math.abs(it.x - st.x) < Math.abs(best.x - st.x) ? it : best,
        );
        const top = target.y - target.h;
        const reachY = top + Math.min(target.h * 0.45, 46) - PRONG_LEN + 18;

        sfx.drop();
        await tween(220, (t) => (st.open = lerp(0.35, 1, t)));
        const fromX = st.x;
        await tween(900, (t) => {
            const e = easeInOut(t);
            st.y = lerp(REST_Y, reachY, e);
            st.x = lerp(fromX, target.x, e * 0.6 + 0.4 * t); // drift a touch toward the item's center
        });
        await tween(260, (t) => (st.open = lerp(1, 0.18, t)));
        sfx.click();

        // Take it out of the pile and hang it from the claw.
        st.taken = target;
        st.hx = target.x;
        st.hy = target.y;
        st.hrot = target.rot;
        const dy = target.y - st.y;
        setHeld(target);
        setItems((list) => list.filter((it) => it.id !== target.id));
        await new Promise((r) => requestAnimationFrame(r));

        await tween(900, (t) => {
            const e = easeInOut(t);
            st.y = lerp(reachY, REST_Y, e);
            st.hy = st.y + dy;
            st.hx = st.x;
            st.hrot = target.rot * (1 - e) + Math.sin(t * Math.PI * 4) * 4 * (1 - t); // a little wobble on the way up
        });
        const liftX = st.x;
        await tween(760, (t) => {
            const e = easeInOut(t);
            st.x = lerp(liftX, CHUTE.dropX, e);
            st.hx = st.x;
            st.hrot = Math.sin(e * Math.PI * 2) * 5 * (1 - e);
        });
        await tween(180, (t) => (st.open = lerp(0.18, 1, t)));
        sfx.drop();
        // Let go: it falls into the chute and disappears behind the front panel.
        const fallFrom = st.hy;
        await tween(420, (t) => {
            st.hy = lerp(fallFrom, GLASS.y1 + target.h + 40, t * t);
            st.hrot = t * 14;
        });
        setHeld(null);
        st.taken = target;
        return target;
    }, [tween]);

    const restock = useCallback(() => {
        const st = s.current;
        const gap = st.taken;
        st.taken = null;
        if (gap) {
            const fresh = makeItem(theme, gap.x, gap.y, mulberry32(Date.now()));
            if (gap.y < PILE.floor) {
                if (fresh.sprite !== undefined) scaleItem(fresh, Math.min(1, gap.w / fresh.w, gap.h / fresh.h));
                else {
                    fresh.w = Math.min(fresh.w, gap.w);
                    fresh.h = Math.min(fresh.h, gap.h);
                }
            }
            setItems((list) => [...list, fresh]);
            requestAnimationFrame(() => {
                svgRef.current?.querySelector(`[data-item="${fresh.id}"]`)?.animate([{ transform: "translateY(-560px)" }, { transform: "translateY(0)" }], {
                    duration: still ? 1 : 620,
                    easing: "cubic-bezier(.55,0,.7,1.35)",
                });
            });
        }
        // Back to the middle with the claw half open, then glide again.
        const fromX = st.x;
        tween(600, (t) => {
            st.x = lerp(fromX, (SWEEP.min + SWEEP.max) / 2, easeInOut(t));
            st.open = lerp(1, 0.35, t);
        }).then(() => {
            st.phase = 0;
            sweep();
        });
    }, [theme, tween, sweep, still]);

    useImperativeHandle(
        ref,
        () => ({
            lock: () => {
                s.current.mode = "locked";
                cancelAnimationFrame(frame.current);
            },
            unlock: () => sweep(),
            grab,
            restock,
        }),
        [grab, restock, sweep],
    );

    const c = theme.cabinet;
    const neon = theme.id === "neon";
    const bulbs = Array.from({ length: 18 }, (_, i) => i);
    const sprites = theme.art?.presents;
    const sign = theme.art?.sign;

    return (
        <div className={cx("relative w-full", className)} style={{ maxWidth: maxSize, aspectRatio: `${VIEW_W} / ${VIEW_H}` }}>
            <svg
                ref={svgRef}
                viewBox={`0 ${VIEW_Y} ${VIEW_W} ${VIEW_H}`}
                className="absolute inset-0 size-full overflow-visible"
                role="img"
                aria-label={`Claw machine full of ${theme.item === "present" ? "wrapped presents" : "prize capsules"}`}
            >
                <defs>
                    <ItemPatterns uid={uid} />
                    <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0" stopColor={c.bodyDark} />
                        <stop offset="0.12" stopColor={c.body} />
                        <stop offset="0.88" stopColor={c.body} />
                        <stop offset="1" stopColor={c.bodyDark} />
                    </linearGradient>
                    <linearGradient id={`${uid}-back`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor={c.glassBack} />
                        <stop offset="1" stopColor={c.glassBackLow} />
                    </linearGradient>
                    <radialGradient id={`${uid}-spot`} cx="0.5" cy="0" r="0.75">
                        <stop offset="0" stopColor="#fff" stopOpacity={neon ? 0.16 : 0.22} />
                        <stop offset="1" stopColor="#fff" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id={`${uid}-metal`} x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0" stopColor={theme.claw.metalDark} />
                        <stop offset="0.45" stopColor={theme.claw.metal} />
                        <stop offset="1" stopColor={theme.claw.metalDark} />
                    </linearGradient>
                    <radialGradient id={`${uid}-frost`} cx="0" cy="0" r="1">
                        <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
                        <stop offset="0.5" stopColor="#eaf4ff" stopOpacity="0.18" />
                        <stop offset="1" stopColor="#eaf4ff" stopOpacity="0" />
                    </radialGradient>
                    <clipPath id={`${uid}-glass`}>
                        <rect x={GLASS.x0} y={GLASS.y0} width={GLASS.x1 - GLASS.x0} height={GLASS.y1 - GLASS.y0} rx="18" />
                    </clipPath>
                </defs>

                {/* Frame around the window */}
                <g style={c.glow ? { filter: `drop-shadow(0 0 22px ${c.glow})` } : { filter: "drop-shadow(0 24px 30px rgb(0 0 0 / 0.45))" }}>
                    <rect
                        x={FRAME.x0}
                        y={FRAME.y0}
                        width={FRAME.x1 - FRAME.x0}
                        height={FRAME.y1 - FRAME.y0}
                        rx="34"
                        fill={`url(#${uid}-body)`}
                        stroke={c.trim}
                        strokeWidth="8"
                    />
                </g>
                <rect
                    x={GLASS.x0 - 16}
                    y={GLASS.y0 - 16}
                    width={GLASS.x1 - GLASS.x0 + 32}
                    height={GLASS.y1 - GLASS.y0 + 32}
                    rx="26"
                    fill="none"
                    stroke={c.trim}
                    strokeOpacity="0.45"
                    strokeWidth="3"
                />
                {/* Corner bolts */}
                {[
                    [FRAME.x0 + 26, FRAME.y0 + 26],
                    [FRAME.x1 - 26, FRAME.y0 + 26],
                    [FRAME.x0 + 26, FRAME.y1 - 26],
                    [FRAME.x1 - 26, FRAME.y1 - 26],
                ].map(([x, y]) => (
                    <g key={`${x}-${y}`}>
                        <circle cx={x} cy={y} r="11" fill={c.trim} />
                        <circle cx={x - 3} cy={y - 3} r="4" fill="#fff" opacity="0.5" />
                    </g>
                ))}

                {/* Glass case: back wall, rail, pile, claw */}
                <g clipPath={`url(#${uid}-glass)`}>
                    <rect x={GLASS.x0} y={GLASS.y0} width={GLASS.x1 - GLASS.x0} height={GLASS.y1 - GLASS.y0} fill={`url(#${uid}-back)`} />
                    {/* Soft spotlight from the top */}
                    <rect x={GLASS.x0} y={GLASS.y0} width={GLASS.x1 - GLASS.x0} height={GLASS.y1 - GLASS.y0} fill={`url(#${uid}-spot)`} />
                    {/* Floor */}
                    <rect x={GLASS.x0} y={PILE.floor - 4} width={GLASS.x1 - GLASS.x0} height={GLASS.y1 - PILE.floor + 4} fill={c.floor} opacity="0.9" />

                    {/* Rail and carriage */}
                    <rect x={GLASS.x0 + 10} y={RAIL_Y - 10} width={GLASS.x1 - GLASS.x0 - 20} height="20" rx="10" fill={`url(#${uid}-metal)`} />
                    <g ref={carriageRef}>
                        <rect x="-46" y={RAIL_Y - 22} width="92" height="44" rx="12" fill={theme.claw.metalDark} stroke={theme.claw.accent} strokeWidth="5" />
                    </g>
                    <line ref={cableRef} x1="0" y1={RAIL_Y + 16} x2="0" y2={REST_Y - 60} stroke={theme.claw.cable} strokeWidth="6" />

                    {/* Pile */}
                    {items.map((it) => (
                        <g key={it.id} data-item={it.id}>
                            <g transform={`translate(${it.x} ${it.y}) rotate(${it.rot})`}>
                                <ItemShape item={it} kind={theme.item} uid={uid} sprites={sprites} />
                            </g>
                        </g>
                    ))}

                    {/* The item in the claw */}
                    {held && (
                        <g ref={heldRef} transform={`translate(${held.x} ${held.y}) rotate(${held.rot})`}>
                            <ItemShape item={held} kind={theme.item} uid={uid} sprites={sprites} />
                        </g>
                    )}

                    {/* Claw: head with two hinged prongs */}
                    {clawArt ? (
                        <g ref={clawRef}>
                            <g ref={prongL}>
                                <ArtProng img={clawArt.prong} side={-1} />
                            </g>
                            <g ref={prongR}>
                                <ArtProng img={clawArt.prong} side={1} />
                            </g>
                            <image
                                href={clawArt.hub.src}
                                x={-ART_CLAW.hubW / 2}
                                y={-((ART_CLAW.hubW * clawArt.hub.h) / clawArt.hub.w) * ART_CLAW.hubTop}
                                width={ART_CLAW.hubW}
                                height={(ART_CLAW.hubW * clawArt.hub.h) / clawArt.hub.w}
                            />
                        </g>
                    ) : (
                        <g ref={clawRef}>
                            <rect x="-40" y="-64" width="80" height="54" rx="14" fill={`url(#${uid}-metal)`} />
                            <rect x="-40" y="-40" width="80" height="10" fill={theme.claw.accent} />
                            <circle cx="0" cy="-14" r="9" fill={theme.claw.metalDark} />
                            <g ref={prongL}>
                                <Prong side={-1} uid={uid} theme={theme} />
                            </g>
                            <g ref={prongR}>
                                <Prong side={1} uid={uid} theme={theme} />
                            </g>
                        </g>
                    )}

                    {/* Chute: the front panel hides prizes as they fall in */}
                    <g>
                        <rect x={CHUTE.x0} y={CHUTE.top} width={CHUTE.x1 - CHUTE.x0} height={GLASS.y1 - CHUTE.top} fill={c.chute} opacity="0.55" />
                        <rect x={CHUTE.x0 - 6} y={CHUTE.top} width={CHUTE.x1 - CHUTE.x0 + 12} height="16" rx="8" fill={c.trim} />
                        <rect x={CHUTE.x0} y={CHUTE.top + 120} width={CHUTE.x1 - CHUTE.x0} height={GLASS.y1 - CHUTE.top - 120} fill={c.body} />
                        <text
                            x={(CHUTE.x0 + CHUTE.x1) / 2}
                            y={CHUTE.top + 190}
                            textAnchor="middle"
                            fontSize="34"
                            fill={c.trim}
                            className="font-arcade-display font-black tracking-wider uppercase italic"
                        >
                            Prize
                        </text>
                    </g>

                    {/* Glass: a diagonal reflection, and frost in the corners for winter */}
                    <path
                        d={`M ${GLASS.x0 + 120} ${GLASS.y0} L ${GLASS.x0 + 220} ${GLASS.y0} L ${GLASS.x0 + 40} ${GLASS.y1} L ${GLASS.x0 - 60} ${GLASS.y1} Z`}
                        fill="#fff"
                        opacity="0.05"
                    />
                    <path
                        d={`M ${GLASS.x1 - 140} ${GLASS.y0} L ${GLASS.x1 - 110} ${GLASS.y0} L ${GLASS.x1 - 290} ${GLASS.y1} L ${GLASS.x1 - 320} ${GLASS.y1} Z`}
                        fill="#fff"
                        opacity="0.04"
                    />
                    {c.frost && (
                        <g>
                            <circle cx={GLASS.x0} cy={GLASS.y0} r="230" fill={`url(#${uid}-frost)`} />
                            <circle cx={GLASS.x1} cy={GLASS.y0} r="200" fill={`url(#${uid}-frost)`} />
                            <circle cx={GLASS.x0} cy={GLASS.y1} r="170" fill={`url(#${uid}-frost)`} />
                            <circle cx={GLASS.x1} cy={GLASS.y1} r="230" fill={`url(#${uid}-frost)`} />
                        </g>
                    )}
                </g>
                <rect
                    x={GLASS.x0}
                    y={GLASS.y0}
                    width={GLASS.x1 - GLASS.x0}
                    height={GLASS.y1 - GLASS.y0}
                    rx="18"
                    fill="none"
                    stroke={c.glassEdge}
                    strokeWidth="5"
                />

                {/* Marquee sign with chasing bulbs: a painted board, or drawn for neon */}
                {sign ? (
                    <PaintedSign sign={sign} text={theme.marquee} textColor={c.marqueeText} lights={c.lights} />
                ) : (
                    <g>
                        <rect x="70" y="-60" width="860" height="210" rx="32" fill={c.marqueeBg} stroke={c.trim} strokeWidth="8" />
                        {[-38, 128].map((cy) =>
                            bulbs.map((i) => {
                                const color = c.lights[i % c.lights.length];
                                return (
                                    <circle
                                        key={`${cy}-${i}`}
                                        cx={110 + i * (780 / (bulbs.length - 1))}
                                        cy={cy}
                                        r="7"
                                        fill={color}
                                        className="animate-arcade-bulb"
                                        style={{ filter: `drop-shadow(0 0 6px ${color})`, animationDelay: `${(i % 2) * 0.6}s` }}
                                    />
                                );
                            }),
                        )}
                        <text
                            x="500"
                            y="76"
                            textAnchor="middle"
                            fontSize={theme.marquee.length > 12 ? 76 : 88}
                            fill={c.marqueeText}
                            className="font-arcade-display font-black tracking-wide uppercase italic"
                            style={{ filter: `drop-shadow(0 0 10px ${c.marqueeText})` }}
                        >
                            {theme.marquee}
                        </text>
                    </g>
                )}

                {/* Pine garland swagged under the marquee, with bulbs */}
                {c.garland && (
                    <g>
                        <path
                            d="M 60 168 Q 170 222 280 172 Q 390 222 500 172 Q 610 222 720 172 Q 830 222 940 168"
                            fill="none"
                            stroke={c.garland.leafDark}
                            strokeWidth="30"
                            strokeLinecap="round"
                        />
                        <path
                            d="M 60 168 Q 170 222 280 172 Q 390 222 500 172 Q 610 222 720 172 Q 830 222 940 168"
                            fill="none"
                            stroke={c.garland.leaf}
                            strokeWidth="18"
                            strokeDasharray="3 9"
                            strokeLinecap="round"
                        />
                        {[115, 225, 335, 445, 555, 665, 775, 885].map((x, i) => {
                            const y = 172 + Math.sin(((x - 60) / 220) * Math.PI) ** 2 * 30 + 18;
                            const color = c.garland!.bulbs[i % c.garland!.bulbs.length];
                            return (
                                <g key={x}>
                                    <rect x={x - 5} y={y - 16} width="10" height="9" rx="2" fill="#3a3a3a" />
                                    <ellipse
                                        cx={x}
                                        cy={y}
                                        rx="9"
                                        ry="12"
                                        fill={color}
                                        className="animate-arcade-bulb"
                                        style={{ filter: `drop-shadow(0 0 8px ${color})`, animationDelay: `${i * 0.3}s`, animationDuration: "2.4s" }}
                                    />
                                </g>
                            );
                        })}
                    </g>
                )}
            </svg>
        </div>
    );
});

ClawMachine.displayName = "ClawMachine";

/** A painted prong, pivoting at its knuckle. The right one is the left one mirrored. */
const ArtProng = ({ img, side }: { img: ArtImage; side: -1 | 1 }) => {
    const h = ART_CLAW.prongLen;
    const w = (h * img.w) / img.h;
    return (
        <g transform={side === 1 ? "scale(-1 1)" : undefined}>
            <image href={img.src} x={-w / 2} y={-h * ART_CLAW.prongPivot} width={w} height={h} />
        </g>
    );
};

/** A painted sign board with the marquee text in its blank panel and a row of chasing bulbs along the panel's top and bottom. */
const PaintedSign = ({
    sign,
    text,
    textColor,
    lights,
}: {
    sign: NonNullable<NonNullable<ClawTheme["art"]>["sign"]>;
    text: string;
    textColor: string;
    lights: string[];
}) => {
    const w = 820;
    const h = (w * sign.h) / sign.w;
    const x = (VIEW_W - w) / 2;
    const y = VIEW_Y + 8;
    const px0 = x + sign.panel.x0 * w;
    const px1 = x + sign.panel.x1 * w;
    const py0 = y + sign.panel.y0 * h;
    const py1 = y + sign.panel.y1 * h;
    const count = 16;
    return (
        <g style={{ filter: "drop-shadow(0 14px 18px rgb(0 0 0 / 0.45))" }}>
            <image href={sign.src} x={x} y={y} width={w} height={h} />
            {[py0 + 16, py1 - 16].map((cy) =>
                Array.from({ length: count }, (_, i) => {
                    const color = lights[i % lights.length];
                    return (
                        <circle
                            key={`${cy}-${i}`}
                            cx={px0 + 26 + (i * (px1 - px0 - 52)) / (count - 1)}
                            cy={cy}
                            r="6"
                            fill={color}
                            className="animate-arcade-bulb"
                            style={{ filter: `drop-shadow(0 0 6px ${color})`, animationDelay: `${(i % 2) * 0.6}s` }}
                        />
                    );
                }),
            )}
            <text
                x={(px0 + px1) / 2}
                y={(py0 + py1) / 2 + 30}
                textAnchor="middle"
                fontSize={text.length > 12 ? 76 : 86}
                fill={textColor}
                className="font-arcade-display font-black tracking-wide uppercase italic"
                style={{ filter: "drop-shadow(0 3px 0 rgb(0 0 0 / 0.35))" }}
            >
                {text}
            </text>
        </g>
    );
};

/** One claw prong, curving down and in from its hinge. `side` is -1 for left, 1 for right. */
const Prong = ({ side, uid, theme }: { side: -1 | 1; uid: string; theme: ClawTheme }) => (
    <>
        <path d={`M 0 0 C ${6 * side} 40 ${30 * side} 70 ${10 * side} 108`} fill="none" stroke={`url(#${uid}-metal)`} strokeWidth="13" strokeLinecap="round" />
        <path d={`M ${10 * side} 108 L ${-8 * side} 100`} stroke={theme.claw.metalDark} strokeWidth="11" strokeLinecap="round" />
    </>
);
