import { useState } from 'react';
import { Edit3, Plus, Trash2, X } from 'lucide-react';
import type { Category, Product, ProductVariant } from '../../types';
import { formatBDT, getTotalProductStock, safeImageUrl, slugifyId } from '../../utils/commerce';
import {
  deleteProductAdmin,
  saveProductAdmin,
} from '../../services/storeService';
import { SafeImage } from '../SafeImage';

interface AdminProductsPanelProps {
  products: Product[];
  categories: Category[];
  onProductsChanged: (nextProducts: Product[]) => void;
}

export function AdminProductsPanel({
  products,
  categories,
  onProductsChanged,
}: AdminProductsPanelProps) {
  const [editing, setEditing] = useState<Product | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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
        ? editing.variants.reduce((sum, v) => sum + Math.max(0, Number(v.stock) || 0), 0)
        : Math.max(0, Number(editing.stock) || 0);

    const rawImages = editing.images.map((u) => u.trim()).filter(Boolean);
    const invalidImage = rawImages.find((u) => !safeImageUrl(u));
    if (invalidImage) {
      setStatusMsg('Image URLs must start with https://, http://, or /.');
      return;
    }

    const prepared: Product = {
      ...editing,
      id: isNew ? slugifyId(`${editing.title}-${Date.now().toString().slice(-4)}`) : editing.id,
      slug: slugifyId(editing.title),
      categoryName: cat?.name || editing.categoryName,
      images: rawImages.map((u) => safeImageUrl(u)).filter(Boolean),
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
      setStatusMsg(
        err instanceof Error ? err.message : 'Failed to save product.'
      );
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
      setStatusMsg(
        err instanceof Error ? err.message : 'Failed to delete product.'
      );
    }
  };

  const addVariantRow = () => {
    if (!editing) return;
    const nextVar: ProductVariant = {
      id: `var-${Date.now()}-${editing.variants.length + 1}`,
      label: '',
      regularPrice: editing.regularPrice || 0,
      offerPrice: editing.offerPrice ?? null,
      stock: 10,
    };
    setEditing({ ...editing, variants: [...editing.variants, nextVar] });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-[#0F172A]">
            Product Catalog ({products.length})
          </h2>
          <p className="text-xs text-[#64748B]">
            Add hosted image URLs (ImgBB, Cloudinary, Postimages) with instant live preview.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewProduct}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#00685B] hover:bg-[#005248] text-white text-sm font-semibold rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add New Product
        </button>
      </div>

      {statusMsg && !editing && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {statusMsg}
        </p>
      )}

      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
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
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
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
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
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
              className="w-full p-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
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
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm tabular-nums"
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
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm tabular-nums"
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
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm tabular-nums disabled:opacity-60"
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
                  className="accent-[#00685B] w-4 h-4"
                />
                {label}
              </label>
            ))}
          </div>

          {/* Multiple Hosted Image URLs with Instant Live Preview */}
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0F172A]">
                Hosted Product Image URLs (Instant Live Preview)
              </span>
              <button
                type="button"
                onClick={() =>
                  setEditing({ ...editing, images: [...editing.images, ''] })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#00685B] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Image URL
              </button>
            </div>

            <div className="space-y-2.5">
              {editing.images.map((url, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <div className="w-14 h-12 rounded-lg overflow-hidden border border-slate-200 bg-[#F8FAFC] shrink-0">
                    <SafeImage
                      src={url}
                      alt={`Preview ${idx + 1}`}
                      className="w-full h-full object-cover"
                      fallbackLabel="Preview"
                    />
                  </div>
                  <input
                    type="url"
                    value={url}
                    onChange={(e) => {
                      const next = [...editing.images];
                      next[idx] = e.target.value;
                      setEditing({ ...editing, images: next });
                    }}
                    placeholder="https://i.ibb.co/... or /src/assets/..."
                    className="flex-1 h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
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
              ))}
            </div>
          </div>

          {/* Product Variants */}
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0F172A]">
                Product Variants (Size / Weight / Color Shades)
              </span>
              <button
                type="button"
                onClick={addVariantRow}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#00685B] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Variant
              </button>
            </div>

            {editing.variants.map((variant, idx) => (
              <div
                key={variant.id}
                className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center bg-[#F8FAFC] p-2.5 rounded-lg border border-slate-200"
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
                  className="col-span-2 sm:col-span-4 h-9 px-2.5 bg-white border border-slate-200 rounded text-xs"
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
                  className="sm:col-span-3 h-9 px-2.5 bg-white border border-slate-200 rounded text-xs tabular-nums"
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
                  className="sm:col-span-2 h-9 px-2.5 bg-white border border-slate-200 rounded text-xs tabular-nums"
                />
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
                  className="sm:col-span-2 h-9 px-2.5 bg-white border border-slate-200 rounded text-xs tabular-nums"
                />
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      variants: editing.variants.filter((_, i) => i !== idx),
                    })
                  }
                  aria-label="Remove variant"
                  className="sm:col-span-1 p-1.5 text-red-600 hover:bg-red-50 rounded justify-self-end"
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
              className="px-4 py-2 border border-slate-200 rounded-lg text-sm font-semibold text-[#64748B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-[#00685B] hover:bg-[#005248] text-white rounded-lg text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Product'}
            </button>
          </div>
        </form>
      )}

      {/* Product List Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F8FAFC] border-b border-slate-200 text-xs text-[#64748B]">
              <tr>
                <th className="py-3 px-4 font-semibold">Product</th>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold text-right">Price</th>
                <th className="py-3 px-4 font-semibold text-right">Stock</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((prod) => {
                const totalStock = getTotalProductStock(prod);
                return (
                  <tr key={prod.id} className="hover:bg-[#F8FAFC]/60">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#F8FAFC] border border-slate-200 shrink-0">
                          <SafeImage
                            src={prod.images[0]}
                            alt={prod.title}
                            className="w-full h-full object-cover"
                            fallbackLabel={prod.title}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0F172A] truncate max-w-[220px]">
                            {prod.title}
                          </p>
                          <p className="text-xs text-[#64748B]">
                            {prod.variants.length > 0
                              ? `${prod.variants.length} variants`
                              : 'Single SKU'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#64748B]">
                      {prod.categoryName}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      <span className="font-semibold text-[#00685B]">
                        {formatBDT(prod.offerPrice ?? prod.regularPrice)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      <span
                        className={`text-xs font-semibold ${
                          totalStock === 0 ? 'text-red-600' : 'text-[#0F172A]'
                        }`}
                      >
                        {totalStock}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditProduct(prod)}
                          aria-label={`Edit ${prod.title}`}
                          className="p-2 text-[#00685B] hover:bg-[#00685B]/10 rounded-lg"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {confirmDeleteId === prod.id ? (
                          <div className="inline-flex items-center gap-1 ml-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(prod.id)}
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
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
