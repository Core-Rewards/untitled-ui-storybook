import { useId, useMemo, useRef, useState } from "react";
import type { FC, ReactNode } from "react";
import { Button as AriaButton } from "react-aria-components";
import { ChevronDown, ChevronRight, FilterLines, Grid01, SearchLg } from "@untitledui/icons";
import { Button } from "@/components/base/buttons/button";
import { CloseButton } from "@/components/base/buttons/close-button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { Dropdown } from "@/components/base/dropdown/dropdown";
import { Input } from "@/components/base/input/input";
import { ProductCard } from "@/components/base/product-card/product-card";
import { Select } from "@/components/base/select/select";
import { SelectItem } from "@/components/base/select/select-item";
import { cx } from "@/utils/cx";
import { formatNumber } from "@/utils/format";
import { SHOP_ALL_BRANDS, SHOP_CATEGORIES, SHOP_POPULAR_BRANDS } from "./shop-sample-data";
import type { ShopProduct } from "./shop-sample-data";

// ─── Types ────────────────────────────────────────────────────────────────────

export type ShopSort = "newest" | "points-asc" | "points-desc" | "name";

export interface ShopPageProps {
    products: ShopProduct[];
    /** The participant's balance, used by "Filter by my points". */
    pointsBalance?: number;
    /** Brands listed under Popular Brands. */
    popularBrands?: string[];
    /** Every brand offered under Filter by Brand. The first ten show until "Show all brands". */
    brands?: string[];
    categories?: string[];
    /** Products per page. With `pageSizeOptions`, the first option is used instead. */
    pageSize?: number;
    /** Shows a "View: 48 96 144 | 112 items" control above the grid with these page sizes. */
    pageSizeOptions?: number[];
    /** Products per row at full width. Defaults to 3. */
    columns?: 3 | 4;
    defaultSort?: ShopSort;
    /** Products already on the participant's wishlist when the page opens. */
    defaultWishlistIds?: string[];
    /** Called when a card's heart is toggled, so the app can save the change. */
    onWishlistChange?: (productId: string, isWishlisted: boolean) => void;
    /** Legal line under the grid. */
    disclaimer?: ReactNode;
    className?: string;
}

const SORT_OPTIONS: Array<{ id: ShopSort; label: string }> = [
    { id: "newest", label: "Newest items" },
    { id: "points-asc", label: "Points: low to high" },
    { id: "points-desc", label: "Points: high to low" },
    { id: "name", label: "Name: A to Z" },
];

const COLLAPSED_BRAND_COUNT = 10;

const DEFAULT_DISCLAIMER =
    "The merchants represented are not sponsors of the rewards or otherwise affiliated with this company. The logos and other identifying marks attached are trademarks of and owned by each represented company and/or its affiliates. Please visit each company's website for additional terms and conditions.";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const parsePoints = (value: string) => {
    const digits = value.replace(/\D/g, "");
    return digits ? Number(digits) : undefined;
};

/** Page numbers to show, with `null` for a gap: 1 2 3 … 9, or 1 … 4 5 6 … 9. */
const pageList = (page: number, total: number): Array<number | null> => {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const start = Math.max(2, Math.min(page - 1, total - 4));
    const end = Math.min(total - 1, Math.max(page + 1, 5));
    const middle = Array.from({ length: end - start + 1 }, (_, i) => start + i);
    return [1, ...(start > 2 ? [null] : []), ...middle, ...(end < total - 1 ? [null] : []), total];
};

const sortProducts = (products: ShopProduct[], sort: ShopSort) => {
    const sorted = [...products];
    switch (sort) {
        case "points-asc":
            return sorted.sort((a, b) => a.pointsValue - b.pointsValue);
        case "points-desc":
            return sorted.sort((a, b) => b.pointsValue - a.pointsValue);
        case "name":
            return sorted.sort((a, b) => a.name.localeCompare(b.name));
        default:
            return sorted.sort((a, b) => a.addedOrder - b.addedOrder);
    }
};

// ─── Pieces ───────────────────────────────────────────────────────────────────

const FilterPanel: FC<{ title: string; children: ReactNode }> = ({ title, children }) => (
    <section className="rounded-xl bg-primary p-4 shadow-xs ring-1 ring-secondary ring-inset">
        <h2 className="text-sm font-semibold text-primary">{title}</h2>
        <div className="mt-3">{children}</div>
    </section>
);

