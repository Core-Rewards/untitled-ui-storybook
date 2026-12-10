import type { FC } from "react";
import { Link } from "react-aria-components";
import { cx, sortCx } from "@/utils/cx";

// ── Types ─────────────────────────────────────────────────────────────────────

export type ProductType = {
    /** Unique identifier for the product. */
    id: string;
    /** Name of the product. */
    name: string;
    /** URL to link to when the product card is clicked. */
    href: string;
    /** Price or points display string (e.g. "131,000 points"). */
    points: string;
    /** Source URL for the product image. */
    imageSrc: string;
    /** Alt text for the product image. */
    imageAlt: string;
    /** Optional badge label shown over the image (e.g. "New", "Sale"). */
    badge?: string;
    /** Color variant for the badge. Defaults to "brand". */
    badgeColor?: "brand" | "success" | "error" | "warning" | "gray";
    /** Discounted points value. When set, `points` is shown with a strikethrough and this value is shown as the current price. */
    discountedPoints?: string;
};

export interface ProductCardProps {
    /** Product data to display. */
    product: ProductType;
    /**
     * `plain` (default): rounded image with the text below it.
     * `card`: a bordered tile with the image inset on white, the name clamped to two
     * lines and a leading number in `points` set larger than its unit, as in the Shop grid.
     */
    variant?: "plain" | "card";
    /** `card` only: the image fills the top of the tile edge to edge, with no inset. */
    fullBleedImage?: boolean;
    /** Additional class names applied to the root link element. */
    className?: string;
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = sortCx({
    root: "group block rounded-xl outline-brand focus-visible:outline-2 focus-visible:outline-offset-2",
    imageWrapper: "relative overflow-hidden rounded-xl",
    image: "aspect-square w-full bg-secondary object-cover transition duration-200 ease-linear group-hover:opacity-75 lg:aspect-7/8",
    badge: {
        base: "absolute top-2 left-2 rounded-full px-2.5 py-0.5 text-xs font-semibold text-white",
        brand: "bg-brand-solid",
        success: "bg-success-solid",
        error: "bg-error-solid",
        warning: "bg-warning-solid",
        gray: "bg-fg-quaternary",
    },
    name: "mt-4 text-sm font-medium text-secondary",
    points: "mt-1 text-md font-semibold text-primary",
    pointsDiscounted: "mt-1 flex items-baseline gap-2",
    pointsOriginal: "text-md font-semibold text-tertiary line-through",
    pointsSale: "text-md font-semibold text-primary",
    card: {
        root: "group flex h-full flex-col rounded-xl bg-primary p-3 shadow-xs sm:p-4 ring-1 ring-secondary outline-brand ring-inset transition duration-100 ease-linear hover:ring-primary focus-visible:outline-2 focus-visible:outline-offset-2",
        image: "aspect-square w-full rounded-lg bg-primary object-contain p-1 transition sm:p-2 duration-200 ease-linear group-hover:opacity-75",
        bleedRoot:
            "group relative flex h-full flex-col overflow-hidden rounded-xl bg-primary shadow-xs outline-brand transition duration-100 ease-linear after:pointer-events-none after:absolute after:inset-0 after:rounded-xl after:ring-1 after:ring-secondary after:ring-inset hover:after:ring-primary focus-visible:outline-2 focus-visible:outline-offset-2",
        bleedImageWrapper: "relative overflow-hidden",
        bleedImage: "aspect-square w-full bg-white object-contain object-center p-2 transition duration-200 ease-linear group-hover:opacity-75",
        bleedBody: "flex flex-1 flex-col p-3 sm:p-4",
        body: "flex flex-1 flex-col",
        name: "mt-4 line-clamp-2 text-sm font-medium text-primary",
        bleedName: "line-clamp-2 text-sm font-medium text-primary",
        points: "mt-auto flex items-baseline gap-2 pt-2",
        value: "text-md font-semibold sm:text-lg text-primary tabular-nums",
        unit: "text-sm text-tertiary",
    },
});

/** Splits "9,430 points" into its number and unit; anything else stays whole. */
const splitPoints = (points: string) => {
    const match = /^([\d.,]+)\s+(.+)$/.exec(points.trim());
    return match ? { value: match[1], unit: match[2] } : { value: points, unit: "" };
};

const CardPoints: FC<{ points: string; className?: string }> = ({ points, className }) => {
    const { value, unit } = splitPoints(points);
    return (
        <span className={cx("inline-flex items-baseline gap-1", className)}>
            <span className={styles.card.value}>{value}</span>
            {unit && <span className={styles.card.unit}>{unit}</span>}
        </span>
    );
};

// ── Component ─────────────────────────────────────────────────────────────────

export const ProductCard: FC<ProductCardProps> = ({ product, variant = "plain", fullBleedImage = false, className }) => {
    if (variant === "card") {
        const bleed = fullBleedImage;
        return (
            <Link href={product.href} className={cx(bleed ? styles.card.bleedRoot : styles.card.root, className)}>
                <div className={bleed ? styles.card.bleedImageWrapper : styles.imageWrapper}>
                    <img alt={product.imageAlt} src={product.imageSrc} loading="lazy" className={bleed ? styles.card.bleedImage : styles.card.image} />
                    {product.badge && <span className={cx(styles.badge.base, styles.badge[product.badgeColor ?? "brand"])}>{product.badge}</span>}
                </div>
                <div className={bleed ? styles.card.bleedBody : styles.card.body}>
                    <h3 className={bleed ? styles.card.bleedName : styles.card.name} title={product.name}>
                        {product.name}
                    </h3>
                    <p className={styles.card.points}>
                        {product.discountedPoints ? (
                            <>
                                <span className="text-sm text-tertiary line-through">{product.points}</span>
                                <CardPoints points={product.discountedPoints} />
                            </>
                        ) : (
                            <CardPoints points={product.points} />
                        )}
                    </p>
                </div>
            </Link>
        );
    }

    return (
        <Link href={product.href} className={cx(styles.root, className)}>
            <div className={styles.imageWrapper}>
                <img alt={product.imageAlt} src={product.imageSrc} className={styles.image} />
                {product.badge && <span className={cx(styles.badge.base, styles.badge[product.badgeColor ?? "brand"])}>{product.badge}</span>}
            </div>
            <h3 className={styles.name}>{product.name}</h3>
            {product.discountedPoints ? (
                <p className={styles.pointsDiscounted}>
                    <span className={styles.pointsOriginal}>{product.points}</span>
                    <span className={styles.pointsSale}>{product.discountedPoints}</span>
                </p>
            ) : (
                <p className={styles.points}>{product.points}</p>
            )}
        </Link>
    );
};
