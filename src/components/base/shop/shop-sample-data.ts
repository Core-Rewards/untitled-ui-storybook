import type { ProductType } from "@/components/base/product-card/product-card";
import { formatNumber } from "@/utils/format";

/** One stand-in image for every product. */
export const SHOP_PLACEHOLDER_IMAGE = "/mock-products/ipad-pro-silver.jpg";

export interface ShopProduct extends ProductType {
    brand: string;
    category?: string;
    /** Points as a number, for filtering and sorting. `points` holds the display string. */
    pointsValue: number;
    /** Lower is newer. */
    addedOrder: number;
}

export const SHOP_POPULAR_BRANDS = [
    "Adidas", "Apple", "Beats", "Blackstone", "Bose", "Callaway", "Carhartt", "DeWalt", "Dyson", "Fitbit", "GoPro", "KitchenAid",
    "LG", "Milwaukee", "Nest", "Samsung", "Sony", "TaylorMade", "Titleist", "Traeger", "Weber", "Yeti",
];

export const SHOP_ALL_BRANDS = [...SHOP_POPULAR_BRANDS, "Callaway USA", "Garmin", "JBL", "Le Creuset", "Ninja", "Oakley", "Solo Stove", "Stanley"].sort((a, b) =>
    a.localeCompare(b),
);

export const SHOP_CATEGORIES = ["Electronics", "Home & Kitchen", "Outdoor & Grilling", "Sports & Fitness", "Tools & Hardware", "Travel", "Gift Cards"];

const CATEGORY_BY_BRAND: Record<string, string> = {
    Apple: "Electronics", Beats: "Electronics", Bose: "Electronics", Sony: "Electronics", Samsung: "Electronics", LG: "Electronics", GoPro: "Electronics", Nest: "Electronics",
    Dyson: "Home & Kitchen", KitchenAid: "Home & Kitchen",
    Weber: "Outdoor & Grilling", Traeger: "Outdoor & Grilling", Blackstone: "Outdoor & Grilling", Yeti: "Outdoor & Grilling",
    Callaway: "Sports & Fitness", Titleist: "Sports & Fitness", TaylorMade: "Sports & Fitness", Adidas: "Sports & Fitness", Fitbit: "Sports & Fitness", Carhartt: "Sports & Fitness",
    DeWalt: "Tools & Hardware", Milwaukee: "Tools & Hardware",
};

const SAMPLE_ITEMS: Array<[brand: string, name: string, points: number]> = [
    ["Apple", "Apple 11-inch iPad with WiFi - 256GB", 9430],
    ["Apple", 'Apple 15" MacBook Air M5 w/ 10C CPU/10C GPU - 16GB - 1TB SSD - Midnight', 29310],
    ["Apple", "Apple Watch SE 3 GPS + Cellular 44mm Midnight Aluminum Case with Sport Band", 5660],
    ["Apple", "Apple Watch SE 3 GPS 40mm Midnight Aluminum Case w/ Navy Sport Band", 4300],
    ["DeWalt", "DeWalt 20V Max Lithium-Ion Grease Gun", 5510],
    ["DeWalt", "DeWalt 20V MAX Premium 6.0Ah Lithium Battery Pack", 3000],
    ["DeWalt", "DeWalt 20V MAX XR 2-Speed Hammer Drill & Impact Combo Kit with Bag", 5510],
    ["DeWalt", "DeWalt 20V MAX XR POWERSTACK 1.7Ah Compact Battery Kit", 2720],
    ["DeWalt", 'DeWalt 24" Large Trigger Clamp', 650],
    ["DeWalt", "DeWalt 341pc Mechanics Tool Set", 4740],
    ["DeWalt", "DeWalt FLEXVOLT 20V/60V MAX 9.0Ah Li-ion Battery", 3980],
    ["DeWalt", "DeWalt FLEXVOLT 60V MAX Brushless Chainsaw", 6190],
    ["DeWalt", "DeWalt Medium & Large Trigger Clamps 4pk", 1130],
    ["GoPro", "GoPro HERO", 3390],
    ["Traeger", "Traeger Hickory BBQ Hardwood Pellets 20lb Bag", 610],
    ["Yeti", "Yeti Rambler 12oz Colster - Navy", 490],
    ["Yeti", "Yeti Rambler 26oz Bottle Chug - Rescue Red", 720],
    ["Apple", 'Apple 11" iPad Air M4 WiFi 512GB Space Gray', 17220],
    ["Bose", "Bose QuietComfort Ultra Headphones - Black", 8940],
    ["Sony", "Sony WH-1000XM6 Wireless Noise Canceling Headphones", 9120],
    ["Beats", "Beats Studio Buds+ - Transparent", 3360],
    ["Dyson", "Dyson V15 Detect Cordless Vacuum", 15460],
    ["KitchenAid", "KitchenAid Artisan 5qt Tilt-Head Stand Mixer - Empire Red", 9870],
    ["Weber", 'Weber Spirit E-325 Gas Grill', 13980],
    ["Traeger", "Traeger Ironwood XL Pellet Grill", 39950],
    ["Blackstone", '36" Blackstone Culinary Griddle with Hood', 12340],
    ["Callaway", "Callaway Chrome Tour Golf Balls - 1 Dozen", 1290],
    ["Titleist", "Titleist Pro V1 Golf Balls - 1 Dozen", 1340],
    ["TaylorMade", "TaylorMade Qi35 Driver", 13110],
    ["Milwaukee", "Milwaukee M18 FUEL 1/2\" Hammer Drill/Driver Kit", 7980],
    ["Carhartt", "Carhartt Duck Active Jacket - Brown", 3740],
    ["Adidas", "Adidas Ultraboost Light Running Shoes", 4120],
    ["Samsung", 'Samsung 65" Class OLED S90F 4K Smart TV', 38760],
    ["LG", "LG 27\" UltraGear QHD Gaming Monitor", 7340],
    ["Nest", "Google Nest Learning Thermostat (4th Gen)", 6580],
    ["Fitbit", "Fitbit Charge 6 Fitness Tracker - Obsidian", 3150],
];

/** The sample list, repeated with numbered variants to give the grid a few pages. */
export const sampleShopProducts: ShopProduct[] = Array.from({ length: 3 }, (_, round) =>
    SAMPLE_ITEMS.map(([brand, name, points], i): ShopProduct => {
        const index = round * SAMPLE_ITEMS.length + i;
        const pointsValue = round === 0 ? points : Math.round((points * (1 + round * 0.15)) / 10) * 10;
        return {
            id: `product-${index + 1}`,
            brand,
            category: CATEGORY_BY_BRAND[brand],
            name: round === 0 ? name : `${name} (Bundle ${round + 1})`,
            href: "#",
            pointsValue,
            points: `${formatNumber(pointsValue)} points`,
            imageSrc: SHOP_PLACEHOLDER_IMAGE,
            imageAlt: "",
            addedOrder: index,
        };
    }),
).flat();
