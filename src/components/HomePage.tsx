import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  PackageSearch,
  ShieldCheck,
  Truck,
  Wallet,
} from 'lucide-react';
import type { Category, Product, StorefrontSettings } from '../types';
import { HERO_STUDIO_ASSET } from '../seedData';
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
  const catBarRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    scrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, scrollLeft: 0, moved: false });

  const tabBarRef = useRef<HTMLDivElement | null>(null);
  const tabDragStateRef = useRef<{
    active: boolean;
    startX: number;
    scrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, scrollLeft: 0, moved: false });

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active),
    [categories]
  );
  const activeProducts = useMemo(
    () => products.filter((p) => p.active),
    [products]
  );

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

  const handleCategoryPillClick = (categoryId: string) => {
    if (dragStateRef.current.moved) {
      dragStateRef.current.moved = false;
      return;
    }
    setSelectedCategoryFilter(categoryId);
    if (categoryId !== 'all') {
      setActiveTab('all');
    }
  };

  const handleTabMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = tabBarRef.current;
    if (!el || e.button !== 0) return;
    tabDragStateRef.current = {
      active: true,
      startX: e.pageX,
      scrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handleTabMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = tabBarRef.current;
    if (!el || !tabDragStateRef.current.active) return;
    const dx = e.pageX - tabDragStateRef.current.startX;
    if (Math.abs(dx) > 5) {
      tabDragStateRef.current.moved = true;
    }
    if (tabDragStateRef.current.moved) {
      el.scrollLeft = tabDragStateRef.current.scrollLeft - dx;
    }
  };

  const handleTabMouseUpOrLeave = () => {
    tabDragStateRef.current.active = false;
  };

  const handleTabClick = (tabId: HomeTab) => {
    if (tabDragStateRef.current.moved) {
      tabDragStateRef.current.moved = false;
      return;
    }
    setActiveTab(tabId);
  };

  const collectionTabs: { id: HomeTab; label: string }[] = [
    { id: 'featured', label: 'Featured Products' },
    { id: 'bestsellers', label: 'Best Sellers' },
    { id: 'deals', label: 'Special Deals' },
    { id: 'all', label: 'All Products' },
  ];

  return (
    <main className="space-y-6 sm:space-y-9 overflow-x-hidden">
      {/* 1. Primary Hero Section (Single Craft Studio Thumbnail) */}
      <section>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-2 sm:pt-8 sm:pb-4 lg:pt-10 lg:pb-4">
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

      {/* 2. Compact Single-Row Horizontal Category Bar */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 overflow-x-hidden">
        <div className="flex items-center justify-between gap-4 mb-3 sm:mb-3.5">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#0F172A]">
            Shop by Category
          </h2>
          <button
            type="button"
            onClick={() => onShopNow('all')}
            className="text-xs sm:text-sm font-semibold text-[#0B6E68] hover:text-[#E06D2B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Full Shop
          </button>
        </div>

        <div
          ref={catBarRef}
          onMouseDown={handleCatMouseDown}
          onMouseMove={handleCatMouseMove}
          onMouseUp={handleCatMouseUpOrLeave}
          onMouseLeave={handleCatMouseUpOrLeave}
          role="region"
          aria-label="Shop by category"
          className="flex flex-nowrap items-center gap-2.5 w-full overflow-x-auto no-scrollbar scroll-smooth touch-pan-x select-none py-0.5 cursor-grab active:cursor-grabbing"
        >
          <button
            type="button"
            onClick={() => handleCategoryPillClick('all')}
            aria-pressed={selectedCategoryFilter === 'all'}
            className={`inline-flex items-center gap-2.5 p-1.5 pr-3.5 rounded-2xl border text-left whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer ${
              selectedCategoryFilter === 'all'
                ? 'bg-[#0B6E68] border-[#0B6E68] text-white shadow-[0_6px_20px_rgb(11,110,104,0.18)]'
                : 'bg-white/75 backdrop-blur-md border-white/90 text-[#0F172A] shadow-[0_4px_16px_rgb(0,0,0,0.04)] hover:bg-white hover:border-[#0B6E68]/40'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center font-display font-bold text-xs shrink-0 ${
                selectedCategoryFilter === 'all'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#0B6E68]/10 text-[#0B6E68]'
              }`}
            >
              All
            </div>
            <span className="font-display text-xs sm:text-sm font-semibold whitespace-nowrap">
              All Supplies
            </span>
          </button>

          {activeCategories.map((cat) => {
            const isSelected = selectedCategoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryPillClick(cat.id)}
                aria-pressed={isSelected}
                className={`inline-flex items-center gap-2.5 p-1.5 pr-3.5 rounded-2xl border text-left whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? 'bg-[#0B6E68] border-[#0B6E68] text-white shadow-[0_6px_20px_rgb(11,110,104,0.18)]'
                    : 'bg-white/75 backdrop-blur-md border-white/90 text-[#0F172A] shadow-[0_4px_16px_rgb(0,0,0,0.04)] hover:bg-white hover:border-[#0B6E68]/40'
                }`}
              >
                <div className="w-10 h-10 rounded-xl overflow-hidden bg-white/80 shrink-0">
                  <SafeImage
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="w-full h-full object-cover"
                    fallbackLabel={cat.name}
                  />
                </div>
                <span className="font-display text-xs sm:text-sm font-semibold whitespace-nowrap">
                  {cat.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Studio Picks & Offers + Filtered Catalog */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 overflow-x-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4 mb-4 sm:mb-5">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] whitespace-nowrap">
            {selectedCategoryFilter === 'all'
              ? 'Studio Picks & Offers'
              : activeCategories.find(
                  (c) => c.id === selectedCategoryFilter
                )?.name || 'Category Supplies'}
          </h2>

          <div
            ref={tabBarRef}
            onMouseDown={handleTabMouseDown}
            onMouseMove={handleTabMouseMove}
            onMouseUp={handleTabMouseUpOrLeave}
            onMouseLeave={handleTabMouseUpOrLeave}
            role="tablist"
            aria-label="Product collections"
            className="flex flex-nowrap items-center gap-2 w-full lg:w-auto overflow-x-auto no-scrollbar whitespace-nowrap scroll-smooth touch-pan-x select-none py-0.5 cursor-grab active:cursor-grabbing"
          >
            {collectionTabs.map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleTabClick(tab.id)}
                  className={`px-3.5 py-1.5 rounded-xl border text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#0F5156] border-[#0F5156] text-white shadow-xs'
                      : 'bg-white/75 backdrop-blur-md border-white/90 text-[#475569] hover:text-[#0F5156] hover:bg-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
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

        <div className="mt-7 sm:mt-8 text-center">
          <button
            type="button"
            onClick={() => onShopNow(selectedCategoryFilter)}
            className="group inline-flex items-center gap-2 px-6 py-3 bg-[#FFFDF9]/90 backdrop-blur-md border border-[#0F5156]/25 hover:border-[#0F5156] hover:bg-[#0F5156] text-[#0F5156] hover:text-white font-semibold text-sm rounded-xl shadow-[0_6px_20px_rgb(15,81,86,0.08)] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
          >
            <span>View All Supplies</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        </div>
      </section>

      {/* 4. Compact 2x2 Trust & Guarantee Strip */}
      <section
        aria-label="Storefront guarantees"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="bg-[#FFFDF9]/90 backdrop-blur-md border border-[#0F5156]/12 rounded-2xl shadow-[0_8px_28px_rgb(15,81,86,0.05)] p-3.5 sm:p-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0F5156]/10 text-[#0F5156] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-xs sm:text-sm font-bold text-[#0F172A] leading-tight">
                  100% Authentic Supplies
                </p>
                <p className="text-[11px] sm:text-xs text-[#475569] mt-0.5 leading-snug">
                  Curated Art Materials
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0F5156]/10 text-[#0F5156] flex items-center justify-center shrink-0">
                <Truck className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-xs sm:text-sm font-bold text-[#0F172A] leading-tight">
                  Nationwide Fast Delivery
                </p>
                <p className="text-[11px] sm:text-xs text-[#475569] mt-0.5 leading-snug tabular-nums">
                  Dhaka ৳{settings.deliveryChargeInsideDhaka ?? 80} &bull;
                  Outside ৳{settings.deliveryChargeOutsideDhaka ?? 130}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0F5156]/10 text-[#0F5156] flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-xs sm:text-sm font-bold text-[#0F172A] leading-tight">
                  Safe Payment Options
                </p>
                <p className="text-[11px] sm:text-xs text-[#475569] mt-0.5 leading-snug">
                  COD &amp; Instant bKash
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0F5156]/10 text-[#0F5156] flex items-center justify-center shrink-0">
                <PackageSearch className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-xs sm:text-sm font-bold text-[#0F172A] leading-tight">
                  Live Order Tracking
                </p>
                <p className="text-[11px] sm:text-xs text-[#475569] mt-0.5 leading-snug">
                  Real-time Status Updates
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
