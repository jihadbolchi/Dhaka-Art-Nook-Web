import { Fragment, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Edit3,
  Layers,
  Minus,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Category, Product, ProductVariant } from '../../types';
import {
  cleanProductImageUrlInput,
  formatBDT,
  formatFirestoreUiError,
  getImageHostViewerWarning,
  getTotalProductStock,
  resolvePreviewImageUrl,
  safeImageUrl,
  slugifyId,
} from '../../utils/commerce';
import {
  deleteProductAdmin,
  saveProductAdmin,
} from '../../services/dbService';
import { SafeImage } from '../SafeImage';

interface AdminProductsPanelProps {
  products: Product[];
  categories: Category[];
  globalSearch?: string;
  onProductsChanged: (nextProducts: Product[]) => void;
}

const WEIGHT_PRESETS = ['100g', '250g', '500g', '1kg'];

export function AdminProductsPanel({
  products,
  categories,
  globalSearch = '',
  onProductsChanged,
}: AdminProductsPanelProps) {
  const [editing, setEditing] = useState<Product | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [localSearch, setLocalSearch] = useState('');
  const [expandedMatrixId, setExpandedMatrixId] = useState<string | null>(null);
  const [matrixBusyKey, setMatrixBusyKey] = useState<string | null>(null);

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    if (!effectiveSearch) return products;
    return products.filter(
      (p) =>
        p.title.toLowerCase().includes(effectiveSearch) ||
        p.categoryName.toLowerCase().includes(effectiveSearch)
    );
  }, [products, effectiveSearch]);

  const openNewProduct = () => {
    const firstCat = categories[0];
    setIsNew(true);
    setEditing({
      id: `prod-${Date.now()}`,
      title: '',
      slug: '',
      categoryId: firstCat?.id || 'cat-resin',
      categoryName: firstCat?.name || 'Resin & Molds',
      description: '',
      images: [''],
      regularPrice: 0,
      offerPrice: null,
      stock: 0,
      featured: false,
      bestSeller: false,
      isDeal: false,
      active: true,
      variants: [],
    });
    setStatusMsg(null);
  };

  const openEditProduct = (prod: Product) => {
    setIsNew(false);
    setEditing({
      ...prod,
      images: prod.images.length > 0 ? [...prod.images] : [''],
      variants: prod.variants.map((v) => ({ ...v })),
    });
    setStatusMsg(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (editing.title.trim().length < 2) {
      setStatusMsg('Product title must be at least 2 characters.');
      return;
    }

    const cat = categories.find((c) => c.id === editing.categoryId);
    const computedStock =
      editing.variants.length > 0
        ? editing.variants.reduce(
            (sum, v) => sum + Math.max(0, Number(v.stock) || 0),
            0
          )
        : Math.max(0, Number(editing.stock) || 0);

    const cleanedImages = editing.images
      .map((u) => cleanProductImageUrlInput(u, { ensureHttps: true }))
      .filter(Boolean);
    const invalidImage = cleanedImages.find((u) => !safeImageUrl(u));
    if (invalidImage) {
      setStatusMsg('Image URLs must be valid https://, http://, or / paths.');
      return;
    }
    const sanitizedImages = cleanedImages
      .map((u) => safeImageUrl(u).slice(0, 1000))
      .filter(Boolean)
      .slice(0, 10);

    const prepared: Product = {
      ...editing,
      id: isNew
        ? slugifyId(`${editing.title}-${Date.now().toString().slice(-4)}`)
        : editing.id,
      slug: slugifyId(editing.title),
      categoryName: cat?.name || editing.categoryName,
      images: sanitizedImages,
      stock: computedStock,
      offerPrice:
        editing.offerPrice && Number(editing.offerPrice) > 0
          ? Number(editing.offerPrice)
          : null,
    };

    setSaving(true);
    setStatusMsg(null);
    try {
      await saveProductAdmin(prepared, isNew);
      if (isNew) {
        onProductsChanged([prepared, ...products]);
      } else {
        onProductsChanged(
          products.map((p) => (p.id === prepared.id ? prepared : p))
        );
      }
      setEditing(null);
    } catch (err) {
      setStatusMsg(formatFirestoreUiError(err, 'Failed to save product.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (productId: string) => {
    try {
      await deleteProductAdmin(productId);
      onProductsChanged(products.filter((p) => p.id !== productId));
      setConfirmDeleteId(null);
    } catch (err) {
      setStatusMsg(formatFirestoreUiError(err, 'Failed to delete product.'));
    }
  };

  const addVariantRow = (presetLabel = '') => {
    if (!editing) return;
    const nextVar: ProductVariant = {
      id: `var-${Date.now()}-${editing.variants.length + 1}`,
      label: presetLabel,
      regularPrice: editing.regularPrice || 0,
      offerPrice: editing.offerPrice ?? null,
      stock: 10,
    };
    setEditing({ ...editing, variants: [...editing.variants, nextVar] });
  };

  const handleMatrixStockChange = async (
    prod: Product,
    variantId: string | undefined,
    delta: number
  ) => {
    const busyKey = `${prod.id}::${variantId || 'base'}`;
    setMatrixBusyKey(busyKey);
    setStatusMsg(null);

    let updatedProduct: Product;
    if (variantId && prod.variants.length > 0) {
      const nextVariants = prod.variants.map((v) =>
        v.id === variantId
          ? { ...v, stock: Math.max(0, (Number(v.stock) || 0) + delta) }
          : v
      );
      const nextTotal = nextVariants.reduce((s, v) => s + v.stock, 0);
      updatedProduct = {
        ...prod,
        variants: nextVariants,
        stock: nextTotal,
      };
    } else {
      updatedProduct = {
        ...prod,
        stock: Math.max(0, (Number(prod.stock) || 0) + delta),
      };
    }

    try {
      await saveProductAdmin(updatedProduct, false);
      onProductsChanged(
        products.map((p) => (p.id === prod.id ? updatedProduct : p))
      );
    } catch (err) {
      setStatusMsg(formatFirestoreUiError(err, 'Failed to update stock.'));
    } finally {
      setMatrixBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-[#0F172A]">
            Products &amp; Variant Matrix ({products.length})
          </h2>
          <p className="text-xs text-[#64748B]">
            Add hosted image URLs with instant live preview and multi-weight variant pricing &amp; stock controls.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-60">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search products..."
              aria-label="Search products"
              className="w-full h-10 pl-9 pr-3 bg-white/75 backdrop-blur-md border border-white/90 rounded-xl text-xs sm:text-sm focus:bg-white focus:outline-none focus:border-[#0B6E68]"
            />
          </div>

          <button
            type="button"
            onClick={openNewProduct}
            className="inline-flex items-center gap-2 px-4 h-10 bg-[#0B6E68] hover:bg-[#085550] text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add New Product
          </button>
        </div>
      </div>

      {statusMsg && !editing && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {statusMsg}
        </p>
      )}

      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-white/75 backdrop-blur-md border border-white/90 rounded-2xl p-5 sm:p-6 space-y-5 shadow-[0_8px_30px_rgb(0,0,0,0.05)]"
        >
          <div className="flex items-center justify-between border-b border-slate-200/70 pb-3">
            <h3 className="font-display font-bold text-lg text-[#0F172A]">
              {isNew ? 'Add New Product' : `Edit: ${editing.title}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              aria-label="Cancel product editor"
              className="p-1.5 text-[#64748B] hover:text-[#0F172A]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Product Title *
              </label>
              <input
                type="text"
                required
                value={editing.title}
                onChange={(e) =>
                  setEditing({ ...editing, title: e.target.value })
                }
                placeholder="e.g. Crystal Clear 2:1 Epoxy Resin"
                className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Category *
              </label>
              <select
                value={editing.categoryId}
                onChange={(e) => {
                  const c = categories.find((cat) => cat.id === e.target.value);
                  setEditing({
                    ...editing,
                    categoryId: e.target.value,
                    categoryName: c?.name || editing.categoryName,
                  });
                }}
                className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={editing.description}
              onChange={(e) =>
                setEditing({ ...editing, description: e.target.value })
              }
              className="w-full p-3 bg-white border border-slate-200 rounded-xl text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Regular Price (৳) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={editing.regularPrice}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    regularPrice: Number(e.target.value),
                  })
                }
                className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Discount / Offer Price (৳)
              </label>
              <input
                type="number"
                min={0}
                value={editing.offerPrice ?? ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    offerPrice: e.target.value ? Number(e.target.value) : null,
                  })
                }
                placeholder="Optional"
                className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Base Stock (if no variants)
              </label>
              <input
                type="number"
                min={0}
                disabled={editing.variants.length > 0}
                value={
                  editing.variants.length > 0
                    ? editing.variants.reduce((s, v) => s + (v.stock || 0), 0)
                    : editing.stock
                }
                onChange={(e) =>
                  setEditing({ ...editing, stock: Number(e.target.value) })
                }
                className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-sm tabular-nums disabled:opacity-60"
              />
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap gap-4 pt-1">
            {(
              [
                ['featured', 'Featured Product'],
                ['bestSeller', 'Best Seller'],
                ['isDeal', 'Special Deal'],
                ['active', 'Visible in Storefront'],
              ] as const
            ).map(([field, label]) => (
              <label
                key={field}
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(editing[field])}
                  onChange={(e) =>
                    setEditing({ ...editing, [field]: e.target.checked })
                  }
                  className="accent-[#0B6E68] w-4 h-4"
                />
                {label}
              </label>
            ))}
          </div>

          {/* Multiple Hosted Image URLs with Instant Live Preview */}
          <div className="space-y-3 border-t border-slate-200/70 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0F172A]">
                Hosted Product Image URLs (Instant Live Preview)
              </span>
              <button
                type="button"
                onClick={() =>
                  setEditing({ ...editing, images: [...editing.images, ''] })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B6E68] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Image URL
              </button>
            </div>

            <div className="space-y-2.5">
              {editing.images.map((url, idx) => {
                const previewSrc = resolvePreviewImageUrl(url);
                const viewerWarning = getImageHostViewerWarning(url);
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center gap-2 sm:gap-3">
                      <div className="w-14 h-12 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0">
                        <SafeImage
                          src={previewSrc}
                          alt={`Preview ${idx + 1}`}
                          className="w-full h-full object-cover"
                          fallbackLabel="Preview"
                        />
                      </div>
                      <input
                        type="text"
                        inputMode="url"
                        value={url}
                        onChange={(e) => {
                          const cleaned = cleanProductImageUrlInput(e.target.value);
                          const next = [...editing.images];
                          next[idx] = cleaned;
                          setEditing({ ...editing, images: next });
                        }}
                        onBlur={(e) => {
                          const normalized = cleanProductImageUrlInput(
                            e.target.value,
                            { ensureHttps: true }
                          );
                          if (normalized !== url) {
                            const next = [...editing.images];
                            next[idx] = normalized;
                            setEditing({ ...editing, images: next });
                          }
                        }}
                        placeholder="https://i.ibb.co/... or paste <img> embed code"
                        aria-label={`Hosted product image URL ${idx + 1}`}
                        className={`flex-1 h-10 px-3 bg-white border rounded-xl text-xs focus:outline-none ${
                          viewerWarning
                            ? 'border-amber-400 focus:border-amber-500'
                            : 'border-slate-200 focus:border-[#0B6E68]'
                        }`}
                      />
                      {editing.images.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({
                              ...editing,
                              images: editing.images.filter((_, i) => i !== idx),
                            })
                          }
                          aria-label="Remove image URL"
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {viewerWarning && (
                      <p
                        role="alert"
                        className="ml-16 flex items-start gap-1.5 text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-1.5"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                        <span>{viewerWarning}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Product Variant Matrix Editor */}
          <div className="space-y-3 border-t border-slate-200/70 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-[#0F172A]">
                  Weight / Size Variant Matrix
                </span>
                <p className="text-[11px] text-[#64748B]">
                  Quick-add common weights or add custom rows with separate Regular/Offer prices &amp; stock.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {WEIGHT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => addVariantRow(preset)}
                    className="px-2.5 py-1 rounded-lg bg-[#FDFBF7] border border-slate-200 hover:border-[#0B6E68] text-[11px] font-semibold text-[#0B6E68]"
                  >
                    + {preset}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => addVariantRow('')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B6E68]/10 text-[#0B6E68] text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Custom Variant
                </button>
              </div>
            </div>

            {editing.variants.map((variant, idx) => (
              <div
                key={variant.id}
                className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center bg-[#FDFBF7]/90 p-2.5 rounded-xl border border-slate-200/80"
              >
                <input
                  type="text"
                  value={variant.label}
                  onChange={(e) => {
                    const next = [...editing.variants];
                    next[idx] = { ...variant, label: e.target.value };
                    setEditing({ ...editing, variants: next });
                  }}
                  placeholder="Label (e.g. 500g)"
                  className="col-span-2 sm:col-span-3 h-9 px-2.5 bg-white border border-slate-200 rounded-lg text-xs"
                />
                <input
                  type="number"
                  min={0}
                  value={variant.regularPrice}
                  onChange={(e) => {
                    const next = [...editing.variants];
                    next[idx] = {
                      ...variant,
                      regularPrice: Number(e.target.value),
                    };
                    setEditing({ ...editing, variants: next });
                  }}
                  placeholder="Reg ৳"
                  className="sm:col-span-2 h-9 px-2.5 bg-white border border-slate-200 rounded-lg text-xs tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  value={variant.offerPrice ?? ''}
                  onChange={(e) => {
                    const next = [...editing.variants];
                    next[idx] = {
                      ...variant,
                      offerPrice: e.target.value
                        ? Number(e.target.value)
                        : null,
                    };
                    setEditing({ ...editing, variants: next });
                  }}
                  placeholder="Offer ৳"
                  className="sm:col-span-2 h-9 px-2.5 bg-white border border-slate-200 rounded-lg text-xs tabular-nums"
                />
                <div className="col-span-1 sm:col-span-4 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...editing.variants];
                      next[idx] = {
                        ...variant,
                        stock: Math.max(0, (Number(variant.stock) || 0) - 1),
                      };
                      setEditing({ ...editing, variants: next });
                    }}
                    aria-label="Decrease variant stock"
                    className="w-8 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[#0F172A] shrink-0"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    value={variant.stock}
                    onChange={(e) => {
                      const next = [...editing.variants];
                      next[idx] = { ...variant, stock: Number(e.target.value) };
                      setEditing({ ...editing, variants: next });
                    }}
                    placeholder="Stock"
                    className="w-full h-9 px-2 bg-white border border-slate-200 rounded-lg text-xs text-center tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...editing.variants];
                      next[idx] = {
                        ...variant,
                        stock: Math.max(0, (Number(variant.stock) || 0) + 1),
                      };
                      setEditing({ ...editing, variants: next });
                    }}
                    aria-label="Increase variant stock"
                    className="w-8 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[#0F172A] shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      variants: editing.variants.filter((_, i) => i !== idx),
                    })
                  }
                  aria-label="Remove variant"
                  className="sm:col-span-1 p-1.5 text-red-600 hover:bg-red-50 rounded-lg justify-self-end"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {statusMsg && (
            <p className="text-xs font-medium text-red-600">{statusMsg}</p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 border border-slate-200 rounded-xl text-sm font-semibold text-[#64748B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-[#0B6E68] hover:bg-[#085550] text-white rounded-xl text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Product'}
            </button>
          </div>
        </form>
      )}

      {/* Product List & Expandable Variant Matrix Table */}
      <div className="bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-white/70 border-b border-slate-200/80 text-xs text-[#64748B]">
              <tr>
                <th className="py-3.5 px-4 font-semibold">Product</th>
                <th className="py-3.5 px-4 font-semibold">Category</th>
                <th className="py-3.5 px-4 font-semibold text-right">Price</th>
                <th className="py-3.5 px-4 font-semibold text-right">Total Stock</th>
                <th className="py-3.5 px-4 font-semibold text-right">Matrix &amp; Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60">
              {filteredProducts.map((prod) => {
                const totalStock = getTotalProductStock(prod);
                const matrixExpanded = expandedMatrixId === prod.id;
                return (
                  <Fragment key={prod.id}>
                    <tr className="hover:bg-white/60">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-xl overflow-hidden bg-white border border-slate-200 shrink-0">
                            <SafeImage
                              src={prod.images[0]}
                              alt={prod.title}
                              className="w-full h-full object-cover"
                              fallbackLabel={prod.title}
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0F172A] truncate max-w-[240px]">
                              {prod.title}
                            </p>
                            <p className="text-xs text-[#64748B]">
                              {prod.variants.length > 0
                                ? `${prod.variants.length} variants`
                                : 'Single SKU'}{' '}
                              · {prod.active ? 'Live' : 'Hidden'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#64748B]">
                        {prod.categoryName}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        <span className="font-semibold text-[#0B6E68]">
                          {formatBDT(prod.offerPrice ?? prod.regularPrice)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${
                            totalStock === 0
                              ? 'bg-red-100 text-red-700'
                              : totalStock <= 5
                                ? 'bg-[#E06D2B]/15 text-[#E06D2B]'
                                : 'bg-[#0B6E68]/10 text-[#0B6E68]'
                          }`}
                        >
                          {totalStock}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedMatrixId(
                                matrixExpanded ? null : prod.id
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#0B6E68] text-xs font-semibold text-[#0F172A] whitespace-nowrap"
                          >
                            <Layers className="w-3.5 h-3.5 text-[#0B6E68]" />
                            <span>Stock Matrix</span>
                            {matrixExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditProduct(prod)}
                            aria-label={`Edit ${prod.title}`}
                            className="p-2 text-[#0B6E68] hover:bg-[#0B6E68]/10 rounded-lg"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          {confirmDeleteId === prod.id ? (
                            <div className="inline-flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                onClick={() => void handleDelete(prod.id)}
                                className="px-2 py-1 text-[11px] font-semibold bg-red-600 text-white rounded"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-[11px] font-semibold bg-slate-100 text-[#64748B] rounded"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(prod.id)}
                              aria-label={`Delete ${prod.title}`}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>

                    {matrixExpanded && (
                      <tr className="bg-[#FDFBF7]/90">
                        <td colSpan={5} className="px-4 py-3.5">
                          <div className="space-y-2">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                              Quick Stock &amp; Price Matrix — {prod.title}
                            </p>
                            {prod.variants.length > 0 ? (
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                {prod.variants.map((v) => {
                                  const busy =
                                    matrixBusyKey === `${prod.id}::${v.id}`;
                                  return (
                                    <div
                                      key={v.id}
                                      className="flex items-center justify-between gap-2 bg-white/90 border border-slate-200/80 rounded-xl px-3 py-2 text-xs"
                                    >
                                      <div className="min-w-0">
                                        <p className="font-semibold text-[#0F172A] truncate">
                                          {v.label || 'Variant'}
                                        </p>
                                        <p className="text-[11px] text-[#64748B] tabular-nums">
                                          {formatBDT(
                                            v.offerPrice ?? v.regularPrice
                                          )}
                                          {v.offerPrice &&
                                          v.offerPrice < v.regularPrice ? (
                                            <span className="line-through ml-1 opacity-70">
                                              {formatBDT(v.regularPrice)}
                                            </span>
                                          ) : null}
                                        </p>
                                      </div>
                                      <div className="inline-flex items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          disabled={busy || v.stock <= 0}
                                          onClick={() =>
                                            void handleMatrixStockChange(
                                              prod,
                                              v.id,
                                              -1
                                            )
                                          }
                                          aria-label={`Decrease stock for ${v.label}`}
                                          className="w-7 h-7 rounded-lg bg-[#FDFBF7] border border-slate-200 flex items-center justify-center disabled:opacity-40"
                                        >
                                          <Minus className="w-3 h-3" />
                                        </button>
                                        <span className="w-8 text-center font-bold tabular-nums text-[#0F172A]">
                                          {v.stock}
                                        </span>
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() =>
                                            void handleMatrixStockChange(
                                              prod,
                                              v.id,
                                              1
                                            )
                                          }
                                          aria-label={`Increase stock for ${v.label}`}
                                          className="w-7 h-7 rounded-lg bg-[#0B6E68]/10 text-[#0B6E68] border border-[#0B6E68]/20 flex items-center justify-center disabled:opacity-40"
                                        >
                                          <Plus className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="flex items-center justify-between max-w-sm bg-white/90 border border-slate-200/80 rounded-xl px-3.5 py-2.5 text-xs">
                                <div>
                                  <p className="font-semibold text-[#0F172A]">
                                    Base Inventory
                                  </p>
                                  <p className="text-[11px] text-[#64748B] tabular-nums">
                                    {formatBDT(
                                      prod.offerPrice ?? prod.regularPrice
                                    )}
                                  </p>
                                </div>
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={
                                      matrixBusyKey === `${prod.id}::base` ||
                                      prod.stock <= 0
                                    }
                                    onClick={() =>
                                      void handleMatrixStockChange(
                                        prod,
                                        undefined,
                                        -1
                                      )
                                    }
                                    aria-label="Decrease base stock"
                                    className="w-7 h-7 rounded-lg bg-[#FDFBF7] border border-slate-200 flex items-center justify-center disabled:opacity-40"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="w-8 text-center font-bold tabular-nums text-[#0F172A]">
                                    {prod.stock}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={
                                      matrixBusyKey === `${prod.id}::base`
                                    }
                                    onClick={() =>
                                      void handleMatrixStockChange(
                                        prod,
                                        undefined,
                                        1
                                      )
                                    }
                                    aria-label="Increase base stock"
                                    className="w-7 h-7 rounded-lg bg-[#0B6E68]/10 text-[#0B6E68] border border-[#0B6E68]/20 flex items-center justify-center disabled:opacity-40"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
