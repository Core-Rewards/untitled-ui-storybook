import type { Meta, StoryObj } from "@storybook/react-vite";
import { withAdRewardsTheme } from "@/components/adrewards/with-ad-rewards-theme";
import { SupplierShowcase } from "./supplier-showcase";
import { SupplierSphere } from "./supplier-sphere";
import { sampleSuppliers } from "./supplier-sample-data";

// ─── Meta ─────────────────────────────────────────────────────────────────────

const meta = {
    title: "Base/Suppliers/SupplierShowcase",
    component: SupplierShowcase,
    parameters: {
        layout: "fullscreen",
        docs: {
            description: {
                component:
                    "Home page card for participating suppliers. A random set of logos rides a slowly turning sphere; hovering a logo stops the spin and enlarges it. The sphere pauses itself off screen, has a pause button, and holds still for viewers who prefer reduced motion.",
            },
        },
    },
    tags: ["autodocs"],
    decorators: [withAdRewardsTheme],
    argTypes: {
        maxLogos: { control: { type: "range", min: 12, max: 60, step: 2 } },
        speed: { control: { type: "range", min: 2, max: 30, step: 1 } },
        sphereVersion: { control: "inline-radio", options: ["default", "B"] },
        brandTileCount: { control: { type: "range", min: 0, max: 12, step: 1 } },
        coreLogoOpacity: { control: { type: "range", min: 0, max: 1, step: 0.05 } },
        globeIntensity: { control: { type: "range", min: 0, max: 1, step: 0.05 } },
    },
    args: {
        headline: "Earn with the brands you already sell",
        description: "Hundreds of manufacturers across our Electrical, Industrial, HVAC and Plumbing divisions reward you for every qualifying sale.",
        suppliers: sampleSuppliers,
        viewAllHref: "#participating-suppliers",
        maxLogos: 40,
        speed: 9,
    },
} satisfies Meta<typeof SupplierShowcase>;

export default meta;
type Story = StoryObj<typeof meta>;

// ─── Stories ──────────────────────────────────────────────────────────────────

/** Hover a logo to stop the spin. */
export const Default: Story = {};

/** Without the supplier and division counts. */
export const WithoutStats: Story = {
    args: { showStats: false },
};

/** Only the first set of logos, no cycling through the full list. */
export const FixedSet: Story = {
    args: { cycle: false },
};

/** A smaller, airier sphere. */
export const FewerLogos: Story = {
    args: { maxLogos: 20 },
};

const AD_REWARDS_LOGO = "/brand/ad_rewards_logo_lg.png";
/** AD Rewards Canada (English/French), trimmed of its empty margin so it sizes like the US logo. */
const AD_REWARDS_CANADA_LOGO = "https://coreperformancefiles.blob.core.windows.net/coreperformancefiles/images/platform/AD_Canada/PlatformImages/ad_rewards_canada_logo.png";

/** Every sample supplier with a logo, so the stories below can slice off however many a participant is aligned with. */
const withLogos = sampleSuppliers.filter((s) => s.logoSrc);

/** Drag to change how many suppliers the participant is aligned with; logos grow as the count drops. */
const alignedSuppliersControl = { name: "Aligned suppliers", control: { type: "range" as const, min: 1, max: 40, step: 1 } };

// ─── US ───────────────────────────────────────────────────────────────────────

/**
 * The AD Rewards logo at the core of a wireframe globe, with supplier logos revolving around it. For participants
 * aligned with few suppliers, AD Rewards tiles fill the globe up to 16, alternating with the supplier logos: one per
 * supplier up to 8 (8 + 8), tapering to none from 16 suppliers up. Drag "Aligned suppliers" to see the count and
 * the logo size adjust.
 */
export const GlobeUS: Story = {
    name: "US",
    argTypes: { maxLogos: alignedSuppliersControl },
    args: {
        maxLogos: 8,
        sphereVersion: "B",
        coreLogoSrc: AD_REWARDS_LOGO,
        brandTileSrc: AD_REWARDS_LOGO,
        coreLogoOpacity: 0.9,
        globeIntensity: 1,
    },
    render: (args) => <SupplierShowcase {...args} suppliers={withLogos.slice(0, args.maxLogos)} />,
};

/** The US globe on its own, larger. */
export const GlobeUSSphereOnly: Story = {
    name: "US: sphere only",
    argTypes: { maxLogos: alignedSuppliersControl },
    args: { maxLogos: 8, coreLogoOpacity: 0.9, globeIntensity: 1 },
    render: (args) => (
        <div className="mx-auto max-w-160 bg-neutral-50 p-8">
            <SupplierSphere
                suppliers={withLogos.slice(0, args.maxLogos)}
                maxLogos={args.maxLogos}
                speed={args.speed}
                version="B"
                coreLogoSrc={AD_REWARDS_LOGO}
                brandTileSrc={AD_REWARDS_LOGO}
                brandTileCount={args.brandTileCount}
                coreLogoOpacity={args.coreLogoOpacity}
                globeIntensity={args.globeIntensity}
            />
        </div>
    ),
};

// ─── Canada ───────────────────────────────────────────────────────────────────

/** AD Rewards Canada: the bilingual Canada logo at the core and on the tiles that fill small lists. */
export const GlobeCanada: Story = {
    name: "Canada",
    argTypes: { maxLogos: alignedSuppliersControl },
    args: {
        maxLogos: 8,
        sphereVersion: "B",
        coreLogoSrc: AD_REWARDS_CANADA_LOGO,
        brandTileSrc: AD_REWARDS_CANADA_LOGO,
        brandTileName: "AD Rewards Canada",
        coreLogoOpacity: 0.9,
        globeIntensity: 1,
    },
    render: (args) => <SupplierShowcase {...args} suppliers={withLogos.slice(0, args.maxLogos)} />,
};

/** The Canada globe on its own, larger, for judging the logo's visibility. */
export const GlobeCanadaSphereOnly: Story = {
    name: "Canada: sphere only",
    argTypes: { maxLogos: alignedSuppliersControl },
    args: { maxLogos: 8, coreLogoOpacity: 0.9, globeIntensity: 1 },
    render: (args) => (
        <div className="mx-auto max-w-160 bg-neutral-50 p-8">
            <SupplierSphere
                suppliers={withLogos.slice(0, args.maxLogos)}
                maxLogos={args.maxLogos}
                speed={args.speed}
                version="B"
                coreLogoSrc={AD_REWARDS_CANADA_LOGO}
                brandTileSrc={AD_REWARDS_CANADA_LOGO}
                brandTileName="AD Rewards Canada"
                brandTileCount={args.brandTileCount}
                coreLogoOpacity={args.coreLogoOpacity}
                globeIntensity={args.globeIntensity}
            />
        </div>
    ),
};

/** The plain sphere (supplier logos only, no globe lines or core logo), for placing elsewhere. */
export const SphereOnly: Story = {
    render: (args) => (
        <div className="mx-auto max-w-120 p-8">
            <SupplierSphere suppliers={args.suppliers} maxLogos={args.maxLogos} speed={args.speed} />
        </div>
    ),
};
