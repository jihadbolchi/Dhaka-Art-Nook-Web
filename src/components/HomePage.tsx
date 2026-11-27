import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Category, Product, StorefrontSettings } from '../types';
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

  const activeProducts = products.filter((p) => p.active);
  const featuredProducts = activeProducts.filter((p) => p.featured);
  const bestSellers = activeProducts.filter((p) => p.bestSeller);
  const dealProducts = activeProducts.filter(
    (p) => p.isDeal || (p.offerPrice !== null && p.offerPrice !== undefined && p.offerPrice < p.regularPrice)
  );

  const displayedProducts =
    activeTab === 'all'
      ? activeProducts
      : activeTab === 'featured'
        ? featuredProducts.length > 0
          ? featuredProducts
          : activeProducts
        : activeTab === 'bestsellers'
          ? bestSellers.length > 0
            ? bestSellers
            : activeProducts
          : dealProducts.length > 0
            ? dealProducts
            : activeProducts;

  const visibleProducts =
    activeTab === 'all' ? displayedProducts : displayedProducts.slice(0, 8);

  return (
    <main className="space-y-10 sm:space-y-16 overflow-x-hidden">
      {/* 1. Single Clean Hero Banner */}
      <section className="bg-[#F8FAFC] border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16">
          {!heroReady ? (
            <div
              className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-stretch animate-pulse"
              aria-busy="true"
              aria-label="Loading storefront banner"
              data-testid="hero-loading-skeleton"
            >
              <div className="lg:col-span-6 min-w-0 flex flex-col justify-center space-y-5">
                <div className="space-y-3">
                  <div className="h-9 sm:h-11 lg:h-12 bg-slate-200/80 rounded-lg w-11/12" />
                  <div className="h-9 sm:h-11 lg:h-12 bg-slate-200/80 rounded-lg w-3/4" />
                </div>
                <div className="space-y-2.5 max-w-xl">
                  <div className="h-4 sm:h-5 bg-slate-200/70 rounded w-full" />
                  <div className="h-4 sm:h-5 bg-slate-200/70 rounded w-5/6" />
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <div className="h-12 w-36 bg-slate-200/85 rounded-lg" />
                  <div className="h-12 w-40 bg-slate-200/60 rounded-lg" />
                </div>
              </div>

              <div className="lg:col-span-6 min-w-0">
                <div className="aspect-[16/10] lg:aspect-auto lg:h-full min-h-[210px] rounded-2xl border border-slate-200 bg-slate-200/70" />
              </div>
            </div>
          ) : (
            <div
              className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-stretch"
              data-testid="hero-banner-live"
            >
              <div className="lg:col-span-6 min-w-0 flex flex-col justify-center space-y-5">
                <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#0F172A] leading-[1.12] text-balance">
                  {settings.heroHeadline}
                </h1>
                <p className="text-sm sm:text-base text-[#64748B] leading-relaxed max-w-xl">
                  {settings.heroSubtitle}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onShopNow(settings.heroCtaCategory || 'all')}
                    className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#FF7A00] hover:bg-[#E06B00] text-white font-semibold text-sm sm:text-base rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{settings.heroCtaText || 'Shop Now'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onShopNow('all')}
                    className="inline-flex items-center gap-2 px-5 py-3.5 bg-white border border-slate-200 hover:border-[#00685B] text-[#0F172A] font-semibold text-sm sm:text-base rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Browse Catalog
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 min-w-0">
                <div className="aspect-[16/10] lg:aspect-auto lg:h-full min-h-[210px] rounded-2xl overflow-hidden border border-slate-200 bg-white">
                  <SafeImage
                    src={settings.heroImageUrl}
                    alt={settings.heroHeadline}
                    className="w-full h-full object-cover"
                    fallbackLabel="Dhaka Art Nook Studio"
                    priority
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 2. Shop by Craft Category (Compact responsive grid on mobile & desktop, zero horizontal clipping) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 overflow-x-hidden">
        <div className="flex items-end justify-between gap-4 mb-5 sm:mb-6">
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
              Shop by Craft Category
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1">
              Explore materials curated for resin artists, candle makers, and painters.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onShopNow('all')}
            className="text-sm font-semibold text-[#00685B] hover:text-[#FF7A00] transition-colors whitespace-nowrap shrink-0"
          >
            View All
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {categories
            .filter((c) => c.active)
            .map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onShopNow(cat.id)}
                className="group w-full min-w-0 bg-white border border-slate-200 rounded-xl overflow-hidden text-left hover:border-[#00685B] transition-all"
              >
                <div className="aspect-[16/10] sm:aspect-[4/3] bg-[#F8FAFC] overflow-hidden">
                  <SafeImage
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    fallbackLabel={cat.name}
                  />
                </div>
                <div className="p-2.5 sm:p-3">
                  <span className="font-display text-xs sm:text-sm font-semibold text-[#0F172A] group-hover:text-[#00685B] line-clamp-1 block">
                    {cat.name}
                  </span>
                </div>
              </button>
            ))}
        </div>
      </section>

      {/* 3. Studio Picks & Offers + All Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 overflow-x-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5 sm:mb-6">
          <div className="flex items-end justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
                Studio Picks &amp; Offers
              </h2>
              <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                Fresh stock ready for dispatch across Dhaka and Bangladesh.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onShopNow('all')}
              className="lg:hidden text-sm font-semibold text-[#00685B] hover:text-[#FF7A00] transition-colors whitespace-nowrap shrink-0"
            >
              All Products
            </button>
          </div>

          <div
            className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-[#F8FAFC] border border-slate-200 rounded-lg w-full sm:w-auto lg:self-auto"
            role="tablist"
            aria-label="Product collections"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'featured'}
              onClick={() => setActiveTab('featured')}
              className={`px-3 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap text-center ${
                activeTab === 'featured'
                  ? 'bg-[#00685B] text-white'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Featured Products
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'bestsellers'}
              onClick={() => setActiveTab('bestsellers')}
              className={`px-3 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap text-center ${
                activeTab === 'bestsellers'
                  ? 'bg-[#00685B] text-white'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Best Sellers
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'deals'}
              onClick={() => setActiveTab('deals')}
              className={`px-3 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap text-center ${
                activeTab === 'deals'
                  ? 'bg-[#FF7A00] text-white'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Special Deals
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'all'}
              onClick={() => setActiveTab('all')}
              className={`px-3 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap text-center ${
                activeTab === 'all'
                  ? 'bg-[#00685B] text-white'
                  : 'text-[#64748B] hover:text-[#0F172A]'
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
            onClick={() => onShopNow('all')}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#F8FAFC] border border-slate-200 hover:border-[#00685B] text-[#0F172A] font-semibold text-sm rounded-lg transition-colors"
          >
            <span>Browse All Products</span>
            <ArrowRight className="w-4 h-4 text-[#00685B]" />
          </button>
        </div>
      </section>
    </main>
  );
}
