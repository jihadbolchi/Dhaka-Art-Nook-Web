import { ShoppingBag } from 'lucide-react';
import type { Product } from '../types';
import {
  formatBDT,
  getDiscountPercent,
  getProductPricing,
  getTotalProductStock,
} from '../utils/commerce';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCard({
  product,
  onSelect,
  onQuickAdd,
}: ProductCardProps) {
  const defaultVariant =
    product.variants.find((v) => v.stock > 0) ?? product.variants[0];
  const pricing = getProductPricing(product, defaultVariant?.id);
  const totalStock = getTotalProductStock(product);
  const isOutOfStock = totalStock <= 0;
  const discountPct = getDiscountPercent(
    pricing.regularPrice,
    pricing.offerPrice
  );

  return (
    <article className="group bg-white/60 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/75 hover:shadow-[0_14px_36px_rgb(0,0,0,0.07)]">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative aspect-[4/3] w-full bg-[#F5EFE6]/70 overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E68]"
        aria-label={`View details for ${product.title}`}
      >
        <SafeImage
          src={product.images[0]}
          alt={product.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          fallbackLabel={product.title}
        />
        {isOutOfStock && (
          <div className="absolute inset-0 bg-slate-900/55 flex items-center justify-center">
            <span className="px-3 py-1 bg-white text-[#0F172A] text-xs font-semibold rounded-md">
              Out of Stock
            </span>
          </div>
        )}
      </button>

      <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2.5 sm:gap-3">
        <div className="space-y-1 sm:space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-[#64748B]">
            <span className="truncate">{product.categoryName}</span>
            {discountPct > 0 && !isOutOfStock && (
              <span className="font-semibold text-[#E06D2B] shrink-0 tabular-nums">
                -{discountPct}%
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="text-left block w-full focus-visible:outline-none"
          >
            <h3 className="font-display font-semibold text-sm sm:text-base text-[#0F172A] leading-snug line-clamp-2 group-hover:text-[#0B6E68] transition-colors">
              {product.title}
            </h3>
          </button>

          {pricing.variantLabel && (
            <p className="text-[11px] sm:text-xs text-[#64748B] truncate">
              {pricing.variantLabel}
              {product.variants.length > 1
                ? ` · ${product.variants.length} options`
                : ''}
            </p>
          )}
        </div>

        <div className="pt-2 border-t border-slate-200/60 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="font-display font-bold text-sm sm:text-base text-[#0B6E68] tabular-nums whitespace-nowrap">
              {formatBDT(pricing.effectivePrice)}
            </span>
            {pricing.effectivePrice < pricing.regularPrice && (
              <span className="text-[11px] sm:text-xs text-[#64748B] line-through tabular-nums whitespace-nowrap">
                {formatBDT(pricing.regularPrice)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => onQuickAdd(product)}
            aria-label={
              isOutOfStock
                ? `${product.title} is out of stock`
                : `Add ${product.title} to cart`
            }
            className={`inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isOutOfStock
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'bg-[#0B6E68] text-white hover:bg-[#085550]'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{isOutOfStock ? 'Sold Out' : 'Add'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
