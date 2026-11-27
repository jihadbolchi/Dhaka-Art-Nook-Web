import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  AdminUser,
  Category,
  Coupon,
  PaymentMethod,
  StorefrontSettings,
} from '../../types';
import { formatBDT, isMasterAdminEmail, safeImageUrl, slugifyId } from '../../utils/commerce';
import {
  addAdminUserMaster,
  deleteCategoryAdmin,
  deleteCouponAdmin,
  deletePaymentMethodAdmin,
  removeAdminUserMaster,
  saveCategoryAdmin,
  saveCouponAdmin,
  savePaymentMethodAdmin,
  saveStorefrontSettingsAdmin,
} from '../../services/storeService';
import { SafeImage } from '../SafeImage';

// 1. Categories Manager
export function AdminCategoriesPanel({
  categories,
  onCategoriesChanged,
}: {
  categories: Category[];
  onCategoriesChanged: (next: Category[]) => void;
}) {
  const [name, setName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return;
    if (imageUrl.trim() && !safeImageUrl(imageUrl)) {
      setErrorMsg('Image URL must start with https://, http://, or /.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const existing = categories.find((c) => c.id === editingId);
      const nextCat: Category = {
        id: editingId || `cat-${slugifyId(name)}`,
        name: name.trim(),
        imageUrl: safeImageUrl(imageUrl),
        sortOrder: existing?.sortOrder ?? categories.length + 1,
        active: existing?.active ?? true,
      };
      await saveCategoryAdmin(nextCat);
      if (editingId) {
        onCategoriesChanged(
          categories.map((c) => (c.id === nextCat.id ? nextCat : c))
        );
      } else {
        onCategoriesChanged([...categories, nextCat]);
      }
      setName('');
      setImageUrl('');
      setEditingId(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save category.'
      );
    } finally {
      setSaving(false);
    }
  };

  const moveOrder = async (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= categories.length) return;
    const prevCategories = [...categories];
    const copy = [...categories];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    const reindexed = copy.map((c, i) => ({ ...c, sortOrder: i + 1 }));
    setErrorMsg(null);
    onCategoriesChanged(reindexed);
    try {
      await Promise.all(reindexed.map((c) => saveCategoryAdmin(c)));
    } catch (err) {
      onCategoriesChanged(prevCategories);
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to reorder categories.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display font-bold text-xl text-[#0F172A]">
        Category Management
      </h2>

      {errorMsg && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {errorMsg}
        </p>
      )}

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Category Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Resin & Molds"
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Hosted Image URL
            </label>
            <div className="flex items-center gap-3">
              <div className="w-12 h-10 rounded-lg overflow-hidden border border-slate-200 bg-[#F8FAFC] shrink-0">
                <SafeImage
                  src={imageUrl}
                  alt="Category preview"
                  className="w-full h-full object-cover"
                  fallbackLabel="Img"
                />
              </div>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://i.ibb.co/..."
                className="flex-1 h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
              />
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setName('');
                setImageUrl('');
              }}
              className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-[#64748B]"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#00685B] text-white text-xs font-semibold rounded-lg"
          >
            <Plus className="w-4 h-4" />
            {editingId ? 'Update Category' : 'Add Category'}
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat, idx) => (
          <div
            key={cat.id}
            className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#F8FAFC] border border-slate-200 shrink-0">
                <SafeImage
                  src={cat.imageUrl}
                  alt={cat.name}
                  className="w-full h-full object-cover"
                  fallbackLabel={cat.name}
                />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[#0F172A] truncate">
                  {cat.name}
                </p>
                <p className="text-xs text-[#64748B] tabular-nums">
                  Order #{cat.sortOrder}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => moveOrder(idx, -1)}
                disabled={idx === 0}
                aria-label={`Move ${cat.name} up`}
                className="p-1.5 text-[#64748B] hover:text-[#00685B] disabled:opacity-30"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => moveOrder(idx, 1)}
                disabled={idx === categories.length - 1}
                aria-label={`Move ${cat.name} down`}
                className="p-1.5 text-[#64748B] hover:text-[#00685B] disabled:opacity-30"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingId(cat.id);
                  setName(cat.name);
                  setImageUrl(cat.imageUrl);
                }}
                className="px-2 py-1 text-xs font-semibold text-[#00685B] hover:bg-[#00685B]/10 rounded"
              >
                Edit
              </button>
              {confirmDeleteId === cat.id ? (
                <div className="inline-flex items-center gap-1 ml-1">
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg(null);
                      try {
                        await deleteCategoryAdmin(cat.id);
                        onCategoriesChanged(
                          categories.filter((c) => c.id !== cat.id)
                        );
                        setConfirmDeleteId(null);
                      } catch (err) {
                        setErrorMsg(
                          err instanceof Error
                            ? err.message
                            : 'Failed to delete category.'
                        );
                      }
                    }}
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
                  onClick={() => setConfirmDeleteId(cat.id)}
                  aria-label={`Delete ${cat.name}`}
                  className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// 2. Coupons Manager
