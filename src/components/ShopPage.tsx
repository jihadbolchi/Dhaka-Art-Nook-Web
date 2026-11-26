import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { Category, Product } from '../types';
import { getProductPricing, getTotalProductStock } from '../utils/commerce';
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

type PriceFilter = 'all' | 'under-500' | '500-1000' | 'above-1000';
type SortOption = 'featured' | 'price-asc' | 'price-desc';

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
  const [priceFilter, setPriceFilter] = useState<PriceFilter>('all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => {
        if (!p.active) return false;
        if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) {
          return false;
        }
        if (q) {
          const hay = `${p.title} ${p.categoryName} ${p.description}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        const totalStock = getTotalProductStock(p);
        if (inStockOnly && totalStock <= 0) return false;

        const price = getProductPricing(p).effectivePrice;
        if (priceFilter === 'under-500' && price >= 500) return false;
        if (priceFilter === '500-1000' && (price < 500 || price > 1000)) {
          return false;
        }
        if (priceFilter === 'above-1000' && price <= 1000) return false;

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price-asc') {
          return (
            getProductPricing(a).effectivePrice -
            getProductPricing(b).effectivePrice
          );
        }
        if (sortBy === 'price-desc') {
          return (
            getProductPricing(b).effectivePrice -
            getProductPricing(a).effectivePrice
          );
        }
        return Number(b.featured) - Number(a.featured);
      });
  }, [
    products,
    selectedCategoryId,
    searchQuery,
    inStockOnly,
    priceFilter,
    sortBy,
  ]);

  const resetFilters = () => {
    onCategoryChange('all');
    onSearchChange('');
    setPriceFilter('all');
    setInStockOnly(false);
    setSortBy('featured');
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6 overflow-x-hidden">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Art &amp; Craft Shop
          </h1>
          <p className="text-sm text-[#64748B] mt-1 tabular-nums">
            Showing {filteredProducts.length} supplies
          </p>
        </div>

        {/* Live Search */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search products..."
            aria-label="Filter shop products by keyword"
            className="w-full h-11 pl-10 pr-4 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:bg-white focus:border-[#00685B]"
          />
        </div>
      </div>

      {/* Category & Filter Controls */}
      <div className="space-y-4 min-w-0">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 max-w-full sm:overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => onCategoryChange('all')}
            className={`px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
              selectedCategoryId === 'all'
                ? 'bg-[#00685B] text-white'
                : 'bg-[#F8FAFC] text-[#64748B] border border-slate-200 hover:text-[#0F172A]'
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
                onClick={() => onCategoryChange(cat.id)}
                className={`px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  selectedCategoryId === cat.id
                    ? 'bg-[#00685B] text-white'
                    : 'bg-[#F8FAFC] text-[#64748B] border border-slate-200 hover:text-[#0F172A]'
                }`}
              >
                {cat.name}
              </button>
            ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC] border border-slate-200 rounded-xl p-3">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#00685B]" />
              Filters:
            </span>

            <select
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value as PriceFilter)}
              aria-label="Filter by price range"
              className="h-9 px-2.5 sm:px-3 bg-white border border-slate-200 rounded-lg text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#00685B]"
            >
              <option value="all">All Prices</option>
              <option value="under-500">Under ৳ 500</option>
              <option value="500-1000">৳ 500 – ৳ 1,000</option>
              <option value="above-1000">Above ৳ 1,000</option>
            </select>

            <label className="inline-flex items-center gap-2 px-2.5 sm:px-3 h-9 bg-white border border-slate-200 rounded-lg text-xs sm:text-sm text-[#0F172A] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="accent-[#00685B] w-4 h-4"
              />
              <span>In Stock Only</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort products"
              className="h-9 px-2.5 sm:px-3 bg-white border border-slate-200 rounded-lg text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#00685B]"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>

            {(selectedCategoryId !== 'all' ||
              searchQuery ||
              priceFilter !== 'all' ||
              inStockOnly) && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-3 h-9 text-xs font-semibold text-[#FF7A00] hover:bg-white rounded-lg transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="font-display font-semibold text-lg text-[#0F172A]">
            No supplies matched your filters
          </p>
          <p className="text-sm text-[#64748B]">
            Try clearing a filter or searching for resin, gypsum, wax, paint, or canvas.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 bg-[#00685B] text-white text-sm font-semibold rounded-lg hover:bg-[#005248] transition-colors"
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
