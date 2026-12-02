import { type ClawItem, presentLayout } from "./claw-pile";
import type { ClawTheme, PresentSprite } from "./claw-themes";

/** Pattern fills used on present wraps. Render once inside the cabinet's <defs>. */
export const ItemPatterns = ({ uid }: { uid: string }) => (
    <>
        <pattern id={`${uid}-dots`} width="22" height="22" patternUnits="userSpaceOnUse">
            <circle cx="6" cy="6" r="3.2" fill="rgb(255 255 255 / 0.35)" />
            <circle cx="17" cy="17" r="3.2" fill="rgb(255 255 255 / 0.35)" />
        </pattern>
        <pattern id={`${uid}-stripes`} width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="7" height="18" fill="rgb(255 255 255 / 0.28)" />
        </pattern>
        <linearGradient id={`${uid}-shade`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity="0.18" />
            <stop offset="0.35" stopColor="#fff" stopOpacity="0.1" />
            <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </linearGradient>
        <radialGradient id={`${uid}-shine`} cx="0.35" cy="0.3" r="0.6">
            <stop offset="0" stopColor="#fff" stopOpacity="0.85" />
            <stop offset="0.35" stopColor="#fff" stopOpacity="0.15" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
    </>
);

/**
 * Draws a present (box, lid, ribbon and bow) or a capsule (two-tone sphere with a shine).
 * `lidLift` raises and tips the lid for the reveal; `split` parts a capsule's halves.
 */
export const ItemShape = ({
    item,
    kind,
    uid,
    sprites,
    lidLift = 0,
    split = 0,
}: {
    item: Pick<ClawItem, "w" | "h" | "wrap" | "ribbon" | "pattern" | "sprite">;
    kind: ClawTheme["item"];
    uid: string;
    /** The theme's painted presents. Items with a `sprite` index draw from these. */
    sprites?: PresentSprite[];
    lidLift?: number;
    split?: number;
}) => {
    const { w, h, wrap, ribbon, pattern } = item;
    const sprite = item.sprite !== undefined ? sprites?.[item.sprite] : undefined;
    if (sprite) {
        const L = presentLayout(sprite, w);
        return (
            <g>
                <image href={sprite.box.src} x={-w / 2} y={-L.boxH} width={w} height={L.boxH} />
                <g transform={`translate(${lidLift * w * 0.25} ${-lidLift * w * 0.62}) rotate(${lidLift * 24} 0 ${-L.boxH})`} opacity={1 - lidLift}>
                    <image href={sprite.lid.src} x={-L.lidW / 2} y={L.lidY} width={L.lidW} height={L.lidH} />
                </g>
            </g>
        );
    }
    if (kind === "capsule") {
        const r = w / 2;
        return (
            <g>
                <g transform={`translate(0 ${split * 24})`}>
                    <path d={`M ${-r} ${-r} A ${r} ${r} 0 0 0 ${r} ${-r} Z`} fill={ribbon} fillOpacity="0.92" />
                </g>
                <g transform={`translate(0 ${-split * 40}) rotate(${-split * 18})`}>
                    <path d={`M ${-r} ${-r} A ${r} ${r} 0 0 1 ${r} ${-r} Z`} fill={wrap} />
                    <rect x={-r} y={-r - 4} width={w} height="8" rx="4" fill="#fff" fillOpacity="0.5" />
                </g>
                {split === 0 && <circle cx="0" cy={-r} r={r} fill={`url(#${uid}-shine)`} />}
            </g>
        );
    }
    const bodyH = h * 0.76;
    const lidH = h * 0.24;
    const band = Math.max(10, w * 0.15);
    return (
        <g>
            {/* Box */}
            <rect x={-w / 2} y={-bodyH} width={w} height={bodyH} rx="4" fill={wrap} />
            {pattern !== "plain" && <rect x={-w / 2} y={-bodyH} width={w} height={bodyH} rx="4" fill={`url(#${uid}-${pattern})`} />}
            <rect x={-w / 2} y={-bodyH} width={w} height={bodyH} rx="4" fill={`url(#${uid}-shade)`} />
            <rect x={-band / 2} y={-bodyH} width={band} height={bodyH} fill={ribbon} />
            {/* Lid and bow lift together for the reveal */}
            <g transform={`translate(${lidLift * 30} ${-lidLift * 70}) rotate(${lidLift * 28} 0 ${-bodyH})`} opacity={1 - lidLift * 0.8}>
                <rect x={-w / 2 - 6} y={-bodyH - lidH} width={w + 12} height={lidH} rx="5" fill={wrap} />
                {pattern !== "plain" && <rect x={-w / 2 - 6} y={-bodyH - lidH} width={w + 12} height={lidH} rx="5" fill={`url(#${uid}-${pattern})`} />}
                <rect x={-w / 2 - 6} y={-bodyH - lidH} width={w + 12} height={lidH} rx="5" fill={`url(#${uid}-shade)`} />
                <rect x={-band / 2} y={-bodyH - lidH} width={band} height={lidH} fill={ribbon} />
                {/* Bow: two loops and a knot */}
                <g transform={`translate(0 ${-bodyH - lidH})`}>
                    <ellipse
                        cx={-w * 0.17}
                        cy={-w * 0.07}
                        rx={w * 0.2}
                        ry={w * 0.1}
                        transform={`rotate(-24 ${-w * 0.17} ${-w * 0.07})`}
                        fill="none"
                        stroke={ribbon}
                        strokeWidth={band * 0.55}
                    />
                    <ellipse
                        cx={w * 0.17}
                        cy={-w * 0.07}
                        rx={w * 0.2}
                        ry={w * 0.1}
                        transform={`rotate(24 ${w * 0.17} ${-w * 0.07})`}
                        fill="none"
                        stroke={ribbon}
                        strokeWidth={band * 0.55}
                    />
                    <circle cx="0" cy={-w * 0.02} r={band * 0.55} fill={ribbon} />
                </g>
            </g>
        </g>
    );
};