export function AdminCouponsPanel({
  coupons,
  onCouponsChanged,
}: {
  coupons: Coupon[];
  onCouponsChanged: (next: Coupon[]) => void;
}) {
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'fixed' | 'percent'>(
    'fixed'
  );
  const [value, setValue] = useState(100);
  const [minOrderAmount, setMinOrderAmount] = useState(500);
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleanCode.length < 2) {
      setErrorMsg('Promo code must be at least 2 alphanumeric characters.');
      return;
    }
    if (discountType === 'percent' && Number(value) > 100) {
      setErrorMsg('Percentage discount cannot exceed 100%.');
      return;
    }
    setErrorMsg(null);
    const nextCoupon: Coupon = {
      code: cleanCode,
      discountType,
      value: Number(value),
      minOrderAmount: Number(minOrderAmount),
      active,
      description,
    };
    try {
      await saveCouponAdmin(nextCoupon);
      const exists = coupons.some((c) => c.code === cleanCode);
      onCouponsChanged(
        exists
          ? coupons.map((c) => (c.code === cleanCode ? nextCoupon : c))
          : [nextCoupon, ...coupons]
      );
      setCode('');
      setDescription('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save coupon.'
      );
    }
  };

  const toggleActive = async (coupon: Coupon) => {
    setErrorMsg(null);
    const updated = { ...coupon, active: !coupon.active };
    try {
      await saveCouponAdmin(updated);
      onCouponsChanged(
        coupons.map((c) => (c.code === coupon.code ? updated : c))
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to toggle coupon.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display font-bold text-xl text-[#0F172A]">
        Coupons &amp; Offers Manager
      </h2>

      {errorMsg && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {errorMsg}
        </p>
      )}

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Promo Code *
            </label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. EID20"
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm uppercase font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Type
            </label>
            <select
              value={discountType}
              onChange={(e) =>
                setDiscountType(e.target.value as 'fixed' | 'percent')
              }
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
            >
              <option value="fixed">Fixed (৳)</option>
              <option value="percent">Percent (%)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Value
            </label>
            <input
              type="number"
              min={1}
              required
              value={value}
              onChange={(e) => setValue(Number(e.target.value))}
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Min Order (৳)
            </label>
            <input
              type="number"
              min={0}
              required
              value={minOrderAmount}
              onChange={(e) => setMinOrderAmount(Number(e.target.value))}
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm tabular-nums"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="accent-[#00685B] w-4 h-4"
            />
            Active Immediately
          </label>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#00685B] text-white text-xs font-semibold rounded-lg"
          >
            <Plus className="w-4 h-4" />
            Save Coupon
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {coupons.map((c) => (
          <div
            key={c.code}
            className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3"
          >
            <div>
              <p className="font-mono font-bold text-base text-[#00685B]">
                {c.code}
              </p>
              <p className="text-xs text-[#64748B] tabular-nums">
                {c.discountType === 'percent'
                  ? `${c.value}% off`
                  : `${formatBDT(c.value)} off`}{' '}
                · Min order {formatBDT(c.minOrderAmount)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleActive(c)}
                className={`px-3 py-1 rounded-md text-xs font-semibold ${
                  c.active
                    ? 'bg-[#00685B]/10 text-[#00685B]'
                    : 'bg-slate-100 text-[#64748B]'
                }`}
              >
                {c.active ? 'Active' : 'Disabled'}
              </button>
              {confirmDeleteCode === c.code ? (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg(null);
                      try {
                        await deleteCouponAdmin(c.code);
                        onCouponsChanged(coupons.filter((x) => x.code !== c.code));
                        setConfirmDeleteCode(null);
                      } catch (err) {
                        setErrorMsg(
                          err instanceof Error
                            ? err.message
                            : 'Failed to delete coupon.'
                        );
                      }
                    }}
                    className="px-2 py-1 text-[11px] font-semibold bg-red-600 text-white rounded"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteCode(null)}
                    className="px-2 py-1 text-[11px] font-semibold bg-slate-100 text-[#64748B] rounded"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteCode(c.code)}
                  aria-label={`Delete coupon ${c.code}`}
                  className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// 3. Payment Methods Manager
export function AdminPaymentsPanel({
  paymentMethods,
  onPaymentsChanged,
}: {
  paymentMethods: PaymentMethod[];
  onPaymentsChanged: (next: PaymentMethod[]) => void;
}) {
  const [editing, setEditing] = useState<PaymentMethod>({
    id: '',
    name: '',
    type: 'mobile_wallet',
    accountNumber: '',
    accountType: 'Personal',
    instructions: '',
    requiresTrxId: true,
    active: true,
    sortOrder: paymentMethods.length + 1,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing.name.trim()) return;
    setErrorMsg(null);
    const id = editing.id || slugifyId(editing.name);
    const prepared: PaymentMethod = { ...editing, id };
    try {
      await savePaymentMethodAdmin(prepared);
      const exists = paymentMethods.some((m) => m.id === id);
      onPaymentsChanged(
        exists
          ? paymentMethods.map((m) => (m.id === id ? prepared : m))
          : [...paymentMethods, prepared]
      );
      setEditing({
        id: '',
        name: '',
        type: 'mobile_wallet',
        accountNumber: '',
        accountType: 'Personal',
        instructions: '',
        requiresTrxId: true,
        active: true,
        sortOrder: paymentMethods.length + 2,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save payment method.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display font-bold text-xl text-[#0F172A]">
        Dynamic Payment Methods Manager
      </h2>

      {errorMsg && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {errorMsg}
        </p>
      )}

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Method Name *
            </label>
            <input
              type="text"
              required
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              placeholder="e.g. bKash, Nagad, Rocket"
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Wallet / Account Number
            </label>
            <input
              type="text"
              value={editing.accountNumber || ''}
              onChange={(e) =>
                setEditing({ ...editing, accountNumber: e.target.value })
              }
              placeholder="01626523338"
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Account Type
            </label>
            <select
              value={editing.accountType}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  accountType: e.target.value as PaymentMethod['accountType'],
                })
              }
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
            >
              <option value="None">None (COD)</option>
              <option value="Personal">Personal</option>
              <option value="Agent">Agent</option>
              <option value="Merchant">Merchant</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#0F172A] mb-1">
            Customer Instructions
          </label>
          <input
            type="text"
            required
            value={editing.instructions}
            onChange={(e) =>
              setEditing({ ...editing, instructions: e.target.value })
            }
            placeholder="Send Money instructions for checkout..."
            className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
              <input
                type="checkbox"
                checked={editing.requiresTrxId}
                onChange={(e) =>
                  setEditing({ ...editing, requiresTrxId: e.target.checked })
                }
                className="accent-[#00685B] w-4 h-4"
              />
              Requires Sender Number &amp; TrxID
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
              <input
                type="checkbox"
                checked={editing.active}
                onChange={(e) =>
                  setEditing({ ...editing, active: e.target.checked })
                }
                className="accent-[#00685B] w-4 h-4"
              />
              Enabled in Checkout
            </label>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#00685B] text-white text-xs font-semibold rounded-lg"
          >
            <Save className="w-3.5 h-3.5" />
            Save Payment Method
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {paymentMethods.map((pm) => (
          <div
            key={pm.id}
            className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <p className="font-semibold text-sm text-[#0F172A]">
                {pm.name}{' '}
                {pm.accountNumber ? (
                  <span className="font-mono text-[#00685B]">
                    · {pm.accountNumber} ({pm.accountType})
                  </span>
                ) : null}
              </p>
              <p className="text-xs text-[#64748B]">{pm.instructions}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  setErrorMsg(null);
                  const updated = { ...pm, active: !pm.active };
                  try {
                    await savePaymentMethodAdmin(updated);
                    onPaymentsChanged(
                      paymentMethods.map((x) => (x.id === pm.id ? updated : x))
                    );
                  } catch (err) {
                    setErrorMsg(
                      err instanceof Error
                        ? err.message
                        : 'Failed to update payment method.'
                    );
                  }
                }}
                className={`px-3 py-1 rounded-md text-xs font-semibold ${
                  pm.active
                    ? 'bg-[#00685B]/10 text-[#00685B]'
                    : 'bg-slate-100 text-[#64748B]'
                }`}
              >
                {pm.active ? 'Enabled' : 'Disabled'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(pm)}
                className="px-3 py-1 text-xs font-semibold text-[#00685B] hover:bg-[#00685B]/10 rounded-md"
              >
                Edit
              </button>
              {confirmDeleteId === pm.id ? (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg(null);
                      try {
                        await deletePaymentMethodAdmin(pm.id);
                        onPaymentsChanged(
                          paymentMethods.filter((x) => x.id !== pm.id)
                        );
                        setConfirmDeleteId(null);
                      } catch (err) {
                        setErrorMsg(
                          err instanceof Error
                            ? err.message
                            : 'Failed to delete payment method.'
                        );
                      }
                    }}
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
                  onClick={() => setConfirmDeleteId(pm.id)}
                  aria-label={`Delete ${pm.name}`}
                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-md"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// 4. Site & Storefront Settings Manager
export function AdminSettingsPanel({
  settings,
  onSettingsSaved,
}: {
  settings: StorefrontSettings;
  onSettingsSaved: (next: StorefrontSettings) => void;
}) {
  const [draft, setDraft] = useState<StorefrontSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const isDirtyRef = useRef(false);

  useEffect(() => {
    if (!isDirtyRef.current) {
      setDraft(settings);
    }
  }, [settings]);

  const updateDraft = (next: StorefrontSettings) => {
    isDirtyRef.current = true;
    setDraft(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      (draft.logoUrl.trim() && !safeImageUrl(draft.logoUrl)) ||
      (draft.heroImageUrl.trim() && !safeImageUrl(draft.heroImageUrl)) ||
      (draft.instagramUrl.trim() && !safeImageUrl(draft.instagramUrl))
    ) {
      setErrorMsg('Logo, Hero, and Instagram URLs must start with https://, http://, or /.');
      return;
    }
    setSaving(true);
    setSavedNotice(false);
    setErrorMsg(null);
    try {
      await saveStorefrontSettingsAdmin(draft);
      isDirtyRef.current = false;
      onSettingsSaved(draft);
      setSavedNotice(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save storefront settings.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-bold text-xl text-[#0F172A]">
          Site &amp; Storefront Settings
        </h2>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#00685B] hover:bg-[#005248] text-white text-sm font-semibold rounded-lg"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      {errorMsg && (
        <p role="alert" className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-lg">
          {errorMsg}
        </p>
      )}

      {savedNotice && (
        <p className="p-3 bg-[#00685B]/10 border border-[#00685B]/20 text-[#00685B] text-xs font-semibold rounded-lg">
          Storefront settings saved to Firestore!
        </p>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <h3 className="font-display font-bold text-base text-[#0F172A]">
          Branding &amp; Single Hero Banner
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Logo Image URL (Live Preview)
            </label>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full overflow-hidden border border-slate-200 bg-white shrink-0">
                <SafeImage
                  src={draft.logoUrl}
                  alt="Logo preview"
                  className="w-full h-full object-contain"
                  fallbackLabel="Logo"
                />
              </div>
              <input
                type="text"
                value={draft.logoUrl}
                onChange={(e) => updateDraft({ ...draft, logoUrl: e.target.value })}
                className="flex-1 h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Hero Banner Image URL (Live Preview)
            </label>
            <div className="flex items-center gap-3">
              <div className="w-16 h-12 rounded-lg overflow-hidden border border-slate-200 bg-[#F8FAFC] shrink-0">
                <SafeImage
                  src={draft.heroImageUrl}
                  alt="Hero preview"
                  className="w-full h-full object-cover"
                  fallbackLabel="Hero"
                />
              </div>
              <input
                type="text"
                value={draft.heroImageUrl}
                onChange={(e) =>
                  updateDraft({ ...draft, heroImageUrl: e.target.value })
                }
                className="flex-1 h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Hero Headline
            </label>
            <input
              type="text"
              value={draft.heroHeadline}
              onChange={(e) =>
                updateDraft({ ...draft, heroHeadline: e.target.value })
              }
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Hero CTA Button Text
            </label>
            <input
              type="text"
              value={draft.heroCtaText}
              onChange={(e) =>
                updateDraft({ ...draft, heroCtaText: e.target.value })
              }
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#0F172A] mb-1">
            Hero Subtitle
          </label>
          <textarea
            rows={2}
            value={draft.heroSubtitle}
            onChange={(e) =>
              updateDraft({ ...draft, heroSubtitle: e.target.value })
            }
            className="w-full p-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h3 className="font-display font-bold text-base text-[#0F172A]">
          Delivery Charges &amp; Contact Details
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Inside Dhaka Delivery (৳)
            </label>
            <input
              type="number"
              min={0}
              value={draft.deliveryChargeInsideDhaka}
              onChange={(e) =>
                updateDraft({
                  ...draft,
                  deliveryChargeInsideDhaka: Number(e.target.value),
                })
              }
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Outside Dhaka Delivery (৳)
            </label>
            <input
              type="number"
              min={0}
              value={draft.deliveryChargeOutsideDhaka}
              onChange={(e) =>
                updateDraft({
                  ...draft,
                  deliveryChargeOutsideDhaka: Number(e.target.value),
                })
              }
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Store Phone &amp; WhatsApp
            </label>
            <input
              type="text"
              value={draft.storePhone}
              onChange={(e) =>
                updateDraft({ ...draft, storePhone: e.target.value })
              }
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Store Address
            </label>
            <input
              type="text"
              value={draft.storeAddress}
              onChange={(e) =>
                updateDraft({ ...draft, storeAddress: e.target.value })
              }
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Instagram URL
            </label>
            <input
              type="url"
              value={draft.instagramUrl}
              onChange={(e) =>
                updateDraft({ ...draft, instagramUrl: e.target.value })
              }
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h3 className="font-display font-bold text-base text-[#0F172A]">
          About Us Content
        </h3>
        <div>
          <label className="block text-xs font-semibold text-[#0F172A] mb-1">
            About Headline
          </label>
          <input
            type="text"
            value={draft.aboutTitle}
            onChange={(e) => updateDraft({ ...draft, aboutTitle: e.target.value })}
            className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#0F172A] mb-1">
            About Story
          </label>
          <textarea
            rows={4}
            value={draft.aboutBody}
            onChange={(e) => updateDraft({ ...draft, aboutBody: e.target.value })}
            className="w-full p-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
          />
        </div>
      </div>
    </form>
  );
}

// 5. Admin Role Manager (Master Admin only)
export function AdminRolesPanel({
  currentEmail,
  adminUsers,
  onAdminsChanged,
}: {
  currentEmail: string;
  adminUsers: AdminUser[];
  onAdminsChanged: (next: AdminUser[]) => void;
}) {
  const [newEmail, setNewEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmRemoveEmail, setConfirmRemoveEmail] = useState<string | null>(null);
  const isMaster = isMasterAdminEmail(currentEmail);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMaster) return;
    const normalized = newEmail.trim().toLowerCase();
    if (!normalized.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    setErrorMsg(null);
    try {
      await addAdminUserMaster(normalized, currentEmail);
      if (!adminUsers.some((a) => a.email === normalized)) {
        onAdminsChanged([
          ...adminUsers,
          { email: normalized, addedBy: currentEmail },
        ]);
      }
      setNewEmail('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to grant admin access.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display font-bold text-xl text-[#0F172A]">
        Admin Role Manager
      </h2>

      <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 flex items-center gap-3">
        <ShieldCheck className="w-5 h-5 text-[#00685B] shrink-0" />
        <div className="text-sm">
          <p className="font-semibold text-[#0F172A]">
            Master Admin: jihadbolchi@gmail.com
          </p>
          <p className="text-xs text-[#64748B]">
            Master Admin privileges cannot be revoked. Only Master Admin can
            grant or remove team admin access.
          </p>
        </div>
      </div>

      {isMaster ? (
        <form
          onSubmit={handleAdd}
          className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row gap-3"
        >
          <input
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="team-member@gmail.com"
            className="flex-1 h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-5 h-10 bg-[#00685B] text-white text-xs font-semibold rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Grant Admin Access
          </button>
        </form>
      ) : (
        <p className="text-xs text-[#64748B]">
          Only Master Admin (jihadbolchi@gmail.com) can add or remove admin
          users.
        </p>
      )}

      {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}

      <div className="space-y-2.5">
        {adminUsers.map((adm) => (
          <div
            key={adm.email}
            className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3"
          >
            <div>
              <p className="font-semibold text-sm text-[#0F172A]">{adm.email}</p>
              <p className="text-xs text-[#64748B]">Added by {adm.addedBy}</p>
            </div>
            {isMaster && !isMasterAdminEmail(adm.email) && (
              confirmRemoveEmail === adm.email ? (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg(null);
                      try {
                        await removeAdminUserMaster(adm.email);
                        onAdminsChanged(
                          adminUsers.filter((a) => a.email !== adm.email)
                        );
                        setConfirmRemoveEmail(null);
                      } catch (err) {
                        setErrorMsg(
                          err instanceof Error
                            ? err.message
                            : 'Failed to remove admin.'
                        );
                      }
                    }}
                    className="px-2 py-1 text-[11px] font-semibold bg-red-600 text-white rounded"
                  >
                    Remove
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRemoveEmail(null)}
                    className="px-2 py-1 text-[11px] font-semibold bg-slate-100 text-[#64748B] rounded"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmRemoveEmail(adm.email)}
                  aria-label={`Remove admin ${adm.email}`}
                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