const ShopPagination: FC<{ page: number; totalPages: number; from: number; to: number; total: number; onPageChange: (page: number) => void }> = ({
    page,
    totalPages,
    from,
    to,
    total,
    onPageChange,
}) => (
    <nav
        aria-label="Product pages"
        className="flex flex-col items-center gap-3 rounded-xl bg-primary px-4 py-3 shadow-xs ring-1 ring-secondary ring-inset sm:flex-row sm:justify-between"
    >
        <p className="text-sm text-tertiary">
            Items {formatNumber(from)} to {formatNumber(to)} of {formatNumber(total)}
        </p>
        <div className="flex items-center gap-1">
            <Button color="link-gray" size="sm" isDisabled={page <= 1} onClick={() => onPageChange(page - 1)} className="px-2">
                Previous
            </Button>
            {pageList(page, totalPages).map((n, i) =>
                n === null ? (
                    <span key={`gap-${i}`} className="w-8 text-center text-sm text-quaternary" aria-hidden>
                        …
                    </span>
                ) : (
                    <AriaButton
                        key={n}
                        aria-label={`Page ${n}`}
                        aria-current={n === page ? "page" : undefined}
                        onPress={() => onPageChange(n)}
                        className={cx(
                            "flex size-9 cursor-pointer items-center justify-center rounded-lg text-sm font-medium tabular-nums outline-focus-ring focus-visible:outline-2 focus-visible:outline-offset-2",
                            n === page ? "bg-brand-solid text-white" : "text-secondary hover:bg-primary_hover hover:text-secondary_hover",
                        )}
                    >
                        {n}
                    </AriaButton>
                ),
            )}
            <Button color="link-gray" size="sm" isDisabled={page >= totalPages} onClick={() => onPageChange(page + 1)} className="px-2">
                Next
            </Button>
        </div>
    </nav>
);

const ViewBar: FC<{ options: number[]; pageSize: number; total: number; onChange: (size: number) => void }> = ({ options, pageSize, total, onChange }) => (
    <div className="flex items-center gap-3 text-sm">
        <div role="group" aria-label="Products per page" className="flex items-center gap-1">
            <span className="mr-1 font-medium text-secondary">View:</span>
            {options.map((size) => (
                <AriaButton
                    key={size}
                    aria-pressed={size === pageSize}
                    aria-label={`Show ${size} per page`}
                    onPress={() => onChange(size)}
                    className={cx(
                        "cursor-pointer rounded-md px-1.5 py-0.5 tabular-nums outline-focus-ring focus-visible:outline-2",
                        size === pageSize ? "font-semibold text-brand-secondary underline underline-offset-4" : "text-tertiary hover:text-secondary",
                    )}
                >
                    {size}
                </AriaButton>
            ))}
        </div>
        <span aria-hidden className="h-4 w-px bg-border-primary" />
        <span className="text-tertiary tabular-nums">
            {formatNumber(total)} {total === 1 ? "item" : "items"}
        </span>
    </div>
);

// ─── Page ─────────────────────────────────────────────────────────────────────

/**
 * The Shop Rewards page body: search and categories, a filter column (popular
 * brands, point range, brand checkboxes) and a paged grid of product cards.
 * Render it inside `AppShell`.
 */
