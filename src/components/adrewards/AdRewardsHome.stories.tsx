import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { withAdRewardsTheme } from "./with-ad-rewards-theme";
import { AdRewardsHomePage } from "./home-page";

const meta = {
    title: "AD Rewards/Home",
    component: AdRewardsHomePage,
    parameters: {
        layout: "fullscreen",
        docs: {
            description: {
                component:
                    "The AD Rewards participant home page, rebuilt on the app shell with library components: QuizCard for the Question of the Week, featured ContentCards, the PromotionCarousel, SupplierShowcase and the ScratchWinCard. Only the home page is built, so navigation and card links are static. The account menu and notifications drawer work.",
            },
        },
    },
    decorators: [withAdRewardsTheme],
    args: {
        now: new Date(2026, 10, 11),
        onSignOut: fn(),
    },
} satisfies Meta<typeof AdRewardsHomePage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Home: Story = {};

/** The supplier globe with the AD Rewards logo at its core. AD Rewards tiles fill in only when there are fewer than 16 suppliers. */
export const SupplierGlobeUS: Story = {
    name: "Supplier globe: US",
    args: { supplierGlobeVersion: "B" },
};

/** The supplier globe with the AD Rewards Canada logo at its core and on its fill tiles. */
export const SupplierGlobeCanada: Story = {
    name: "Supplier globe: Canada",
    args: {
        supplierGlobeVersion: "B",
        supplierGlobeLogoSrc: "https://coreperformancefiles.blob.core.windows.net/coreperformancefiles/images/platform/AD_Canada/PlatformImages/ad_rewards_canada_logo.png",
        supplierGlobeLogoName: "AD Rewards Canada",
    },
};

/** At phone width the sidebar becomes a drawer behind the menu button. */
export const Mobile: Story = {
    globals: { viewport: { value: "mobile2", isRotated: false } },
};
