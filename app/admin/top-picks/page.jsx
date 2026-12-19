"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Save, Loader2, ArrowUp, ArrowDown, X, Search, Plus } from "lucide-react";
import { adminFetch } from "@/components/admin/cms/adminApi";

export default function AdminTopPicksPage() {
  const [sets, setSets] = useState([]);
  const [products, setProducts] = useState([]);
  const [variants, setVariants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [activeId, setActiveId] = useState(null);
  const [form, setForm] = useState(null);
  const [prodQuery, setProdQuery] = useState("");
  const [varQuery, setVarQuery] = useState("");

  const flash = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [tpRes, pRes, vRes] = await Promise.all([
        adminFetch("/api/admin/entities/top-picks?populate=*&pagination[pageSize]=50"),
        adminFetch("/api/admin/entities/products?populate=imgSrc&pagination[pageSize]=300&sort=title:asc"),
        adminFetch("/api/admin/entities/product-variants?populate=imgSrc&pagination[pageSize]=300&sort=title:asc"),
      ]);
      const list = tpRes.data || [];
      setSets(list);
      setProducts(pRes.data || []);
      setVariants(vRes.data || []);
      const first = list[0];
      if (first) {
        setActiveId(first.documentId);
        setForm({
          documentId: first.documentId,
          heading: first.heading || "",
          subheading: first.subheading || "",
          isActive: first.isActive !== false,
          published: Boolean(first.publishedAt),
          productIds: (first.products || []).map((p) => p.documentId),
          variantIds: (first.product_variants || []).map((v) => v.documentId),
        });
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const prodById = useMemo(() => new Map(products.map((p) => [p.documentId, p])), [products]);
  const varById = useMemo(() => new Map(variants.map((v) => [v.documentId, v])), [variants]);

  const selectSet = (s) => {
    setActiveId(s.documentId);
    setForm({
      documentId: s.documentId,
      heading: s.heading || "",
      subheading: s.subheading || "",
      isActive: s.isActive !== false,
      published: Boolean(s.publishedAt),
      productIds: (s.products || []).map((p) => p.documentId),
      variantIds: (s.product_variants || []).map((v) => v.documentId),
    });
  };

  const moveItem = (field, idx, dir) => {
    setForm((prev) => {
      const next = [...prev[field]];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      const [el] = next.splice(idx, 1);
      next.splice(target, 0, el);
      return { ...prev, [field]: next };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setError("");
    try {
      const payload = {
        data: {
          heading: form.heading.trim(),
          subheading: form.subheading.trim(),
          isActive: Boolean(form.isActive),
          publishedAt: form.published ? new Date().toISOString() : null,
          products: form.productIds,
          product_variants: form.variantIds,
        },
      };
      if (form.documentId) {
        await adminFetch(`/api/admin/entities/top-picks/${form.documentId}?populate=*`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await adminFetch("/api/admin/entities/top-picks?populate=*", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      await loadAll();
      flash("New Arrivals updated");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const availableProducts = useMemo(() => {
    const q = prodQuery.trim().toLowerCase();
    const chosen = new Set(form?.productIds || []);
    return products.filter(
      (p) => !chosen.has(p.documentId) && (!q || (p.title || "").toLowerCase().includes(q))
    );
  }, [products, prodQuery, form]);

  const availableVariants = useMemo(() => {
    const q = varQuery.trim().toLowerCase();
    const chosen = new Set(form?.variantIds || []);
    return variants.filter(
      (v) => !chosen.has(v.documentId) && (!q || (v.title || "").toLowerCase().includes(q))
    );
  }, [variants, varQuery, form]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">New Arrivals / Top Picks</h1>
          <p className="text-sm text-gray-500">
            Control the featured products and variants shown on your home page
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setActiveId(null);
            setForm({
              documentId: null,
              heading: "New Arrivals",
              subheading: "",
              isActive: true,
              published: true,
              productIds: [],
              variantIds: [],
            });
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-semibold"
        >
          <Plus className="w-4 h-4" /> New Section
        </button>
      </div>

      {toast && (
        <div className="fixed bottom-5 right-5 z-[10100] px-4 py-2.5 rounded-xl bg-gray-900 text-white text-sm shadow-lg">
          {toast}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading...
        </div>
      ) : (
        <div className="space-y-5">
          {sets.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {sets.map((s) => (
                <button
                  key={s.documentId}
                  type="button"
                  onClick={() => selectSet(s)}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold border ${
                    activeId === s.documentId
                      ? "bg-red-700 text-white border-red-700"
                      : "bg-white text-gray-700 border-gray-200"
                  }`}
                >
                  {s.heading || "Untitled"} ({(s.products?.length || 0) + (s.product_variants?.length || 0)})
                </button>
              ))}
            </div>
          )}

          {form && (
            <form onSubmit={handleSave} className="bg-white rounded-2xl border border-gray-200 p-5 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-gray-700 uppercase">Heading *</label>
                  <input
                    required
                    type="text"
                    value={form.heading}
                    onChange={(e) => setForm({ ...form, heading: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 uppercase">Subheading</label>
                  <input
                    type="text"
                    value={form.subheading}
                    onChange={(e) => setForm({ ...form, subheading: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200"
                  />
                </div>
                <div className="md:col-span-2 flex gap-5">
                  <label className="inline-flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
                    Active
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} />
                    Published
                  </label>
                </div>
              </div>

              {/* Linked Products */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-gray-900">
                    Selected Products ({form.productIds.length})
                  </h3>
                  <div className="space-y-1.5 max-h-72 overflow-y-auto">
                    {form.productIds.map((id, idx) => {
                      const p = prodById.get(id);
                      return (
                        <div key={id} className="flex items-center gap-2 p-2 rounded-xl border border-gray-200 bg-gray-50">
                          {p?.imgSrc?.url ? (
                            <img src={p.imgSrc.url} alt="" className="w-8 h-10 rounded object-cover object-top" />
                          ) : null}
                          <span className="flex-1 text-xs font-medium text-gray-900 truncate">
                            {p?.title || id}
                          </span>
                          <button type="button" onClick={() => moveItem("productIds", idx, -1)} className="p-1 hover:bg-gray-200 rounded"><ArrowUp className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => moveItem("productIds", idx, 1)} className="p-1 hover:bg-gray-200 rounded"><ArrowDown className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => setForm({ ...form, productIds: form.productIds.filter((x) => x !== id) })} className="p-1 hover:bg-red-100 text-red-700 rounded"><X className="w-3.5 h-3.5" /></button>
                        </div>
                      );
                    })}
                  </div>
                  <div className="relative">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={prodQuery}
                      onChange={(e) => setProdQuery(e.target.value)}
                      placeholder="Add product..."
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-200"
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-xl divide-y divide-gray-100">
                    {availableProducts.slice(0, 25).map((p) => (
                      <button
                        key={p.documentId}
                        type="button"
                        onClick={() => setForm({ ...form, productIds: [...form.productIds, p.documentId] })}
                        className="w-full px-3 py-2 text-left text-xs hover:bg-gray-50 flex items-center justify-between gap-2"
                      >
                        <span className="truncate">{p.title}</span>
                        <Plus className="w-3.5 h-3.5 text-red-700 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Linked Variants */}
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-gray-900">
                    Selected Variants ({form.variantIds.length})
                  </h3>
                  <div className="space-y-1.5 max-h-72 overflow-y-auto">
                    {form.variantIds.map((id, idx) => {
                      const v = varById.get(id);
                      return (
                        <div key={id} className="flex items-center gap-2 p-2 rounded-xl border border-gray-200 bg-gray-50">
                          {v?.imgSrc?.url ? (
                            <img src={v.imgSrc.url} alt="" className="w-8 h-10 rounded object-cover object-top" />
                          ) : null}
                          <span className="flex-1 text-xs font-medium text-gray-900 truncate">
                            {v?.title || id}
                          </span>
                          <button type="button" onClick={() => moveItem("variantIds", idx, -1)} className="p-1 hover:bg-gray-200 rounded"><ArrowUp className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => moveItem("variantIds", idx, 1)} className="p-1 hover:bg-gray-200 rounded"><ArrowDown className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => setForm({ ...form, variantIds: form.variantIds.filter((x) => x !== id) })} className="p-1 hover:bg-red-100 text-red-700 rounded"><X className="w-3.5 h-3.5" /></button>
                        </div>
                      );
                    })}
                  </div>
                  <div className="relative">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={varQuery}
                      onChange={(e) => setVarQuery(e.target.value)}
                      placeholder="Add variant..."
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-200"
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-xl divide-y divide-gray-100">
                    {availableVariants.slice(0, 25).map((v) => (
                      <button
                        key={v.documentId}
                        type="button"
                        onClick={() => setForm({ ...form, variantIds: [...form.variantIds, v.documentId] })}
                        className="w-full px-3 py-2 text-left text-xs hover:bg-gray-50 flex items-center justify-between gap-2"
                      >
                        <span className="truncate">{v.title}</span>
                        <Plus className="w-3.5 h-3.5 text-red-700 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-gray-200">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Save New Arrivals
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
