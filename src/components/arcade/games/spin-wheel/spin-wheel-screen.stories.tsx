import { useMemo, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { type MockScenario, createMockArcadeApi, mockGames, mockWheel, mockWheelSlices } from "../../api/mock-arcade-api";
import type { ArcadeGame, SpinWheelSlice, SpinWheelThemeId } from "../../api/types";
import { SpinWheel } from "./spin-wheel";
import { SpinWheelScreen } from "./spin-wheel-screen";
import { getWheelTheme } from "./wheel-themes";

const baseGame = mockGames.find((g) => g.kind === "spin-wheel")!;

/** Six slices: the smallest wheel. */
const sixSlices: SpinWheelSlice[] = [
    { tier: 4, type: "points", label: "100", prizeId: "p100" },
    {
        tier: 0,
        type: "merchandise",
        label: "YETI Cooler",
        prizeId: "cooler",
        imageUrl: "/mock-products/yeti-roadie-cooler.jpg",
    },
    { tier: 3, type: "points", label: "250", prizeId: "p250" },
    { tier: 1, type: "points", label: "1K", prizeId: "p1000" },
    {
        tier: 0,
        type: "merchandise",
        label: "Golf Balls",
        prizeId: "golf-balls",
        imageUrl: "/mock-products/taylormade-golf-balls.jpg",
    },
    { tier: 2, type: "points", label: "500", prizeId: "p500" },
];

/** Twelve slices: the largest wheel. Badges shrink to fit. */
const twelveSlices: SpinWheelSlice[] = [
    ...mockWheelSlices,
    { tier: 4, type: "points", label: "100", prizeId: "p100" },
    {
        tier: 0,
        type: "merchandise",
        label: "YETI Cooler",
        prizeId: "cooler",
        imageUrl: "/mock-products/yeti-roadie-cooler.jpg",
    },
    { tier: 3, type: "points", label: "250", prizeId: "p250" },
    { tier: 2, type: "points", label: "500", prizeId: "p500" },
];

const SLICE_SETS = {
    6: sixSlices,
    8: mockWheelSlices,
    12: twelveSlices,
} as const;

/** Wires the screen to its own mock backend so every story is playable. */
const PlayableWheel = ({
    theme = "neon",
    slices = 8,
    scenario = "default",
    tokens = 25,
    reducedMotion = false,
}: {
    theme?: SpinWheelThemeId;
    slices?: keyof typeof SLICE_SETS;
    scenario?: MockScenario;
    tokens?: number;
    reducedMotion?: boolean;
}) => {
    const game: ArcadeGame = useMemo(() => ({ ...baseGame, wheel: mockWheel(theme, SLICE_SETS[slices]) }), [theme, slices]);
    const api = useMemo(
        () =>
            createMockArcadeApi({
                scenario,
                status: { tokenBalance: tokens },
                games: [game],
            }),
        [scenario, tokens, game],
    );
    const [balance, setBalance] = useState(tokens);
    return (
        <SpinWheelScreen
            game={game}
            tokenBalance={balance}
            reducedMotion={reducedMotion}
            // Stories share one browser tab, so each one starts its session total from zero.
            rememberSessionWinnings={false}
            onBack={fn()}
            onNavigate={fn()}
            onPointsWon={fn()}
            onPlay={async (options) => {
                // `api.play` is the Arcade API call, not a Storybook play function.
                // eslint-disable-next-line storybook/context-in-play-function
                const result = await api.play({ gameId: game.id, idempotencyKey: crypto.randomUUID(), pointsOnly: options?.pointsOnly });
                // Spin 5 resolves five plays in any order; the lowest balance is the latest.
                setBalance((b) => Math.min(b, result.tokenBalance));
                return result;
            }}
        />
    );
};

const meta = {
    title: "Arcade/Games/Spin to Win",
    component: PlayableWheel,
    parameters: {
        layout: "fullscreen",
        docs: {
            description: {
                component: [
                    "Spin to Win. Every spin costs 1 token and every slice is a prize. The **server** picks the prize first; the wheel then spins to a slice showing it (by prize id, then tier), or to `presentation.wheelSlice` if the server names one.",
                    "",
                    "- **Slices:** 6 to 12, set per game in `game.wheel.slices`. Points slices show the number; merchandise slices show the product photo.",
                    "- **Prize badges:** every slice has the same round white badge with a themed ring, so JPGs on white sit in it cleanly and points and merchandise match.",
                    "- **Themes:** `game.wheel.theme` sets the background, slice colors, rim, pointer and badge rings. **Neon** matches the Arcade and is drawn in code; **Underwater** uses a generated background and sea-glass rim. Add a theme in `wheel-themes.ts`.",
                    "- **Motion:** about 5 seconds with a tick and pointer flick at every slice edge. Reduced motion gives a short turn straight to the result.",
                ].join("\n"),
            },
        },
    },
    args: {
        theme: "neon",
        slices: 8,
        scenario: "default",
        tokens: 25,
        reducedMotion: false,
    },
    argTypes: {
        theme: { control: "inline-radio", options: ["neon", "underwater"] },
        slices: { control: "inline-radio", options: [6, 8, 12] },
        scenario: { control: "select", options: ["default", "merch-win", "error"] },
        tokens: { control: { type: "number", min: 0, max: 50 } },
    },
} satisfies Meta<typeof PlayableWheel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The Arcade's own look. Press Spin. */
export const Neon: Story = {};

/** The Underwater theme from the reference: sea-glass rim, soft water background and muted slices. */
export const Underwater: Story = { args: { theme: "underwater" } };

/** Every spin wins merchandise while stock lasts, to show the prize modal. */
export const MerchandiseWin: Story = {
    name: "Merchandise win",
    args: { scenario: "merch-win" },
};

/** Six slices: bigger badges. */
export const SixSlices: Story = { name: "6 slices", args: { slices: 6 } };

/** Twelve slices: the most a wheel takes. */
export const TwelveSlices: Story = {
    name: "12 slices",
    args: { slices: 12, theme: "underwater" },
};

/** Out of tokens: Spin is disabled and the status line says why. */
export const NoTokens: Story = { name: "No tokens", args: { tokens: 0 } };

/** Short turn straight to the result, for people who prefer reduced motion. */
export const ReducedMotion: Story = {
    name: "Reduced motion",
    args: { reducedMotion: true },
};

/** Both themes side by side at rest, for comparing the badge frames. */
export const ThemeComparison: Story = {
    name: "Theme comparison",
    render: () => (
        <div className="grid min-h-dvh grid-cols-1 gap-8 bg-[#07011a] p-8 md:grid-cols-2">
            {(["neon", "underwater"] as const).map((t) => (
                <div key={t} className="flex flex-col items-center gap-3">
                    <SpinWheel config={mockWheel(t)} theme={getWheelTheme(t)} maxSize={480} />
                    <p className="font-arcade-mono text-xs tracking-[0.2em] text-white uppercase">{getWheelTheme(t).name}</p>
                </div>
            ))}
        </div>
    ),
};
