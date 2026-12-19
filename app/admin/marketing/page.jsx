"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Edit3, Trash2, X, Loader2, Save } from "lucide-react";
import { adminFetch, toDatetimeLocal } from "@/components/admin/cms/adminApi";
import MediaField from "@/components/admin/cms/MediaField";

export default function AdminMarketingPage() {
  const [tab, setTab] = useState("coupons");
  const [coupons, setCoupons] = useState([]);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [editing, setEditing] = useState(null);

  const flash = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [cRes, oRes] = await Promise.all([
        adminFetch("/api/admin/entities/coupons?pagination[pageSize]=200&sort=updatedAt:desc"),
        adminFetch("/api/admin/entities/offers?populate=*&pagination[pageSize]=200&sort=updatedAt:desc"),
      ]);
      setCoupons(cRes.data || []);
      setOffers(oRes.data || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (editing.kind === "coupon") {
        const payload = {
          data: {
            code: editing.code.trim().toUpperCase(),
            description: editing.description.trim() || null,
            discountType: editing.discountType || "percentage",
            discountValue: Number(editing.discountValue || 0),
            minimumOrderAmount: editing.minimumOrderAmount === "" ? null : Number(editing.minimumOrderAmount),
            maximumDiscountAmount: editing.maximumDiscountAmount === "" ? null : Number(editing.maximumDiscountAmount),
            usageLimit: editing.usageLimit === "" ? null : Number(editing.usageLimit),
            usedCount: editing.usedCount === "" ? 0 : Number(editing.usedCount),
            validFrom: editing.validFrom ? new Date(editing.validFrom).toISOString() : null,
            validUntil: editing.validUntil ? new Date(editing.validUntil).toISOString() : null,
            isActive: Boolean(editing.isActive),
            publishedAt: editing.published ? new Date().toISOString() : null,
          },
        };
        if (editing.documentId) {
          await adminFetch(`/api/admin/entities/coupons/${editing.documentId}`, { method: "PUT", body: JSON.stringify(payload) });
        } else {
          await adminFetch("/api/admin/entities/coupons", { method: "POST", body: JSON.stringify(payload) });
        }
      } else {
        const payload = {
          data: {
            title: editing.title.trim(),
            description: editing.description.trim() || null,
            button_text: editing.button_text.trim() || null,
            button_link: editing.button_link.trim() || null,
            discount_percentage: editing.discount_percentage === "" ? null : Number(editing.discount_percentage),
            start_date: editing.start_date ? new Date(editing.start_date).toISOString() : null,
            end_date: editing.end_date ? new Date(editing.end_date).toISOString() : null,
            isActive: Boolean(editing.isActive),
            banner_image: (editing.banner_image || []).map((f) => f.id).filter(Boolean),
            publishedAt: editing.published ? new Date().toISOString() : null,
          },
        };
        if (editing.documentId) {
          await adminFetch(`/api/admin/entities/offers/${editing.documentId}`, { method: "PUT", body: JSON.stringify(payload) });
        } else {
          await adminFetch("/api/admin/entities/offers", { method: "POST", body: JSON.stringify(payload) });
        }
      }
      setEditing(null);
      await loadAll();
      flash("Saved successfully");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (kind, item) => {
    const label = kind === "coupons" ? item.code : item.title;
    if (!confirm(`Delete "${label}"?`)) return;
    try {
      await adminFetch(`/api/admin/entities/${kind}/${item.documentId}`, { method: "DELETE" });
      await loadAll();
      flash("Deleted");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Coupons & Offers</h1>
          <p className="text-sm text-gray-500">Manage promo codes and promotional banners</p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing(
              tab === "coupons"
                ? {
                    kind: "coupon",
                    documentId: null,
                    code: "",
                    description: "",
                    discountType: "percentage",
                    discountValue: 10,
                    minimumOrderAmount: "",
                    maximumDiscountAmount: "",
                    usageLimit: "",
                    usedCount: 0,
                    validFrom: "",
                    validUntil: "",
                    isActive: true,
                    published: true,
                  }
                : {
                    kind: "offer",
                    documentId: null,
                    title: "",
                    description: "",
                    button_text: "",
                    button_link: "",
                    discount_percentage: "",
                    start_date: "",
                    end_date: "",
                    banner_image: [],
                    isActive: true,
                    published: true,
                  }
            )
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold"
        >
          <Plus className="w-4 h-4" />
          New {tab === "coupons" ? "Coupon" : "Offer"}
        </button>
      </div>

      {toast && <div className="fixed bottom-5 right-5 z-[10100] px-4 py-2.5 rounded-xl bg-gray-900 text-white text-sm shadow-lg">{toast}</div>}
      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="flex gap-2">
        {["coupons", "offers"].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold capitalize border ${
              tab === t ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-700 border-gray-200"
            }`}
          >
            {t} ({t === "coupons" ? coupons.length : offers.length})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading...
        </div>
      ) : tab === "coupons" ? (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Discount</th>
                <th className="py-3 px-4">Usage</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {coupons.map((c) => (
                <tr key={c.documentId} className="hover:bg-gray-50">
                  <td className="py-3 px-4">
                    <p className="font-bold text-gray-900">{c.code}</p>
                    <p className="text-xs text-gray-500">{c.description || "—"}</p>
                  </td>
                  <td className="py-3 px-4 font-medium">
                    {c.discountType === "fixed" ? `Rs. ${c.discountValue}` : `${c.discountValue}%`}
                    {c.minimumOrderAmount ? <span className="block text-[11px] text-gray-500">Min Rs. {c.minimumOrderAmount}</span> : null}
                  </td>
                  <td className="py-3 px-4 text-gray-600">
                    {c.usedCount || 0} / {c.usageLimit ?? "∞"}
                  </td>
                  <td className="py-3 px-4">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${c.publishedAt && c.isActive ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"}`}>
                      {c.publishedAt && c.isActive ? "Active" : c.publishedAt ? "Inactive" : "Draft"}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          kind: "coupon",
                          documentId: c.documentId,
                          code: c.code || "",
                          description: c.description || "",
                          discountType: c.discountType || "percentage",
                          discountValue: c.discountValue ?? 0,
                          minimumOrderAmount: c.minimumOrderAmount ?? "",
                          maximumDiscountAmount: c.maximumDiscountAmount ?? "",
                          usageLimit: c.usageLimit ?? "",
                          usedCount: c.usedCount ?? 0,
                          validFrom: toDatetimeLocal(c.validFrom),
                          validUntil: toDatetimeLocal(c.validUntil),
                          isActive: c.isActive !== false,
                          published: Boolean(c.publishedAt),
                        })
                      }
                      className="p-2 rounded-lg hover:bg-gray-200"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button type="button" onClick={() => handleDelete("coupons", c)} className="p-2 rounded-lg hover:bg-red-50 text-red-700">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {offers.map((o) => (
            <div key={o.documentId} className="bg-white rounded-2xl border border-gray-200 p-4 flex gap-3 items-start justify-between">
              <div className="flex gap-3 min-w-0">
                <div className="w-16 h-16 rounded-xl bg-gray-100 overflow-hidden shrink-0 border border-gray-200">
                  {o.banner_image?.[0]?.url ? <img src={o.banner_image[0].url} alt={o.title} className="w-full h-full object-cover" /> : null}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-gray-900 truncate">{o.title}</p>
                  <p className="text-xs text-gray-500 line-clamp-2">{o.description || "—"}</p>
                  <span className={`inline-block mt-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full ${o.publishedAt && o.isActive ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"}`}>
                    {o.publishedAt && o.isActive ? "Active" : o.publishedAt ? "Inactive" : "Draft"}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      kind: "offer",
                      documentId: o.documentId,
                      title: o.title || "",
                      description: o.description || "",
                      button_text: o.button_text || "",
                      button_link: o.button_link || "",
                      discount_percentage: o.discount_percentage ?? "",
                      start_date: toDatetimeLocal(o.start_date),
                      end_date: toDatetimeLocal(o.end_date),
                      banner_image: Array.isArray(o.banner_image) ? o.banner_image : [],
                      isActive: o.isActive !== false,
                      published: Boolean(o.publishedAt),
                    })
                  }
                  className="p-2 rounded-lg hover:bg-gray-100"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => handleDelete("offers", o)} className="p-2 rounded-lg hover:bg-red-50 text-red-700">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-[10020] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">
                {editing.documentId ? "Edit" : "New"} {editing.kind === "coupon" ? "Coupon" : "Offer"}
              </h2>
              <button type="button" onClick={() => setEditing(null)} className="p-1.5 rounded-lg hover:bg-gray-100"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
              {editing.kind === "coupon" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-gray-700 uppercase">Code *</label>
                    <input required type="text" value={editing.code} onChange={(e) => setEditing({ ...editing, code: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200 uppercase" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Type</label>
                    <select value={editing.discountType} onChange={(e) => setEditing({ ...editing, discountType: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200 bg-white">
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed Amount</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Value *</label>
                    <input required type="number" step="0.01" value={editing.discountValue} onChange={(e) => setEditing({ ...editing, discountValue: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Min Order</label>
                    <input type="number" value={editing.minimumOrderAmount} onChange={(e) => setEditing({ ...editing, minimumOrderAmount: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Max Discount</label>
                    <input type="number" value={editing.maximumDiscountAmount} onChange={(e) => setEditing({ ...editing, maximumDiscountAmount: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Usage Limit</label>
                    <input type="number" value={editing.usageLimit} onChange={(e) => setEditing({ ...editing, usageLimit: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Used Count</label>
                    <input type="number" value={editing.usedCount} onChange={(e) => setEditing({ ...editing, usedCount: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Valid From</label>
                    <input type="datetime-local" value={editing.validFrom} onChange={(e) => setEditing({ ...editing, validFrom: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Valid Until</label>
                    <input type="datetime-local" value={editing.validUntil} onChange={(e) => setEditing({ ...editing, validUntil: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-gray-700 uppercase">Description</label>
                    <input type="text" value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Title *</label>
                    <input required type="text" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Description</label>
                    <textarea rows={3} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-gray-700 uppercase">Button Text</label>
                      <input type="text" value={editing.button_text} onChange={(e) => setEditing({ ...editing, button_text: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-700 uppercase">Button Link</label>
                      <input type="text" value={editing.button_link} onChange={(e) => setEditing({ ...editing, button_link: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-700 uppercase">Discount %</label>
                      <input type="number" value={editing.discount_percentage} onChange={(e) => setEditing({ ...editing, discount_percentage: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-gray-700 uppercase">Start Date</label>
                      <input type="datetime-local" value={editing.start_date} onChange={(e) => setEditing({ ...editing, start_date: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-700 uppercase">End Date</label>
                      <input type="datetime-local" value={editing.end_date} onChange={(e) => setEditing({ ...editing, end_date: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                    </div>
                  </div>
                  <MediaField label="Banner Images" multiple value={editing.banner_image} onChange={(v) => setEditing({ ...editing, banner_image: v || [] })} />
                </div>
              )}

              <div className="flex gap-5">
                <label className="inline-flex items-center gap-2 text-sm text-gray-700">
                  <input type="checkbox" checked={editing.isActive} onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })} /> Active
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-gray-700">
                  <input type="checkbox" checked={editing.published} onChange={(e) => setEditing({ ...editing, published: e.target.checked })} /> Published
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-200">
                <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl border border-gray-200 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-red-700 text-white text-sm font-semibold">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
