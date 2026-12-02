import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cx } from "@/utils/cx";
import { IconCrown } from "@/components/arcade/components/arcade-icons";
import type { ArcadeGame, PlayResult, Prize } from "../../api/types";
import { ArcadeError } from "../../api/types";
import { useSessionWinnings } from "../../api/use-session-winnings";
import { ArcadeBackdrop } from "../../components/arcade-backdrop";
import { ArcadeButton } from "../../components/arcade-button";
import { ArcadeHeader, type ArcadeHeaderProps } from "../../components/arcade-header";
import { GameStage } from "../../components/game-stage";
import { PrizeModal } from "../../components/prize-modal";
import { SessionWinnings } from "../../components/session-winnings";
import { sfx } from "../../sound/arcade-sound";
import { MiniWheel } from "./mini-wheel";
import { SpinWheel, type SpinWheelHandle } from "./spin-wheel";
import { UnderwaterBubbles } from "./underwater-bubbles"; // UNDERWATER-BUBBLES
import { MAX_SLICES, MIN_SLICES, miniWheelConfig, sliceForPrize } from "./wheel-engine";
import { getWheelTheme } from "./wheel-themes";

export interface SpinWheelScreenProps {
    /** Handle the header's Achievements / Jackpot buttons (otherwise they link to `ARCADE_ROUTES`). */
    onNavigate?: ArcadeHeaderProps["onNavigate"];
    game: ArcadeGame;
    tokenBalance: number;
    /**
     * Spend one token. Resolve with the server's result; the wheel then spins to it. Reject with an `ArcadeError` to show a message.
     * Spin 5 calls it five times: once for the main wheel, and four times with `pointsOnly` for the bonus mini wheels.
     */
    onPlay: (options?: { pointsOnly?: boolean }) => Promise<PlayResult>;
    onBack?: () => void;
    /** Fires when a spin (or a whole Spin 5) lands, with the points won. The shell uses it for the "+N" counter. */
    onPointsWon?: (total: number) => void;
    /** Show the "Spin 5" button: the main wheel plus four points-only mini wheels. */
    allowMultiSpin?: boolean;
    /** Keep the "Won this session" total across a refresh or a trip back to the lobby. */
    rememberSessionWinnings?: boolean;
    reducedMotion?: boolean;
}

const BONUS_WHEELS = 4;
/** Where the bonus wheels pop up: the four corners around the main wheel. */
/** Where the bonus wheels pop up: the four corners around the main wheel, with the top pair clear of the header. */
const MINI_SPOTS = ["-left-[9%] top-[1%]", "-right-[9%] top-[1%]", "-left-[9%] -bottom-[3%]", "-right-[9%] -bottom-[3%]"];
/** Pop-in order: clockwise from the top left. */
const MINI_ORDER = [0, 1, 3, 2];
const MINI_POP_GAP_MS = 320;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface MiniSpin {
    slot: number;
    result: PlayResult;
    landed: boolean;
}

const tokenLabel = (n: number) => `Uses ${n} ${n === 1 ? "token" : "tokens"}`;
const errorCopy: Record<string, string> = {
    INSUFFICIENT_TOKENS: "You're out of tokens. New tokens arrive with program activity.",
    GAME_UNAVAILABLE: "The wheel is taking a break right now. Try another game.",
    ARCADE_DISABLED: "The Arcade is closed right now.",
    NETWORK: "We couldn't reach the Arcade. Your token wasn't spent. Try again.",
};

/** Wheel size that fits the viewport under the header and controls. */
const useWheelSize = () => {
    const calc = () => (typeof window === "undefined" ? 560 : Math.max(300, Math.min(620, window.innerHeight - 330)));
    const [size, setSize] = useState(calc);
    useEffect(() => {
        const on = () => setSize(calc());
        window.addEventListener("resize", on);
        return () => window.removeEventListener("resize", on);
    }, []);
    return size;
};

/**
 * Spin to Win. One token per spin; every slice is a prize. The server picks the
 * prize first and the wheel spins to a slice showing it. The theme (from the
 * game's `wheel.theme`) sets the background, slice colors, rim and pointer.
 */
