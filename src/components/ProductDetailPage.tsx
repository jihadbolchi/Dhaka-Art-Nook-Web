import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Truck,
} from 'lucide-react';
import type { Product, Review, StorefrontSettings } from '../types';
import {
  formatBDT,
  getDiscountPercent,
  getProductPricing,
} from '../utils/commerce';
import {
  fetchProductReviews,
  submitProductReview,
} from '../services/dbService';
import { INITIAL_REVIEWS } from '../seedData';
import { SafeImage } from './SafeImage';

interface ProductDetailPageProps {
  product: Product;
  settings: StorefrontSettings;
  onBack: () => void;
  onAddToCart: (product: Product, variantId: string | undefined, qty: number) => void;
  onBuyNow: (product: Product, variantId: string | undefined, qty: number) => void;
}

export function ProductDetailPage({
  product,
  settings,
  onBack,
  onAddToCart,
  onBuyNow,
}: ProductDetailPageProps) {
  const getDefaultVariantId = (prod: Product) =>
    (prod.variants.find((v) => v.stock > 0) ?? prod.variants[0])?.id;

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(
    () => getDefaultVariantId(product)
  );
  const [quantity, setQuantity] = useState(1);

  const [reviews, setReviews] = useState<Review[]>(() =>
    INITIAL_REVIEWS.filter((r) => r.productId === product.id)
  );
  const [authorNameInput, setAuthorNameInput] = useState('');
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  useEffect(() => {
    setSelectedImageIdx(0);
    setSelectedVariantId(getDefaultVariantId(product));
    setQuantity(1);

    let active = true;
    fetchProductReviews(product.id).then((liveReviews) => {
      if (!active) return;
      const seeded = INITIAL_REVIEWS.filter((r) => r.productId === product.id);
      const merged = [...liveReviews];
      seeded.forEach((s) => {
        if (!merged.some((m) => m.id === s.id)) {
          merged.push(s);
        }
      });
      setReviews(merged);
    });
    return () => {
      active = false;
    };
  }, [product]);

  const pricing = getProductPricing(product, selectedVariantId);
  const isOutOfStock = pricing.stock <= 0;
  const discountPct = getDiscountPercent(
    pricing.regularPrice,
    pricing.offerPrice
  );

  const avgRating =
    reviews.length > 0
      ? (
          reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        ).toFixed(1)
      : '5.0';

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (commentInput.trim().length < 2) {
      setReviewNotice('Please write a short review before submitting.');
      return;
    }
    setSubmittingReview(true);
    setReviewNotice(null);
    const cleanName = authorNameInput.trim() || 'Craft Lover';
    try {
      const created = await submitProductReview({
        productId: product.id,
        authorName: cleanName,
        rating: ratingInput,
        comment: commentInput,
      });
      setReviews((prev) => [created, ...prev]);
      setAuthorNameInput('');
      setCommentInput('');
      setRatingInput(5);
      setReviewNotice('Thank you! Your review has been published.');
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      setReviewNotice(
        raw.toLowerCase().includes('permission') || raw.toLowerCase().includes('missing')
          ? 'Reviews can be submitted once the store catalog is connected.'
          : raw || 'Unable to submit review right now.'
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#475569] hover:text-[#0B6E68] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Shop
      </button>

      {/* Main Split: Gallery Left + Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Image Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden bg-white/60 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-2">
            <div className="w-full h-full rounded-xl overflow-hidden bg-white/75">
              <SafeImage
                src={product.images[selectedImageIdx] || product.images[0]}
                alt={product.title}
                className="w-full h-full object-cover"
                fallbackLabel={product.title}
                priority
              />
            </div>
          </div>
          {product.images.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {product.images.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`w-20 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                    selectedImageIdx === idx
                      ? 'border-[#0B6E68]'
                      : 'border-white/80 opacity-75 hover:opacity-100'
                  }`}
                  aria-label={`View image ${idx + 1} of ${product.title}`}
                >
                  <SafeImage
                    src={imgUrl}
                    alt={`${product.title} view ${idx + 1}`}
                    className="w-full h-full object-cover"
                    fallbackLabel={`View ${idx + 1}`}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Module */}
        <div className="lg:col-span-6 space-y-6 bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 sm:p-7">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium text-[#64748B]">
              <span>{product.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#0F172A]">
                <Star className="w-3.5 h-3.5 fill-[#E06D2B] text-[#E06D2B]" />
                <span className="tabular-nums">{avgRating}</span>
                <span className="text-[#64748B] tabular-nums">
                  ({reviews.length} reviews)
                </span>
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] leading-tight">
              {product.title}
            </h1>

            <div className="flex items-baseline gap-3 pt-1">
              <span className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B6E68] tabular-nums">
                {formatBDT(pricing.effectivePrice)}
              </span>
              {pricing.effectivePrice < pricing.regularPrice && (
                <>
                  <span className="text-base text-[#64748B] line-through tabular-nums">
                    {formatBDT(pricing.regularPrice)}
                  </span>
                  <span className="text-xs font-bold text-[#E06D2B] tabular-nums">
                    Save {discountPct}%
                  </span>
                </>
              )}
            </div>

            <p
              className={`text-sm font-semibold ${
                isOutOfStock ? 'text-red-600' : 'text-[#0B6E68]'
              }`}
            >
              {isOutOfStock
                ? 'Out of Stock'
                : `In Stock (${pricing.stock} available)`}
            </p>
          </div>

          {/* Variants */}
          {product.variants.length > 0 && (
            <div className="space-y-2.5">
              <span className="block text-sm font-semibold text-[#0F172A]">
                Select Variant / Pack Size
              </span>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => {
                  const selected = variant.id === selectedVariantId;
                  const vOut = variant.stock <= 0;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                      }}
                      className={`px-3.5 py-2 rounded-xl text-sm font-medium border transition-colors ${
                        selected
                          ? 'bg-[#0B6E68] text-white border-[#0B6E68]'
                          : vOut
                            ? 'bg-slate-50/70 text-slate-400 border-slate-200'
                            : 'bg-white/80 text-[#0F172A] border-white/90 hover:border-[#0B6E68]'
                      }`}
                    >
                      {variant.label}
                      {vOut ? ' (Out)' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity & Actions */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-4">
              <span className="text-sm font-semibold text-[#0F172A]">Quantity</span>
              <div className="inline-flex items-center border border-slate-200 rounded-lg bg-[#F8FAFC]">
                <button
                  type="button"
                  disabled={isOutOfStock || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-10 flex items-center justify-center text-[#0F172A] disabled:opacity-40"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center font-semibold text-sm tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  disabled={isOutOfStock || quantity >= pricing.stock}
                  onClick={() =>
                    setQuantity((q) => Math.min(pricing.stock, q + 1))
                  }
                  aria-label="Increase quantity"
                  className="w-10 h-10 flex items-center justify-center text-[#0F172A] disabled:opacity-40"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() =>
                  onAddToCart(product, selectedVariantId, quantity)
                }
                className="h-12 px-5 rounded-xl bg-[#0B6E68] hover:bg-[#085550] disabled:bg-slate-200 disabled:text-slate-500 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{isOutOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
              </button>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => onBuyNow(product, selectedVariantId, quantity)}
                className="h-12 px-5 rounded-xl bg-[#E06D2B] hover:bg-[#C85B1E] disabled:bg-slate-200 disabled:text-slate-500 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>Order Now</span>
              </button>
            </div>
          </div>

          {/* Description & Delivery Info */}
          <div className="pt-4 border-t border-slate-200/70 space-y-3">
            <h2 className="font-display font-semibold text-base text-[#0F172A]">
              Product Details
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              {product.description}
            </p>
            <div className="flex items-start gap-2.5 pt-2 text-xs text-[#64748B]">
              <Truck className="w-4 h-4 text-[#0B6E68] shrink-0 mt-0.5" />
              <span>
                Delivery: Inside Dhaka ৳ {settings.deliveryChargeInsideDhaka} ·
                Outside Dhaka ৳ {settings.deliveryChargeOutsideDhaka}. Pay via Cash
                on Delivery or bKash.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Ratings & Reviews */}
      <section className="border-t border-slate-200/70 pt-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#0F172A]">
            Customer Reviews
          </h2>
          <p className="text-sm text-[#475569]">
            Rated <span className="font-semibold text-[#0F172A] tabular-nums">{avgRating} / 5</span>{' '}
            based on <span className="tabular-nums">{reviews.length}</span> customer
            reviews.
          </p>

          <form
            onSubmit={handleReviewSubmit}
            className="bg-white/60 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 space-y-4"
          >
            <h3 className="font-display font-semibold text-sm text-[#0F172A]">
              Write a Review
            </h3>

            <div>
              <span className="block text-xs font-medium text-[#64748B] mb-1.5">
                Rating
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRatingInput(star)}
                    aria-label={`Rate ${star} stars`}
                    className="p-1"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= ratingInput
                          ? 'fill-[#E06D2B] text-[#E06D2B]'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="review-author"
                className="block text-xs font-medium text-[#64748B] mb-1.5"
              >
                Your Name (Optional)
              </label>
              <input
                id="review-author"
                type="text"
                value={authorNameInput}
                onChange={(e) => setAuthorNameInput(e.target.value)}
                placeholder="e.g. Nusrat Jahan"
                className="w-full h-10 px-3 bg-white/85 border border-white/90 rounded-xl text-sm text-[#0F172A] focus:outline-none focus:border-[#0B6E68]"
              />
            </div>

            <div>
              <label
                htmlFor="review-comment"
                className="block text-xs font-medium text-[#64748B] mb-1.5"
              >
                Your Experience
              </label>
              <textarea
                id="review-comment"
                rows={3}
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Share how this supply worked in your craft project..."
                className="w-full p-3 bg-white/85 border border-white/90 rounded-xl text-sm text-[#0F172A] focus:outline-none focus:border-[#0B6E68]"
              />
            </div>

            {reviewNotice && (
              <p className="text-xs font-medium text-[#0B6E68]">{reviewNotice}</p>
            )}

            <button
              type="submit"
              disabled={submittingReview}
              className="px-4 py-2.5 bg-[#0B6E68] hover:bg-[#085550] text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-60"
            >
              {submittingReview ? 'Posting...' : 'Submit Review'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {reviews.length === 0 ? (
            <div className="bg-white/60 backdrop-blur-md border border-white/80 rounded-2xl p-6 text-sm text-[#64748B]">
              No reviews yet. Be the first maker to share feedback on this supply!
            </div>
          ) : (
            reviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-white/60 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 space-y-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-sm text-[#0F172A]">
                    {rev.authorName}
                  </span>
                  <div className="flex items-center gap-0.5" aria-label={`${rev.rating} out of 5 stars`}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${
                          s <= rev.rating
                            ? 'fill-[#E06D2B] text-[#E06D2B]'
                            : 'text-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-sm text-[#475569] leading-relaxed">
                  {rev.comment}
                </p>
              </div>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
