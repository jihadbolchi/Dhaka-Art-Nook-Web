import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Clock, Zap } from 'lucide-react';
import type { Category, Product, StorefrontSettings } from '../types';
import { HERO_STUDIO_ASSET } from '../seedData';
import {
  getDiscountPercent,
  getProductPricing,
  getTotalProductStock,
} from '../utils/commerce';
import { ProductCard } from './ProductCard';
import { SafeImage } from './SafeImage';

interface HomePageProps {
  settings: StorefrontSettings;
  heroReady?: boolean;
  categories: Category[];
  products: Product[];
  onShopNow: (categoryId?: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

type HomeTab = 'featured' | 'bestsellers' | 'deals' | 'all';

function getDhakaMidnightRemaining(): {
  hours: string;
  minutes: string;
  seconds: string;
} {
  // Dhaka is UTC+6 year-round
  const now = new Date();
  const dhakaMs = now.getTime() + 6 * 60 * 60 * 1000;
  const dhakaDate = new Date(dhakaMs);
  const secondsPassed =
    dhakaDate.getUTCHours() * 3600 +
    dhakaDate.getUTCMinutes() * 60 +
    dhakaDate.getUTCSeconds();
  const remaining = Math.max(0, 86400 - secondsPassed);
  const h = Math.floor(remaining / 3600);
  const m = Math.floor((remaining % 3600) / 60);
  const s = remaining % 60;
  return {
    hours: String(h).padStart(2, '0'),
    minutes: String(m).padStart(2, '0'),
    seconds: String(s).padStart(2, '0'),
  };
}

export function HomePage({
  settings,
  heroReady = true,
  categories,
  products,
  onShopNow,
  onSelectProduct,
  onQuickAdd,
}: HomePageProps) {
  const [activeTab, setActiveTab] = useState<HomeTab>('featured');
  const [selectedCategoryFilter, setSelectedCategoryFilter] =
    useState<string>('all');
  const [countdown, setCountdown] = useState(getDhakaMidnightRemaining);
  const catalogSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(getDhakaMidnightRemaining());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active),
    [categories]
  );
  const activeProducts = useMemo(
    () => products.filter((p) => p.active),
    [products]
  );
  const featuredProducts = useMemo(
    () => activeProducts.filter((p) => p.featured),
    [activeProducts]
  );
  const bestSellers = useMemo(
    () => activeProducts.filter((p) => p.bestSeller),
    [activeProducts]
  );
  const dealProducts = useMemo(
    () =>
      activeProducts.filter(
        (p) =>
          p.isDeal ||
          (p.offerPrice !== null &&
            p.offerPrice !== undefined &&
            p.offerPrice < p.regularPrice)
      ),
    [activeProducts]
  );

  const maxDealDiscount = useMemo(() => {
    let maxPct = 0;
    for (const p of dealProducts) {
      const pricing = getProductPricing(p);
      const pct = getDiscountPercent(pricing.regularPrice, pricing.offerPrice);
      if (pct > maxPct) maxPct = pct;
    }
    return maxPct;
  }, [dealProducts]);

  const categoryScopedProducts = useMemo(() => {
    if (selectedCategoryFilter === 'all') return activeProducts;
    return activeProducts.filter(
      (p) => p.categoryId === selectedCategoryFilter
    );
  }, [activeProducts, selectedCategoryFilter]);

  const displayedProducts = useMemo(() => {
    if (activeTab === 'all') return categoryScopedProducts;
    if (activeTab === 'featured') {
      const matches = categoryScopedProducts.filter((p) => p.featured);
      return matches.length > 0 ? matches : categoryScopedProducts;
    }
    if (activeTab === 'bestsellers') {
      const matches = categoryScopedProducts.filter((p) => p.bestSeller);
      return matches.length > 0 ? matches : categoryScopedProducts;
    }
    const matches = categoryScopedProducts.filter(
      (p) =>
        p.isDeal ||
        (p.offerPrice !== null &&
          p.offerPrice !== undefined &&
          p.offerPrice < p.regularPrice)
    );
    return matches.length > 0 ? matches : categoryScopedProducts;
  }, [activeTab, categoryScopedProducts]);

