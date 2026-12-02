import { useCallback, useEffect, useRef, useState } from "react";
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
import { ClawMachine, type ClawMachineHandle } from "./claw-machine";
import type { ClawItem } from "./claw-pile";
import { getClawTheme } from "./claw-themes";
import { PresentReveal } from "./present-reveal";
import { WinterSnow } from "./winter-snow"; // WINTER-SNOW

export interface ClawMachineScreenProps {
    /** Handle the header's Achievements / Jackpot buttons (otherwise they link to `ARCADE_ROUTES`). */
    onNavigate?: ArcadeHeaderProps["onNavigate"];
    game: ArcadeGame;
    tokenBalance: number;
    /** Spend one token. Resolve with the server's result; the claw then grabs and the prize is revealed. Reject with an `ArcadeError` to show a message. */
    onPlay: () => Promise<PlayResult>;
    onBack?: () => void;
    /** Fires when a grab wins points, with the points won. The shell uses it for the "+N" counter. */
    onPointsWon?: (total: number) => void;
    /** Keep the "Won this session" total across a refresh or a trip back to the lobby. */
    rememberSessionWinnings?: boolean;
    reducedMotion?: boolean;
}

const tokenLabel = (n: number) => `Uses ${n} ${n === 1 ? "token" : "tokens"}`;
const errorCopy: Record<string, string> = {
    INSUFFICIENT_TOKENS: "You're out of tokens. New tokens arrive with program activity.",
    GAME_UNAVAILABLE: "The claw machine is taking a break right now. Try another game.",
    ARCADE_DISABLED: "The Arcade is closed right now.",
    NETWORK: "We couldn't reach the Arcade. Your token wasn't spent. Try again.",
};

/** Cabinet width that fits the viewport under the header and controls. */
const useCabinetSize = () => {
    const calc = () => (typeof window === "undefined" ? 480 : Math.max(280, Math.min(560, ((window.innerHeight - 300) * 1000) / 1140)));
    const [size, setSize] = useState(calc);
    useEffect(() => {
        const on = () => setSize(calc());
        window.addEventListener("resize", on);
        return () => window.removeEventListener("resize", on);
    }, []);
    return size;
};

/**
 * Claw Machine. The claw glides across the cabinet; Drop stops it and spends a token.
 * The server picks the prize, the claw grabs the present underneath and drops it down the
 * chute, and the present opens to reveal what's inside. The theme (from `game.claw.theme`)
 * sets the background, cabinet and whether it's full of presents or capsules.
 */
export const ClawMachineScreen = ({
    game,
    tokenBalance,
    onPlay,
    onBack,
    onPointsWon,
    rememberSessionWinnings = true,
    reducedMotion,
    onNavigate,
}: ClawMachineScreenProps) => {
    const theme = getClawTheme(game.claw?.theme);
    const clawRef = useRef<ClawMachineHandle>(null);
    const [busy, setBusy] = useState(false);
    const [reveal, setReveal] = useState<{ item: ClawItem; prize: Prize } | null>(null);
    const [prizeModal, setPrizeModal] = useState<Prize | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [lastWin, setLastWin] = useState("");
    const cabinetSize = useCabinetSize();
    const { totals: sessionWinnings, record: recordWin } = useSessionWinnings(game.id, { persist: rememberSessionWinnings });
    const presents = theme.item === "present";

    const canDrop = !busy && tokenBalance >= game.tokenCost;

    const handleDrop = useCallback(async () => {
        const claw = clawRef.current;
        if (!claw || busy) return;
        sfx.unlock();
        setBusy(true);
        setLastWin("");
        claw.lock();
        let result: PlayResult;
        try {
            result = await onPlay();
            setError(null);
        } catch (e) {
            const code = e instanceof ArcadeError ? e.code : "NETWORK";
            setError(errorCopy[code] ?? errorCopy.NETWORK);
            claw.unlock();
            setBusy(false);
            return;
        }
        const item = await claw.grab();
        setReveal({ item, prize: result.prize });
    }, [busy, onPlay]);

    const finishReveal = useCallback(() => {
        if (!reveal) return;
        const { prize } = reveal;
        setReveal(null);
        recordWin(prize);
        setLastWin(`You won ${prize.label}.`);
        if (prize.type === "points") onPointsWon?.(prize.points ?? 0);
        else setPrizeModal(prize);
        clawRef.current?.restock();
        setBusy(false);
    }, [reveal, recordWin, onPointsWon]);

    const background =
        theme.backdrop.kind === "image" ? (
            <>
                <img src={theme.backdrop.src} alt="" className="absolute inset-0 size-full object-cover" />
                <div className="absolute inset-0" style={{ background: theme.backdrop.tint }} />
                {/* WINTER-SNOW */}
                {theme.snow && <WinterSnow reducedMotion={reducedMotion} />}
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
                        {presents ? "Grab a gift" : "Grab a prize"} <IconCrown className="size-6 -translate-y-3 rotate-12 text-arcade-acid" />
                    </p>
                }
                about={game.about ?? game.description}
                rewards={game.rewards}
                summary={(layout) => <SessionWinnings totals={sessionWinnings} layout={layout} reducedMotion={reducedMotion} />}
                status={error || lastWin || (tokenBalance <= 0 && !busy ? errorCopy.INSUFFICIENT_TOKENS : undefined)}
                statusIsError={!!error}
                actions={
                    <ArcadeButton
                        size="xl"
                        color="acid"
                        showArrow={false}
                        className="min-w-60 px-10 whitespace-nowrap"
                        isDisabled={!canDrop}
                        onPress={handleDrop}
                        caption={tokenLabel(game.tokenCost)}
                    >
                        {busy ? "Grabbing…" : "Drop"}
                    </ArcadeButton>
                }
            >
                <div className="relative mx-auto w-full" style={{ maxWidth: cabinetSize }}>
                    <ClawMachine ref={clawRef} theme={theme} maxSize={cabinetSize} reducedMotion={reducedMotion} />
                    {reveal && <PresentReveal item={reveal.item} prize={reveal.prize} theme={theme} reducedMotion={reducedMotion} onDone={finishReveal} />}
                </div>
            </GameStage>

            <PrizeModal prize={prizeModal} onClose={() => setPrizeModal(null)} />
        </ArcadeBackdrop>
    );
};