export const SpinWheelScreen = ({
    game,
    tokenBalance,
    onPlay,
    onBack,
    onPointsWon,
    allowMultiSpin = true,
    rememberSessionWinnings = true,
    reducedMotion,
    onNavigate,
}: SpinWheelScreenProps) => {
    const wheel = game.wheel;
    const valid = !!wheel && wheel.slices.length >= MIN_SLICES && wheel.slices.length <= MAX_SLICES;
    const theme = getWheelTheme(wheel?.theme);
    const wheelRef = useRef<SpinWheelHandle>(null);
    const miniRefs = useRef<(SpinWheelHandle | null)[]>([]);
    const miniConfig = useMemo(() => (wheel ? miniWheelConfig(wheel) : undefined), [wheel]);
    const [minis, setMinis] = useState<MiniSpin[]>([]);
    const [minisLeaving, setMinisLeaving] = useState(false);
    const [busy, setBusy] = useState(false);
    const [prizeModal, setPrizeModal] = useState<Prize | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [lastWin, setLastWin] = useState<string>("");
    const wheelSize = useWheelSize();
    const { totals: sessionWinnings, record: recordWin } = useSessionWinnings(game.id, { persist: rememberSessionWinnings });

    const canSpin = !busy && valid && tokenBalance >= game.tokenCost;
    const canSpin5 = !busy && valid && tokenBalance >= game.tokenCost * (1 + BONUS_WHEELS);

    /**
     * Spin 5: the main wheel (any prize) plus four bonus mini wheels (points only) spin together.
     * When everything has stopped, the minis fade away and all five wins go into the pot at once.
     */
    const handleSpin5 = useCallback(async () => {
        if (!wheel || !miniConfig || busy) return;
        sfx.unlock();
        setBusy(true);
        setLastWin("");
        setError(null);
        const settled = await Promise.allSettled([onPlay(), ...Array.from({ length: BONUS_WHEELS }, () => onPlay({ pointsOnly: true }))]);
        const [main, ...bonus] = settled;
        const failed = settled.find((r): r is PromiseRejectedResult => r.status === "rejected");
        if (failed) {
            const code = failed.reason instanceof ArcadeError ? failed.reason.code : "NETWORK";
            setError(errorCopy[code] ?? errorCopy.NETWORK);
        }
        const spins: MiniSpin[] = bonus.flatMap((r, slot) => (r.status === "fulfilled" ? [{ slot, result: r.value, landed: false }] : []));

        // Pop the minis in one at a time, clockwise, each with a rising note; then spin everything.
        const ordered = MINI_ORDER.flatMap((slot) => spins.filter((m) => m.slot === slot));
        for (const [k, m] of ordered.entries()) {
            setMinis((current) => [...current, m]);
            sfx.pop(k);
            await wait(MINI_POP_GAP_MS);
        }
        await wait(200);
        const all: Promise<void>[] = [];
        if (main.status === "fulfilled") {
            all.push(wheelRef.current?.spin(sliceForPrize(wheel, main.value.prize, main.value.presentation?.wheelSlice)) ?? Promise.resolve());
        }
        spins.forEach((m, k) => {
            all.push(
                wait(k * 180)
                    .then(() => miniRefs.current[m.slot]?.spin(sliceForPrize(miniConfig, m.result.prize, m.result.presentation?.wheelSlice)))
                    .then(() => {
                        setMinis((current) => current.map((x) => (x.slot === m.slot ? { ...x, landed: true } : x)));
                        sfx.click();
                    }),
            );
        });
        await Promise.all(all);

        // Let the results show, then the minis leave and everything goes into the pot.
        await wait(1100);
        setMinisLeaving(true);
        await wait(320);
        setMinis([]);
        setMinisLeaving(false);

        const prizes = [...(main.status === "fulfilled" ? [main.value.prize] : []), ...spins.map((m) => m.result.prize)];
        prizes.forEach(recordWin);
        const points = prizes.reduce((sum, p) => sum + (p.type === "points" ? (p.points ?? 0) : 0), 0);
        const merch = prizes.find((p) => p.type !== "points");
        if (prizes.length) {
            sfx.land(true);
            setLastWin(`You won ${points.toLocaleString()} points${merch ? ` and ${merch.label}` : ""} across ${prizes.length} spins.`);
        }
        if (points > 0) onPointsWon?.(points);
        if (merch) setPrizeModal(merch);
        setBusy(false);
    }, [wheel, miniConfig, busy, onPlay, recordWin, onPointsWon]);

    const handleSpin = useCallback(async () => {
        if (!wheel || busy) return;
        sfx.unlock();
        setBusy(true);
        setLastWin("");
        try {
            const result = await onPlay();
            setError(null);
            const index = sliceForPrize(wheel, result.prize, result.presentation?.wheelSlice);
            await wheelRef.current?.spin(index);
            const { prize } = result;
            const isPoints = prize.type === "points";
            recordWin(prize);
            sfx.land(!isPoints);
            setLastWin(`You won ${prize.label}.`);
            if (isPoints) onPointsWon?.(prize.points ?? 0);
            else setPrizeModal(prize);
        } catch (e) {
            const code = e instanceof ArcadeError ? e.code : "NETWORK";
            setError(errorCopy[code] ?? errorCopy.NETWORK);
        } finally {
            setBusy(false);
        }
    }, [wheel, busy, onPlay, recordWin, onPointsWon]);

    const background =
        theme.backdrop.kind === "image" ? (
            <>
                <img src={theme.backdrop.src} alt="" className="absolute inset-0 size-full object-cover" />
                <div className="absolute inset-0" style={{ background: theme.backdrop.tint }} />
                {/* UNDERWATER-BUBBLES */}
                {theme.bubbles && <UnderwaterBubbles reducedMotion={reducedMotion} />}
            </>
        ) : undefined;


    return (
        <ArcadeBackdrop variant="lobby" reducedMotion={reducedMotion} background={background}>
            <ArcadeHeader
                back={onBack ? { label: "All games", onPress: onBack } : undefined}
                tokenBalance={tokenBalance}
                onNavigate={onNavigate}
            />

            <GameStage
                title={game.title}
                tagline={
                    <p className="flex items-center gap-2 font-arcade-display text-4xl font-black text-arcade-magenta uppercase italic drop-shadow-[0_0_12px_rgb(240_0_236/0.6)]">
                        Give it a whirl <IconCrown className="size-6 -translate-y-3 rotate-12 text-arcade-acid" />
                    </p>
                }
                about={game.about ?? game.description}
                rewards={game.rewards}
                summary={(layout) => <SessionWinnings totals={sessionWinnings} layout={layout} reducedMotion={reducedMotion} />}
                status={error || lastWin || (tokenBalance <= 0 && !busy ? errorCopy.INSUFFICIENT_TOKENS : undefined)}
                statusIsError={!!error}
                actions={
                    <>
                        <ArcadeButton
                            size="xl"
                            color="acid"
                            showArrow={false}
                            className="min-w-52 flex-[3] basis-0 px-6 whitespace-nowrap md:px-8"
                            isDisabled={!canSpin}
                            onPress={handleSpin}
                            caption={tokenLabel(game.tokenCost)}
                        >
                            {busy ? "Spinning…" : "Spin"}
                        </ArcadeButton>
                        {allowMultiSpin && (
                            <ArcadeButton
                                size="xl"
                                color="ghost"
                                showArrow={false}
                                className="min-w-40 flex-[2] basis-0 px-6 whitespace-nowrap md:px-8"
                                isDisabled={!canSpin5}
                                onPress={handleSpin5}
                                hoverEffect="swipe"
                                caption={tokenLabel(game.tokenCost * (1 + BONUS_WHEELS))}
                            >
                                Spin 5
                            </ArcadeButton>
                        )}
                    </>
                }
            >
                {valid ? (
                    <div className="relative mx-auto w-full" style={{ maxWidth: wheelSize }}>
                        <SpinWheel ref={wheelRef} config={wheel!} theme={theme} maxSize={wheelSize} reducedMotion={reducedMotion} />
                        {/* Spin 5 bonus wheels: pop in at the corners, spin, show their points, then leave. */}
                        {miniConfig &&
                            minis.map((m) => (
                                <div
                                    key={m.slot}
                                    className={cx(
                                        "absolute z-20 flex w-[30%] flex-col items-center gap-1",
                                        MINI_SPOTS[m.slot],
                                        minisLeaving
                                            ? "duration-300 ease-in animate-out fill-mode-forwards fade-out zoom-out-50"
                                            : "duration-500 ease-[cubic-bezier(.2,1.5,.4,1)] animate-in fade-in zoom-in-0 spin-in-90",
                                    )}
                                >
                                    <MiniWheel
                                        ref={(el) => {
                                            miniRefs.current[m.slot] = el;
                                        }}
                                        config={miniConfig}
                                        theme={theme}
                                        reducedMotion={reducedMotion}
                                        className="w-full"
                                    />
                                    <span
                                        className={cx(
                                            "font-arcade-display text-2xl leading-none font-black text-arcade-acid uppercase italic drop-shadow-[0_0_10px_rgb(238_255_0/0.6)] transition-opacity duration-200",
                                            m.landed ? "opacity-100" : "opacity-0",
                                        )}
                                    >
                                        +{(m.result.prize.points ?? 0).toLocaleString()}
                                    </span>
                                </div>
                            ))}
                    </div>
                ) : (
                    <p className="py-20 text-arcade-muted">
                        This wheel needs {MIN_SLICES} to {MAX_SLICES} slices.
                    </p>
                )}
            </GameStage>

            <PrizeModal prize={prizeModal} onClose={() => setPrizeModal(null)} />
        </ArcadeBackdrop>
    );
};