  const visibleProducts =
    activeTab === 'all' || selectedCategoryFilter !== 'all'
      ? displayedProducts
      : displayedProducts.slice(0, 8);

  const handleCategoryPillClick = (categoryId: string) => {
    setSelectedCategoryFilter(categoryId);
    if (categoryId !== 'all') {
      setActiveTab('all');
    }
  };

  return (
    <main className="space-y-8 sm:space-y-12 overflow-x-hidden">
      {/* 1. Primary Hero Section (Single Craft Studio Thumbnail) */}
      <section>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 lg:py-12">
          {!heroReady ? (
            <div
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch animate-pulse"
              aria-busy="true"
              aria-label="Loading storefront banner"
              data-testid="hero-loading-skeleton"
            >
              <div className="lg:col-span-6 min-w-0 flex flex-col justify-center space-y-5">
                <div className="space-y-3">
                  <div className="h-9 sm:h-11 lg:h-12 bg-white/65 border border-white/80 rounded-xl w-11/12" />
                  <div className="h-9 sm:h-11 lg:h-12 bg-white/65 border border-white/80 rounded-xl w-3/4" />
                </div>
                <div className="space-y-2.5 max-w-xl">
                  <div className="h-4 sm:h-5 bg-white/55 rounded w-full" />
                  <div className="h-4 sm:h-5 bg-white/55 rounded w-5/6" />
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <div className="h-12 w-36 bg-white/70 border border-white/80 rounded-xl" />
                  <div className="h-12 w-40 bg-white/50 border border-white/80 rounded-xl" />
                </div>
              </div>

              <div className="lg:col-span-6 min-w-0">
                <div className="aspect-[16/10] lg:aspect-auto lg:h-full min-h-[210px] rounded-2xl border border-white/80 bg-white/65 backdrop-blur-md shadow-[0_8px_30px_rgb(0,0,0,0.04)]" />
              </div>
            </div>
          ) : (
            <div
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch"
              data-testid="hero-banner-live"
            >
              <div className="lg:col-span-6 min-w-0 flex flex-col justify-center space-y-4 sm:space-y-5">
                <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-extrabold text-[#0F172A] leading-[1.12] text-balance">
                  {settings.heroHeadline}
                </h1>
                <p className="text-sm sm:text-base text-[#475569] leading-relaxed max-w-xl">
                  {settings.heroSubtitle}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onShopNow(settings.heroCtaCategory || 'all')}
                    className="inline-flex items-center gap-2 px-5 sm:px-6 py-3 sm:py-3.5 bg-[#E06D2B] hover:bg-[#C85B1E] text-white font-semibold text-sm sm:text-base rounded-xl shadow-xs transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0"
                  >
                    <span>{settings.heroCtaText || 'Shop Now'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onShopNow('all')}
                    className="inline-flex items-center gap-2 px-4 sm:px-5 py-3 sm:py-3.5 bg-white/65 backdrop-blur-md border border-white/80 hover:border-[#0B6E68]/50 hover:bg-white/80 text-[#0F172A] font-semibold text-sm sm:text-base rounded-xl shadow-xs transition-all duration-200 whitespace-nowrap shrink-0"
                  >
                    Browse Catalog
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 min-w-0">
                <div className="h-full bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl overflow-hidden p-2 sm:p-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_36px_rgb(0,0,0,0.07)]">
                  <div className="aspect-[16/10] lg:aspect-auto lg:h-full min-h-[200px] sm:min-h-[260px] rounded-xl overflow-hidden bg-white/70">
                    <SafeImage
                      src={settings.heroImageUrl || HERO_STUDIO_ASSET}
                      alt={settings.heroHeadline}
                      className="w-full h-full object-cover"
                      fallbackLabel="Dhaka Art Nook Studio"
                      priority
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 2. Flash Offer Strip with Live Countdown Timer */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-[#0F172A]/95 backdrop-blur-md text-white px-4 py-3.5 sm:px-6 sm:py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 border border-white/15 shadow-[0_8px_30px_rgb(0,0,0,0.08)]">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#E06D2B] text-white text-xs font-bold whitespace-nowrap shrink-0">
              <Zap className="w-3.5 h-3.5 fill-current" />
              Flash Offers
            </span>
            <p className="text-xs sm:text-sm font-medium text-slate-200">
              {dealProducts.length} studio deals live · Up to{' '}
              <span className="text-[#E06D2B] font-bold tabular-nums">
                {Math.max(10, maxDealDiscount)}% off
              </span>{' '}
              {(settings.freeDeliveryMinOrder ?? 0) > 0
                ? `& Free Delivery on ৳ ${(settings.freeDeliveryMinOrder ?? 0).toLocaleString('en-US')}+`
                : '& Fast Delivery across Bangladesh'}
            </p>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
            <div
              className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums"
              aria-label="Flash offer countdown"
            >
              <Clock className="w-3.5 h-3.5 text-[#E06D2B]" />
              <span className="px-2 py-1 rounded bg-slate-800 text-white font-semibold">
                {countdown.hours}h
              </span>
              <span className="text-slate-400">:</span>
              <span className="px-2 py-1 rounded bg-slate-800 text-white font-semibold">
                {countdown.minutes}m
              </span>
              <span className="text-slate-400">:</span>
              <span className="px-2 py-1 rounded bg-slate-800 text-[#E06D2B] font-semibold">
                {countdown.seconds}s
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedCategoryFilter('all');
                setActiveTab('deals');
                catalogSectionRef.current?.scrollIntoView({
                  behavior: 'smooth',
                });
              }}
              className="px-3.5 py-2 rounded-xl bg-[#0B6E68] hover:bg-[#085550] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              View Deals
            </button>
          </div>
        </div>
      </section>

      {/* 3. Visual Category Pills (Frosted Glass Bento Grid, Filter on Click) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 overflow-x-hidden">
        <div className="flex items-end justify-between gap-4 mb-4 sm:mb-5">
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
              Shop by Craft Category
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
              Tap a craft supply category below to filter products immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onShopNow('all')}
            className="text-xs sm:text-sm font-semibold text-[#0B6E68] hover:text-[#E06D2B] transition-colors whitespace-nowrap shrink-0"
          >
            Full Shop
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => handleCategoryPillClick('all')}
            aria-pressed={selectedCategoryFilter === 'all'}
            className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-left transition-all duration-200 min-h-[58px] hover:-translate-y-0.5 ${
              selectedCategoryFilter === 'all'
                ? 'bg-[#0B6E68] border-[#0B6E68] text-white shadow-[0_8px_30px_rgb(11,110,104,0.20)]'
                : 'bg-white/60 backdrop-blur-md border-white/80 text-[#0F172A] shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:bg-white/75 hover:border-[#0B6E68]/40 hover:shadow-[0_14px_36px_rgb(0,0,0,0.07)]'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center font-display font-bold text-xs shrink-0 ${
                selectedCategoryFilter === 'all'
                  ? 'bg-white/15 text-white'
                  : 'bg-white/80 text-[#0B6E68] border border-white/90'
              }`}
            >
              All
            </div>
            <div className="min-w-0">
              <span className="font-display text-xs font-semibold block truncate">
                All Supplies
              </span>
              <span
                className={`text-[10px] tabular-nums block ${
                  selectedCategoryFilter === 'all'
                    ? 'text-white/85'
                    : 'text-[#64748B]'
                }`}
              >
                {activeProducts.length} items
              </span>
            </div>
          </button>

          {activeCategories.map((cat) => {
            const isSelected = selectedCategoryFilter === cat.id;
            const count = activeProducts.filter(
              (p) => p.categoryId === cat.id && getTotalProductStock(p) >= 0
            ).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryPillClick(cat.id)}
                aria-pressed={isSelected}
                className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-left transition-all duration-200 min-h-[58px] min-w-0 hover:-translate-y-0.5 ${
                  isSelected
                    ? 'bg-[#0B6E68] border-[#0B6E68] text-white shadow-[0_8px_30px_rgb(11,110,104,0.20)]'
                    : 'bg-white/60 backdrop-blur-md border-white/80 text-[#0F172A] shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:bg-white/75 hover:border-[#0B6E68]/40 hover:shadow-[0_14px_36px_rgb(0,0,0,0.07)]'
                }`}
              >
                <div className="w-10 h-10 rounded-xl overflow-hidden bg-white/80 border border-white/90 shrink-0">
                  <SafeImage
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="w-full h-full object-cover"
                    fallbackLabel={cat.name}
                  />
                </div>
                <div className="min-w-0">
                  <span className="font-display text-xs font-semibold block truncate">
                    {cat.name}
                  </span>
                  <span
                    className={`text-[10px] tabular-nums block ${
                      isSelected ? 'text-white/85' : 'text-[#64748B]'
                    }`}
                  >
                    {count} items
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Studio Picks & Offers + Filtered Catalog */}
      <section
        ref={catalogSectionRef}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 overflow-x-hidden"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5 sm:mb-6">
          <div className="flex items-end justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
                {selectedCategoryFilter === 'all'
                  ? 'Studio Picks & Offers'
                  : activeCategories.find(
                      (c) => c.id === selectedCategoryFilter
                    )?.name || 'Category Supplies'}
              </h2>
              <p className="text-xs sm:text-sm text-[#475569] mt-1">
                Fresh stock ready for dispatch across Dhaka and Bangladesh.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onShopNow(selectedCategoryFilter)}
              className="lg:hidden text-sm font-semibold text-[#0B6E68] hover:text-[#E06D2B] transition-colors whitespace-nowrap shrink-0"
            >
              Open Shop
            </button>
          </div>

          <div
            className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-white/60 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl w-full sm:w-auto lg:self-auto"
            role="tablist"
            aria-label="Product collections"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'featured'}
              onClick={() => setActiveTab('featured')}
              className={`px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap text-center ${
                activeTab === 'featured'
                  ? 'bg-[#0B6E68] text-white'
                  : 'text-[#475569] hover:text-[#0B6E68]'
              }`}
            >
              Featured Products
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'bestsellers'}
              onClick={() => setActiveTab('bestsellers')}
              className={`px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap text-center ${
                activeTab === 'bestsellers'
                  ? 'bg-[#0B6E68] text-white'
                  : 'text-[#475569] hover:text-[#0B6E68]'
              }`}
            >
              Best Sellers
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'deals'}
              onClick={() => setActiveTab('deals')}
              className={`px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap text-center ${
                activeTab === 'deals'
                  ? 'bg-[#E06D2B] text-white'
                  : 'text-[#475569] hover:text-[#E06D2B]'
              }`}
            >
              Special Deals
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'all'}
              onClick={() => setActiveTab('all')}
              className={`px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap text-center ${
                activeTab === 'all'
                  ? 'bg-[#0B6E68] text-white'
                  : 'text-[#475569] hover:text-[#0B6E68]'
              }`}
            >
              All Products
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
          {visibleProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onSelect={onSelectProduct}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>

        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => onShopNow(selectedCategoryFilter)}
            className="inline-flex items-center gap-2 px-6 py-3 bg-white/65 backdrop-blur-md border border-white/80 hover:border-[#0B6E68]/50 hover:bg-white/80 text-[#0F172A] font-semibold text-sm rounded-xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] transition-all duration-200 hover:-translate-y-0.5"
          >
            <span>Browse All Products &amp; Filters</span>
            <ArrowRight className="w-4 h-4 text-[#0B6E68]" />
          </button>
        </div>
      </section>
    </main>
  );
}
