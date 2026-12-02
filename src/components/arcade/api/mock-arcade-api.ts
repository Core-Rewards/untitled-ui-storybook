import type { ArcadeApi } from "./arcade-api";
import { createPrizeEngine } from "./mock-prize-engine";
import type { ArcadeGame, ArcadeStatus, PlayResult, PlinkoBoardConfig, SpinWheelConfig, SpinWheelThemeId } from "./types";
import { ArcadeError } from "./types";

/** Plinko bins mirror the shared prize table (see mock-prize-engine.ts). */
export const mockPlinkoBoard: PlinkoBoardConfig = {
    rows: 8,
    // Outer bins to center: lowest prize on the edges, the top prize alone in the middle.
    tiers: [
        { tier: 4, caption: "PTS", label: "100", color: "violet" },
        { tier: 3, caption: "PTS", label: "250", color: "pink" },
        { tier: 2, caption: "PTS", label: "500", color: "cyan" },
        { tier: 1, caption: "PTS", label: "1K", color: "magenta" },
        { tier: 0, caption: "PRIZE", label: "GEAR", color: "acid" },
    ],
};

/** Eight slices drawn from the shared prize table. Merch slices carry the prize id, so the wheel lands on the exact item won. */
export const mockWheelSlices: SpinWheelConfig["slices"] = [
    { tier: 4, type: "points", label: "100", prizeId: "p100" },
    { tier: 0, type: "merchandise", label: "YETI Cooler", prizeId: "cooler", imageUrl: "/mock-products/yeti-roadie-cooler.jpg" },
    { tier: 3, type: "points", label: "250", prizeId: "p250" },
    { tier: 2, type: "points", label: "500", prizeId: "p500" },
    { tier: 0, type: "merchandise", label: "Golf Balls", prizeId: "golf-balls", imageUrl: "/mock-products/taylormade-golf-balls.jpg" },
    { tier: 4, type: "points", label: "100", prizeId: "p100" },
    { tier: 1, type: "points", label: "1K", prizeId: "p1000" },
    { tier: 3, type: "points", label: "250", prizeId: "p250" },
];

export const mockWheel = (theme: SpinWheelThemeId = "neon", slices = mockWheelSlices): SpinWheelConfig => ({ theme, slices });

export const mockGames: ArcadeGame[] = [
    {
        id: "claw-01",
        kind: "claw-machine",
        title: "Claw Machine",
        titleAccent: "Machine",
        description: "Time your drop and grab a present from the cabinet.",
        about: "When ready, press Drop to grab a prize. Every prize holds a reward!",
        tokenCost: 1,
        isAvailable: true,
        prizeTypes: ["merchandise", "points"],
        topPrizeLabel: "Merch drops",
        rewards: { points: [100, 250, 500, 1000, 10000], bonus: ["Titleist Golf Balls"] },
        claw: { theme: "winter" },
    },
    {
        id: "plinko-01",
        kind: "plinko",
        title: "Plinko",
        description: "Drop the ball and watch it bounce into a prize bin.",
        about: "Drop a ball, or five, from the top and watch them bounce through the pegs. Every bin holds a reward!",
        tokenCost: 1,
        isAvailable: true,
        isFeatured: true,
        prizeTypes: ["points", "merchandise"],
        topPrizeLabel: "Up to 1,000 pts + gear",
        rewards: { points: [100, 250, 500, 1000], bonus: ["YETI Roadie Cooler", "TaylorMade Golf Balls"] },
        board: mockPlinkoBoard,
    },
    {
        id: "wheel-01",
        kind: "spin-wheel",
        title: "Spin to Win",
        titleAccent: "Win",
        description: "Spin the wheel and win the prize under the pointer.",
        about: "Give the wheel a spin, or five, and watch where it stops. Every slice holds a reward!",
        tokenCost: 1,
        isAvailable: true,
        prizeTypes: ["points", "merchandise"],
        topPrizeLabel: "Up to 1,000 pts + gear",
        rewards: { points: [100, 250, 500, 1000], bonus: ["YETI Roadie Cooler", "TaylorMade Golf Balls"] },
        wheel: mockWheel("neon"),
    },
];

/** Scratch & Win, hidden from the lobby for now. Add it back to `mockGames` to show it again. */
export const mockScratchGame: ArcadeGame = {
        id: "scratch-01",
        kind: "scratch-and-win",
        title: "Scratch & Win",
        titleAccent: "Win",
        description: "Scratch three tiles to reveal your prize.",
        about: "Scratch off all three tiles to reveal your prize. Every card is a winner, and points land in your balance right away.",
        tokenCost: 1,
        isAvailable: true,
        prizeTypes: ["points", "other"],
        topPrizeLabel: "Instant wins",
    };

export const mockStatus: ArcadeStatus = {
    tokenBalance: 25,
    isEnabled: true,
    programName: "Core Rewards",
    participantFirstName: "Jordan",
};

export type MockScenario =
    | "default"
    | "low-tokens"
    | "no-tokens"
    | "game-unavailable"
    | "arcade-disabled"
    | "loading"
    | "error"
    /** Every play wins merchandise while stock lasts (to demo the prize modal). */
    | "merch-win";

export interface MockArcadeOptions {
    scenario?: MockScenario;
    /** Simulated network latency in ms for reads. */
    latency?: number;
    /** Simulated latency for a play (kept short so the ball drops right away). */
    playLatency?: number;
    status?: Partial<ArcadeStatus>;
    games?: ArcadeGame[];
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * In-memory Arcade API for Storybook, local dev and demos.
 * Scenarios cover the states the UI must handle before the real API exists.
 */
export const createMockArcadeApi = ({ scenario = "default", latency = 350, playLatency = 120, status, games }: MockArcadeOptions = {}): ArcadeApi => {
    let state: ArcadeStatus = {
        ...mockStatus,
        ...(scenario === "no-tokens" ? { tokenBalance: 0 } : {}),
        ...(scenario === "low-tokens" ? { tokenBalance: 3 } : {}),
        ...(scenario === "arcade-disabled" ? { isEnabled: false } : {}),
        ...status,
    };

    let catalog = games ?? mockGames;
    if (scenario === "game-unavailable") {
        catalog = catalog.map((game) => (game.kind === "claw-machine" ? { ...game, isAvailable: false, unavailableReason: "Restocking. Back Monday" } : game));
    }

    const engine = createPrizeEngine();

    const gate = async (ms = latency) => {
        if (scenario === "loading") {
            await new Promise(() => {
                /* never resolves: keeps the UI in its loading state */
            });
        }
        await wait(ms);
        if (scenario === "error") throw new ArcadeError("NETWORK", "We couldn't reach the Arcade. Try again in a moment.");
    };

    return {
        async getStatus() {
            await gate();
            return { ...state };
        },
        async getGames() {
            await gate();
            return catalog;
        },
        async play({ gameId, pointsOnly }) {
            await gate(playLatency);
            const game = catalog.find((g) => g.id === gameId);
            if (!state.isEnabled) throw new ArcadeError("ARCADE_DISABLED");
            if (!game || !game.isAvailable) throw new ArcadeError("GAME_UNAVAILABLE");
            if (state.tokenBalance < game.tokenCost) throw new ArcadeError("INSUFFICIENT_TOKENS");

            state = { ...state, tokenBalance: state.tokenBalance - game.tokenCost };
            const prize = engine.draw(scenario === "merch-win" ? "merchandise" : undefined, { pointsOnly });
            const result: PlayResult = {
                playId: `play_${Date.now()}`,
                gameId,
                prize,
                tokenBalance: state.tokenBalance,
            };
            return result;
        },
    };
};
