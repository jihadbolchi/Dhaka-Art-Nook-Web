import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import type { Category, Product } from '../types';
import {
  type CatalogSortOption,
  filterAndSortProducts,
  formatBDT,
  getCatalogMaxPrice,
} from '../utils/commerce';
import { ProductCard } from './ProductCard';

interface ShopPageProps {
  categories: Category[];
  products: Product[];
  selectedCategoryId: string;
  onCategoryChange: (catId: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export function ShopPage({
  categories,
  products,
  selectedCategoryId,
  onCategoryChange,
  searchQuery,
  onSearchChange,
  onSelectProduct,
  onQuickAdd,
}: ShopPageProps) {
  const catalogMaxPrice = useMemo(
    () => getCatalogMaxPrice(products),
    [products]
  );

  const [minPriceInput, setMinPriceInput] = useState<string>('');
  const [maxPriceInput, setMaxPriceInput] = useState<string>('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<CatalogSortOption>('featured');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const catBarRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    scrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, scrollLeft: 0, moved: false });

  const parsedMinPrice = minPriceInput.trim() ? Number(minPriceInput) : null;
  const parsedMaxPrice = maxPriceInput.trim() ? Number(maxPriceInput) : null;

  const sliderValue =
    parsedMaxPrice !== null && Number.isFinite(parsedMaxPrice)
      ? Math.min(catalogMaxPrice, Math.max(0, parsedMaxPrice))
      : catalogMaxPrice;

  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        categoryId: selectedCategoryId,
        searchQuery,
        minPrice: parsedMinPrice,
        maxPrice: parsedMaxPrice,
        inStockOnly,
        sortBy,
      }),
    [
      products,
      selectedCategoryId,
      searchQuery,
      parsedMinPrice,
      parsedMaxPrice,
      inStockOnly,
      sortBy,
    ]
  );

  const activeFilterCount =
    (selectedCategoryId !== 'all' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0) +
    (minPriceInput.trim() ? 1 : 0) +
    (maxPriceInput.trim() ? 1 : 0) +
    (inStockOnly ? 1 : 0);

  const resetFilters = () => {
    onCategoryChange('all');
    onSearchChange('');
    setMinPriceInput('');
    setMaxPriceInput('');
    setInStockOnly(false);
    setSortBy('featured');
  };

  const handleCatMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = catBarRef.current;
    if (!el || e.button !== 0) return;
    dragStateRef.current = {
      active: true,
      startX: e.pageX,
      scrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handleCatMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = catBarRef.current;
    if (!el || !dragStateRef.current.active) return;
    const dx = e.pageX - dragStateRef.current.startX;
    if (Math.abs(dx) > 5) {
      dragStateRef.current.moved = true;
    }
    if (dragStateRef.current.moved) {
      el.scrollLeft = dragStateRef.current.scrollLeft - dx;
    }
  };

  const handleCatMouseUpOrLeave = () => {
    dragStateRef.current.active = false;
  };

  const handleCategoryClick = (catId: string) => {
    if (dragStateRef.current.moved) {
      dragStateRef.current.moved = false;
      return;
    }
    onCategoryChange(catId);
  };