export const ShopPage: FC<ShopPageProps> = ({
    products,
    pointsBalance,
    popularBrands = SHOP_POPULAR_BRANDS,
    brands = SHOP_ALL_BRANDS,
    categories = SHOP_CATEGORIES,
    pageSize: defaultPageSize = 18,
    pageSizeOptions,
    columns = 3,
    defaultWishlistIds = [],
    onWishlistChange,
    defaultSort = "newest",
    disclaimer = DEFAULT_DISCLAIMER,
    className,
}) => {
    const [query, setQuery] = useState("");
    const [category, setCategory] = useState<string | null>(null);
    const [sort, setSort] = useState<ShopSort>(defaultSort);
    const [minPoints, setMinPoints] = useState("");
    const [maxPoints, setMaxPoints] = useState("");
    const [withinBalance, setWithinBalance] = useState(false);
    const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
    const [showAllBrands, setShowAllBrands] = useState(false);
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [page, setPage] = useState(1);
    const sortLabelId = useId();
    const searchRef = useRef<HTMLInputElement>(null);
    const [wishlist, setWishlist] = useState(() => new Set(defaultWishlistIds));
    const toggleWishlist = (productId: string, on: boolean) => {
        setWishlist((prev) => {
            const next = new Set(prev);
            if (on) next.add(productId);
            else next.delete(productId);
            return next;
        });
        onWishlistChange?.(productId, on);
    };
    const [pageSize, setPageSize] = useState(pageSizeOptions?.[0] ?? defaultPageSize);

    // Any filter change returns to the first page.
    const update =
        <T,>(setter: (value: T) => void) =>
        (value: T) => {
            setter(value);
            setPage(1);
        };

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        const min = parsePoints(minPoints);
        const typedMax = parsePoints(maxPoints);
        const max = withinBalance && pointsBalance !== undefined ? Math.min(pointsBalance, typedMax ?? Infinity) : typedMax;
        const brandSet = new Set(selectedBrands.map((b) => b.toLowerCase()));
        return sortProducts(
            products.filter(
                (p) =>
                    (!q || p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q)) &&
                    (!category || p.category === category) &&
                    (min === undefined || p.pointsValue >= min) &&
                    (max === undefined || p.pointsValue <= max) &&
                    (brandSet.size === 0 || brandSet.has(p.brand.toLowerCase())),
            ),
            sort,
        );
    }, [products, query, category, minPoints, maxPoints, withinBalance, pointsBalance, selectedBrands, sort]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const currentPage = Math.min(page, totalPages);
    const pageItems = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    const hasFilters = Boolean(query || category || minPoints || maxPoints || withinBalance || selectedBrands.length);
    const clearFilters = () => {
        setQuery("");
        setCategory(null);
        setMinPoints("");
        setMaxPoints("");
        setWithinBalance(false);
        setSelectedBrands([]);
        setPage(1);
    };

    const toggleBrand = (brand: string, on: boolean) => update(setSelectedBrands)(on ? [...selectedBrands, brand] : selectedBrands.filter((b) => b !== brand));

    const crumb = category ?? (selectedBrands.length === 1 ? selectedBrands[0] : selectedBrands.length > 1 ? "Brands" : "Popular Brands");
    const visibleBrands = showAllBrands ? brands : brands.slice(0, COLLAPSED_BRAND_COUNT);

    const goToPage = (n: number) => {
        setPage(n);
        document.getElementById("shop-results")?.scrollIntoView({ block: "start", behavior: "smooth" });
    };

    return (
        <div className={cx("flex flex-col gap-8", className)}>
            {/* Search */}
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
                <Dropdown.Root>
                    <Button color="secondary" size="md" iconLeading={Grid01} iconTrailing={ChevronDown} className="self-start">
                        Categories
                    </Button>
                    <Dropdown.Popover className="w-56">
                        <Dropdown.Menu onAction={(key) => update(setCategory)(key === "all" ? null : String(key))}>
                            <Dropdown.Item id="all" label="All categories" />
                            {categories.map((c) => (
                                <Dropdown.Item key={c} id={c} label={c} />
                            ))}
                        </Dropdown.Menu>
                    </Dropdown.Popover>
                </Dropdown.Root>
                <div className="relative min-w-0 sm:flex-1">
                    <Input
                        ref={searchRef}
                        aria-label="Search rewards"
                        placeholder="What can we help you find?"
                        icon={SearchLg}
                        value={query}
                        onChange={update(setQuery)}
                        onKeyDown={(e) => {
                            if (e.key === "Escape" && query) update(setQuery)("");
                            else e.continuePropagation();
                        }}
                        inputClassName={cx(query && "pr-11")}
                    />
                    {query && (
                        <CloseButton
                            size="xs"
                            label="Clear search"
                            onPress={() => {
                                update(setQuery)("");
                                searchRef.current?.focus();
                            }}
                            className="absolute top-1/2 right-1.5 -translate-y-1/2"
                        />
                    )}
                </div>
            </div>

            <div id="shop-results" className="flex scroll-mt-4 flex-col gap-6">
                {/* Breadcrumb and sort */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <nav aria-label="Breadcrumb">
                        <ol className="flex items-center gap-1.5 text-sm">
                            <li>
                                <AriaButton onPress={clearFilters} className="cursor-pointer rounded font-medium text-tertiary outline-focus-ring hover:text-secondary focus-visible:outline-2">
                                    Shop
                                </AriaButton>
                            </li>
                            <li aria-hidden>
                                <ChevronRight className="size-4 text-fg-quaternary" />
                            </li>
                            <li aria-current="page" className="font-semibold text-brand-secondary">
                                {crumb}
                            </li>
                        </ol>
                    </nav>
                    <div className="flex w-full items-center gap-3 sm:w-auto">
                        <Button color="secondary" size="md" iconLeading={FilterLines} onClick={() => setFiltersOpen((o) => !o)} aria-expanded={filtersOpen} className="lg:hidden">
                            Filters
                        </Button>
                        <span id={sortLabelId} className="text-sm font-medium whitespace-nowrap text-secondary">
                            Sort by
                        </span>
                        <Select
                            aria-labelledby={sortLabelId}
                            size="md"
                            className="min-w-0 flex-1 sm:w-56 sm:flex-none"
                            items={SORT_OPTIONS}
                            selectedKey={sort}
                            onSelectionChange={(key) => key != null && update(setSort)(key as ShopSort)}
                        >
                            {(item) => <SelectItem id={item.id} label={item.label} />}
                        </Select>
                    </div>
                </div>

                {/* In the 4-across layout the filter column takes one of five equal tracks, so it matches a card's width. */}
                <div
                    className={cx(
                        "grid grid-cols-1 lg:grid-cols-[15rem_minmax(0,1fr)]",
                        columns === 4 ? "gap-6 xl:grid-cols-5 xl:gap-4" : "gap-6",
                    )}
                >
                    {/* Filters */}
                    <aside aria-label="Filters" className={cx("flex min-w-0 flex-col gap-4", !filtersOpen && "max-lg:hidden")}>
                        <FilterPanel title="Popular Brands">
                            <ul className="-mx-2 flex flex-col gap-0.5">
                                {popularBrands.map((brand) => {
                                    const isActive = selectedBrands.length === 1 && selectedBrands[0] === brand;
                                    return (
                                        <li key={brand}>
                                            <AriaButton
                                                onPress={() => update(setSelectedBrands)(isActive ? [] : [brand])}
                                                className={cx(
                                                    "w-full cursor-pointer rounded-md px-2 py-1 text-left text-sm outline-focus-ring focus-visible:outline-2",
                                                    isActive ? "bg-brand-primary font-semibold text-brand-secondary" : "text-tertiary hover:bg-primary_hover hover:text-secondary",
                                                )}
                                            >
                                                {brand}
                                            </AriaButton>
                                        </li>
                                    );
                                })}
                            </ul>
                        </FilterPanel>

                        <FilterPanel title="Filter by Point Range">
                            <div className="flex items-end gap-2">
                                <Input label="Min" size="sm" inputMode="numeric" placeholder="0" value={minPoints} onChange={update(setMinPoints)} className="min-w-0 flex-1" />
                                <span className="pb-2 text-xs text-quaternary">to</span>
                                <Input
                                    label="Max"
                                    size="sm"
                                    inputMode="numeric"
                                    placeholder="Any"
                                    value={maxPoints}
                                    onChange={update(setMaxPoints)}
                                    className="min-w-0 flex-1"
                                />
                            </div>
                            {pointsBalance !== undefined && (
                                <Checkbox
                                    className="mt-3"
                                    isSelected={withinBalance}
                                    onChange={update(setWithinBalance)}
                                    label="Filter by my points"
                                    hint={`Up to ${formatNumber(pointsBalance)} points`}
                                />
                            )}
                        </FilterPanel>

                        <FilterPanel title="Filter by Brand">
                            <div className="flex flex-col gap-2.5">
                                {visibleBrands.map((brand) => (
                                    <Checkbox key={brand} label={brand} isSelected={selectedBrands.includes(brand)} onChange={(on) => toggleBrand(brand, on)} />
                                ))}
                            </div>
                            {brands.length > COLLAPSED_BRAND_COUNT && (
                                <Button color="link-color" size="sm" className="mt-3" onClick={() => setShowAllBrands((s) => !s)}>
                                    {showAllBrands ? "Show fewer brands" : "Show all brands"}
                                </Button>
                            )}
                        </FilterPanel>

                        <Button color="secondary" size="sm" isDisabled={!hasFilters} onClick={clearFilters} className="self-start">
                            Clear filters
                        </Button>
                    </aside>

                    {/* Results */}
                    <div className={cx("flex min-w-0 flex-col gap-6", columns === 4 && "xl:col-span-4")}>
                        {pageSizeOptions && pageSizeOptions.length > 0 && (
                            <ViewBar options={pageSizeOptions} pageSize={pageSize} total={filtered.length} onChange={update(setPageSize)} />
                        )}
                        {pageItems.length > 0 ? (
                            <ul className={cx("grid grid-cols-2 gap-3 sm:gap-4", columns === 4 ? "md:grid-cols-3 xl:grid-cols-4" : "xl:grid-cols-3")}>
                                {pageItems.map((product) => (
                                    <li key={product.id}>
                                        <ProductCard
                                            product={product}
                                            variant="card"
                                            fullBleedImage={columns === 4}
                                            isWishlisted={wishlist.has(product.id)}
                                            onWishlistChange={(on) => toggleWishlist(product.id, on)}
                                        />
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <div className="flex flex-col items-center gap-3 rounded-xl px-6 py-16 text-center ring-1 ring-secondary ring-inset">
                                <SearchLg className="size-6 text-fg-quaternary" />
                                <p className="text-md font-semibold text-primary">No rewards match these filters</p>
                                <p className="text-sm text-tertiary">Try a different search or widen the point range.</p>
                                <Button color="secondary" size="sm" onClick={clearFilters}>
                                    Clear filters
                                </Button>
                            </div>
                        )}

                        {filtered.length > 0 && (
                            <ShopPagination
                                page={currentPage}
                                totalPages={totalPages}
                                from={(currentPage - 1) * pageSize + 1}
                                to={Math.min(currentPage * pageSize, filtered.length)}
                                total={filtered.length}
                                onPageChange={goToPage}
                            />
                        )}

                        {disclaimer && <p className="text-center text-xs text-quaternary">{disclaimer}</p>}
                    </div>
                </div>
            </div>
        </div>
    );
};
