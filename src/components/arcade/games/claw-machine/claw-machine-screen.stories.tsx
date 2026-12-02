import { useMemo, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { type MockScenario, createMockArcadeApi, mockGames } from "../../api/mock-arcade-api";
import type { ArcadeGame, ClawThemeId } from "../../api/types";
import { ClawMachine } from "./claw-machine";
import { ClawMachineScreen } from "./claw-machine-screen";
import { getClawTheme } from "./claw-themes";

const baseGame = mockGames.find((g) => g.kind === "claw-machine")!;

/** Wires the screen to its own mock backend so every story is playable. */
const PlayableClaw = ({
    theme = "winter",
    scenario = "default",
    tokens = 25,
    reducedMotion = false,
    bonusRewards = true,
}: {
    theme?: ClawThemeId;
    scenario?: MockScenario;
    tokens?: number;
    reducedMotion?: boolean;
    /** Off: the admin set no merchandise, so How it works lists points only. */
    bonusRewards?: boolean;
}) => {
    const game: ArcadeGame = useMemo(
        () => ({ ...baseGame, claw: { theme }, rewards: { ...baseGame.rewards, bonus: bonusRewards ? baseGame.rewards?.bonus : [] } }),
        [theme, bonusRewards],
    );
    const api = useMemo(() => createMockArcadeApi({ scenario, status: { tokenBalance: tokens }, games: [game] }), [scenario, tokens, game]);
    const [balance, setBalance] = useState(tokens);
    return (
        <ClawMachineScreen
            game={game}
            tokenBalance={balance}
            reducedMotion={reducedMotion}
            // Stories share one browser tab, so each one starts its session total from zero.
            rememberSessionWinnings={false}
            onBack={fn()}
            onNavigate={fn()}
            onPointsWon={fn()}
            onPlay={async () => {
                // `api.play` is the Arcade API call, not a Storybook play function.
                // eslint-disable-next-line storybook/context-in-play-function
                const result = await api.play({ gameId: game.id, idempotencyKey: crypto.randomUUID() });
                setBalance(result.tokenBalance);
                return result;
            }}
        />
    );
};

const meta = {
    title: "Arcade/Games/Claw Machine",
    component: PlayableClaw,
    parameters: {
        layout: "fullscreen",
        docs: {
            description: {
                component: [
                    "The Claw Machine. The claw glides across the cabinet; **Drop** stops it and spends a token. The claw grabs the item underneath, carries it to the chute, and it opens to reveal the prize.",
                    "",
                    "- **Every item is wrapped** (a present or a capsule), so the **server** still decides every prize: the participant chooses where to grab, never what they win. Every grab wins.",
                    "- **Themes:** `game.claw.theme`. **Winter Holiday** fills a cranberry cabinet with wrapped presents under a pine garland, on a snowy night background with gentle snowfall. **Neon** matches the Arcade, with glowing capsules. Add a theme in `claw-themes.ts`.",
                    "- **Snow** is self-contained in `winter-snow.tsx` and marked `WINTER-SNOW` wherever it's wired in, so it's easy to remove.",
                    "- **Reduced motion:** the claw hops between five lanes instead of gliding, moves are short, and the reveal skips the shake and sparkles.",
                ].join("\n"),
            },
        },
    },
    args: { theme: "winter", scenario: "default", tokens: 25, reducedMotion: false, bonusRewards: true },
    argTypes: {
        theme: { control: "inline-radio", options: ["winter", "neon"] },
        scenario: { control: "select", options: ["default", "merch-win", "error"] },
        tokens: { control: { type: "number", min: 0, max: 50 } },
        bonusRewards: { name: "Bonus rewards", control: "boolean" },
    },
} satisfies Meta<typeof PlayableClaw>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Winter Holiday: presents, a pine garland and falling snow. Press Drop. */
export const WinterHoliday: Story = {};

/** The Arcade's own look, with glowing prize capsules. */
export const Neon: Story = { args: { theme: "neon" } };

/** Every grab wins merchandise while stock lasts, to show the reveal and prize modal. */
export const MerchandiseWin: Story = { name: "Merchandise win", args: { scenario: "merch-win" } };

/** No merchandise set in the admin portal: How it works lists Points Rewards only. */
export const PointsOnly: Story = { name: "Points only", args: { bonusRewards: false } };

/** Out of tokens: Drop is disabled and the status line says why. */
export const NoTokens: Story = { name: "No tokens", args: { tokens: 0 } };

/** The claw hops between lanes, moves are short, and the reveal is still. */
export const ReducedMotion: Story = { name: "Reduced motion", args: { reducedMotion: true } };

/** Both cabinets side by side, gliding. */
export const ThemeComparison: Story = {
    name: "Theme comparison",
    render: () => (
        <div className="grid min-h-dvh grid-cols-1 gap-8 bg-[#07011a] p-8 md:grid-cols-2">
            {(["winter", "neon"] as const).map((t) => (
                <div key={t} className="flex flex-col items-center gap-3">
                    <ClawMachine theme={getClawTheme(t)} maxSize={420} />
                    <p className="font-arcade-mono text-xs tracking-[0.2em] text-white uppercase">{getClawTheme(t).name}</p>
                </div>
            ))}
        </div>
    ),
};