  return (
    <main className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 pb-8 sm:py-6 space-y-3 sm:space-y-4 overflow-x-hidden">
      {/* Compact Header & Inline Item Count */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight">
            All Products
          </h1>
          <span className="text-xs sm:text-sm font-semibold text-[#64748B] tabular-nums">
            ({filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'items'})
          </span>
        </div>

        {searchQuery.trim() && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B6E68]/10 text-[#0B6E68] text-xs font-semibold hover:bg-[#0B6E68]/15 transition-colors"
            aria-label={`Clear search filter ${searchQuery}`}
          >
            <span className="truncate max-w-[160px]">
              Search: &ldquo;{searchQuery.trim()}&rdquo;
            </span>
            <X className="w-3.5 h-3.5 shrink-0" />
          </button>
        )}
      </div>

      {/* Single-Row Horizontal Scrollable Category Bar + Minimal Filter & Sort Row */}
      <div className="space-y-2.5 min-w-0">
        <div
          ref={catBarRef}
          onMouseDown={handleCatMouseDown}
          onMouseMove={handleCatMouseMove}
          onMouseUp={handleCatMouseUpOrLeave}
          onMouseLeave={handleCatMouseUpOrLeave}
          role="region"
          aria-label="Product categories"
          className="flex flex-nowrap items-center gap-2 w-full overflow-x-auto no-scrollbar scroll-smooth touch-pan-x select-none pb-0.5 cursor-grab active:cursor-grabbing"
        >
          <button
            type="button"
            onClick={() => handleCategoryClick('all')}
            aria-pressed={selectedCategoryId === 'all'}
            className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
              selectedCategoryId === 'all'
                ? 'bg-[#0B6E68] text-white border-[#0B6E68] shadow-xs'
                : 'bg-white/70 backdrop-blur-md text-[#475569] border-white/80 hover:text-[#0B6E68] hover:bg-white'
            }`}
          >
            All Categories
          </button>
          {categories
            .filter((c) => c.active)
            .map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryClick(cat.id)}
                aria-pressed={selectedCategoryId === cat.id}
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  selectedCategoryId === cat.id
                    ? 'bg-[#0B6E68] text-white border-[#0B6E68] shadow-xs'
                    : 'bg-white/70 backdrop-blur-md text-[#475569] border-white/80 hover:text-[#0B6E68] hover:bg-white'
                }`}
              >
                {cat.name}
              </button>
            ))}
        </div>

        {/* Mobile Compact Filter Trigger + Sort Bar */}
        <div className="flex md:hidden items-center justify-between gap-2 bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_6px_24px_rgb(0,0,0,0.04)] rounded-xl p-1.5">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 h-9 bg-white/90 border border-slate-200/70 rounded-lg text-xs font-semibold text-[#0F172A]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#0B6E68]" />
            <span>
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </span>
          </button>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as CatalogSortOption)}
            aria-label="Sort products mobile"
            className="h-9 px-2.5 bg-white/90 border border-slate-200/70 rounded-lg text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#0B6E68]"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="newest">Sort: Newest</option>
          </select>
        </div>

        {/* Desktop Minimal Filter & Sort Bar */}
        <div className="hidden md:flex flex-wrap items-center justify-between gap-3 bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_6px_24px_rgb(0,0,0,0.04)] rounded-xl px-3.5 py-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#0B6E68]" />
              Price (৳):
            </span>

            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                max={catalogMaxPrice}
                value={minPriceInput}
                onChange={(e) => setMinPriceInput(e.target.value)}
                placeholder="Min ৳"
                aria-label="Minimum price in BDT"
                className="w-20 h-8 px-2 bg-white/90 border border-slate-200/70 rounded-lg text-xs text-[#0F172A] tabular-nums focus:outline-none focus:border-[#0B6E68]"
              />
              <span className="text-xs text-[#64748B]">–</span>
              <input
                type="number"
                min={0}
                max={catalogMaxPrice}
                value={maxPriceInput}
                onChange={(e) => setMaxPriceInput(e.target.value)}
                placeholder={`Max ${formatBDT(catalogMaxPrice)}`}
                aria-label="Maximum price in BDT"
                className="w-28 h-8 px-2 bg-white/90 border border-slate-200/70 rounded-lg text-xs text-[#0F172A] tabular-nums focus:outline-none focus:border-[#0B6E68]"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="range"
                min={100}
                max={catalogMaxPrice}
                step={50}
                value={sliderValue}
                onChange={(e) => setMaxPriceInput(e.target.value)}
                aria-label="Maximum price slider"
                className="w-24 accent-[#0B6E68] cursor-pointer"
              />
              <span className="text-xs text-[#64748B] tabular-nums whitespace-nowrap">
                Up to {formatBDT(sliderValue)}
              </span>
            </div>

            <label className="inline-flex items-center gap-1.5 px-2.5 h-8 bg-white/90 border border-slate-200/70 rounded-lg text-xs font-medium text-[#0F172A] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="accent-[#0B6E68] w-3.5 h-3.5"
              />
              <span>In Stock Only</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as CatalogSortOption)}
              aria-label="Sort products"
              className="h-8 px-2.5 bg-white/90 border border-slate-200/70 rounded-lg text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#0B6E68]"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="newest">Sort: Newest</option>
            </select>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-2.5 h-8 text-xs font-semibold text-[#E06D2B] hover:bg-white rounded-lg transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Slide-Over Filter Drawer */}
      {mobileFiltersOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs md:hidden no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Catalog Filters"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileFiltersOpen(false);
          }}
        >
          <div className="w-full max-w-xs bg-white h-full flex flex-col shadow-2xl">
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-[#0F172A]">
                Filter Supplies
              </h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="w-10 h-10 rounded-lg flex items-center justify-center text-[#64748B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              <div className="space-y-2">
                <label
                  htmlFor="mobile-cat-select"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Category
                </label>
                <select
                  id="mobile-cat-select"
                  value={selectedCategoryId}
                  onChange={(e) => onCategoryChange(e.target.value)}
                  className="w-full h-11 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm text-[#0F172A]"
                >
                  <option value="all">All Categories</option>
                  {categories
                    .filter((c) => c.active)
                    .map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="space-y-2.5">
                <span className="block text-xs font-semibold text-[#0F172A]">
                  Price Range (৳)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={0}
                    max={catalogMaxPrice}
                    value={minPriceInput}
                    onChange={(e) => setMinPriceInput(e.target.value)}
                    placeholder="Min ৳"
                    aria-label="Mobile minimum price in BDT"
                    className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm tabular-nums"
                  />
                  <input
                    type="number"
                    min={0}
                    max={catalogMaxPrice}
                    value={maxPriceInput}
                    onChange={(e) => setMaxPriceInput(e.target.value)}
                    placeholder={`Max ${catalogMaxPrice}`}
                    aria-label="Mobile maximum price in BDT"
                    className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm tabular-nums"
                  />
                </div>
                <input
                  type="range"
                  min={100}
                  max={catalogMaxPrice}
                  step={50}
                  value={sliderValue}
                  onChange={(e) => setMaxPriceInput(e.target.value)}
                  aria-label="Mobile maximum price slider"
                  className="w-full accent-[#0B6E68]"
                />
                <p className="text-xs text-[#64748B] tabular-nums">
                  Max price: {formatBDT(sliderValue)}
                </p>
              </div>

              <label className="flex items-center gap-2.5 p-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm font-medium text-[#0F172A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                  className="accent-[#0B6E68] w-4 h-4"
                />
                <span>In Stock Only</span>
              </label>
            </div>

            <div className="p-4 border-t border-slate-200 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={resetFilters}
                className="h-11 rounded-lg border border-slate-200 text-xs font-semibold text-[#0F172A]"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="h-11 rounded-lg bg-[#0B6E68] text-white text-xs font-semibold"
              >
                Show {filteredProducts.length} Items
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white/60 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-10 text-center space-y-3">
          <p className="font-display font-semibold text-lg text-[#0F172A]">
            No supplies matched your filters
          </p>
          <p className="text-sm text-[#64748B]">
            Try clearing a filter or adjusting your ৳ price range.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 bg-[#0B6E68] text-white text-sm font-semibold rounded-xl hover:bg-[#085550] transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onSelect={onSelectProduct}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>
      )}
    </main>
  );
}
