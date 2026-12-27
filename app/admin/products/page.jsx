"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  X,
  Loader2,
  Save,
  Eye,
  EyeOff,
  Layers,
  Link2,
} from "lucide-react";
import {
  adminFetch,
  blocksToText,
  textToBlocks,
  parseSizeStocksToEntries,
  entriesToSizeStocksObject,
  totalStock,
} from "@/components/admin/cms/adminApi";
import MediaField from "@/components/admin/cms/MediaField";
import SizeStockEditor from "@/components/admin/cms/SizeStockEditor";

const ADMIN_PRODUCT_POPULATE =
  "populate[imgSrc][populate]=*&populate[imgHover][populate]=*&populate[color][populate]=*&populate[gallery][populate]=*&populate[collection][populate]=*&populate[product_variants][populate]=*";

function emptyProductForm() {
  return {
    documentId: null,
    title: "",
    price: "",
    oldPrice: "",
    discountPercentage: "",
    product_code: "",
    weight: "",
    descriptionText: "",
    collectionDocId: "",
    isActive: true,
    isOnSale: false,
    hotSale: false,
    published: true,
    sizeEntries: [
      { size: "XS", qty: 0 },
      { size: "S", qty: 0 },
      { size: "M", qty: 0 },
      { size: "L", qty: 0 },
      { size: "XL", qty: 0 },
    ],
    imgSrc: null,
    imgHover: null,
    color: null,
    gallery: [],
    variants: [],
  };
}

function emptyVariantForm(productDocId) {
  return {
    documentId: null,
    productDocId,
    title: "",
    product_code: "",
    isActive: true,
    isDefault: false,
    published: true,
    sizeEntries: [
      { size: "XS", qty: 0 },
      { size: "S", qty: 0 },
      { size: "M", qty: 0 },
      { size: "L", qty: 0 },
      { size: "XL", qty: 0 },
    ],
    imgSrc: null,
    imgHover: null,
    color: null,
    gallery: [],
  };
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState([]);
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [collectionFilter, setCollectionFilter] = useState("");
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState(null);
  const [variantEditing, setVariantEditing] = useState(null);
  const [variantSaving, setVariantSaving] = useState(false);
  const [toast, setToast] = useState("");

  const flash = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  };

  const copyShareLink = async (productDocId, variantDocId = null) => {
    const base =
      typeof window !== "undefined" && window.location.origin
        ? window.location.origin
        : "https://traditionalalley.com.np";
    const url = variantDocId
      ? `${base}/product-detail/${productDocId}?variant=${encodeURIComponent(variantDocId)}`
      : `${base}/product-detail/${productDocId}`;
    try {
      await navigator.clipboard.writeText(url);
      flash(variantDocId ? "Copied variant link" : "Copied product link");
    } catch {
      flash(url);
    }
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [pRes, cRes] = await Promise.all([
        adminFetch(`/api/admin/entities/products?${ADMIN_PRODUCT_POPULATE}&pagination[pageSize]=300&sort=updatedAt:desc`),
        adminFetch("/api/admin/entities/collections?pagination[pageSize]=200&sort=name:asc"),
      ]);
      setProducts(pRes.data || []);
      setCollections(cRes.data || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (statusFilter === "published" && !p.publishedAt) return false;
      if (statusFilter === "draft" && p.publishedAt) return false;
      if (collectionFilter && p.collection?.documentId !== collectionFilter) return false;
      if (q) {
        const hay = `${p.title || ""} ${p.product_code || ""} ${p.collection?.name || ""} ${p.documentId || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, search, statusFilter, collectionFilter]);

  const openEdit = (p) => {
    setEditing({
      documentId: p.documentId,
      title: p.title || "",
      price: p.price ?? "",
      oldPrice: p.oldPrice ?? "",
      discountPercentage: p.discountPercentage ?? "",
      product_code: p.product_code || "",
      weight: p.weight || "",
      descriptionText: blocksToText(p.description),
      collectionDocId: p.collection?.documentId || "",
      isActive: p.isActive !== false,
      isOnSale: Boolean(p.isOnSale),
      hotSale: Boolean(p.hotSale),
      published: Boolean(p.publishedAt),
      sizeEntries: parseSizeStocksToEntries(p.size_stocks),
      imgSrc: p.imgSrc || null,
      imgHover: p.imgHover || null,
      color: p.color || null,
      gallery: Array.isArray(p.gallery) ? p.gallery : [],
      variants: Array.isArray(p.product_variants) ? p.product_variants : [],
    });
  };

  const openEditVariant = (v, productDocId) => {
    setVariantEditing({
      documentId: v.documentId,
      productDocId,
      title: v.title || "",
      product_code: v.product_code || "",
      isActive: v.isActive !== false,
      isDefault: Boolean(v.isDefault),
      published: Boolean(v.publishedAt),
      sizeEntries: parseSizeStocksToEntries(v.size_stocks),
      imgSrc: v.imgSrc || null,
      imgHover: v.imgHover || null,
      color: v.color || null,
      gallery: Array.isArray(v.gallery) ? v.gallery : [],
    });
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!editing.title.trim()) {
      setError("Product title is required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        data: {
          title: editing.title.trim(),
          price: editing.price === "" ? null : Number(editing.price),
          oldPrice: editing.oldPrice === "" ? null : Number(editing.oldPrice),
          discountPercentage:
            editing.discountPercentage === "" ? null : Math.round(Number(editing.discountPercentage)),
          product_code: editing.product_code.trim() || null,
          weight: editing.weight.trim() || null,
          description: textToBlocks(editing.descriptionText),
          collection: editing.collectionDocId || null,
          isActive: Boolean(editing.isActive),
          isOnSale: Boolean(editing.isOnSale),
          hotSale: Boolean(editing.hotSale),
          publishedAt: editing.published ? new Date().toISOString() : null,
          size_stocks: entriesToSizeStocksObject(editing.sizeEntries),
          imgSrc: editing.imgSrc?.id || null,
          imgHover: editing.imgHover?.id || null,
          color: editing.color?.id || null,
          gallery: (editing.gallery || []).map((f) => f.id).filter(Boolean),
        },
      };

      const res = editing.documentId
        ? await adminFetch(`/api/admin/entities/products/${editing.documentId}?populate=*`, {
            method: "PUT",
            body: JSON.stringify(payload),
          })
        : await adminFetch("/api/admin/entities/products?populate=*", {
            method: "POST",
            body: JSON.stringify(payload),
          });

      await loadAll();
      if (editing.documentId) {
        setEditing(null);
        flash("Product updated");
      } else {
        openEdit(res.data);
        flash("Product created — you can now add variants");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (p) => {
    if (!confirm(`Delete "${p.title}" permanently?`)) return;
    try {
      await adminFetch(`/api/admin/entities/products/${p.documentId}`, {
        method: "DELETE",
      });
      setProducts((prev) => prev.filter((x) => x.documentId !== p.documentId));
      flash("Product deleted");
    } catch (err) {
      setError(err.message);
    }
  };

  const togglePublishProduct = async (p) => {
    const nextPub = p.publishedAt ? null : new Date().toISOString();
    try {
      await adminFetch(`/api/admin/entities/products/${p.documentId}`, {
        method: "PUT",
        body: JSON.stringify({ data: { publishedAt: nextPub } }),
      });
      await loadAll();
      flash(nextPub ? "Product published" : "Moved to draft");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveVariant = async (e) => {
    e.preventDefault();
    if (!variantEditing.title.trim()) {
      setError("Variant title is required.");
      return;
    }
    setVariantSaving(true);
    setError("");
    try {
      const payload = {
        data: {
          title: variantEditing.title.trim(),
          product_code: variantEditing.product_code.trim() || null,
          isActive: Boolean(variantEditing.isActive),
          isDefault: Boolean(variantEditing.isDefault),
          publishedAt: variantEditing.published ? new Date().toISOString() : null,
          size_stocks: entriesToSizeStocksObject(variantEditing.sizeEntries),
          product: variantEditing.productDocId,
          imgSrc: variantEditing.imgSrc?.id || null,
          imgHover: variantEditing.imgHover?.id || null,
          color: variantEditing.color?.id || null,
          gallery: (variantEditing.gallery || []).map((f) => f.id).filter(Boolean),
        },
      };

      if (variantEditing.documentId) {
        await adminFetch(`/api/admin/entities/product-variants/${variantEditing.documentId}?populate=*`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await adminFetch("/api/admin/entities/product-variants?populate=*", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      const fresh = await adminFetch(`/api/admin/entities/products/${variantEditing.productDocId}?${ADMIN_PRODUCT_POPULATE}`);
      setEditing((prev) =>
        prev ? { ...prev, variants: fresh.data?.product_variants || [] } : prev
      );
      setVariantEditing(null);
      await loadAll();
      flash("Variant saved");
    } catch (err) {
      setError(err.message);
    } finally {
      setVariantSaving(false);
    }
  };

  const handleDeleteVariant = async (v) => {
    if (!confirm(`Delete variant "${v.title}"?`)) return;
    try {
      await adminFetch(`/api/admin/entities/product-variants/${v.documentId}`, {
        method: "DELETE",
      });
      setEditing((prev) =>
        prev
          ? {
              ...prev,
              variants: (prev.variants || []).filter((x) => x.documentId !== v.documentId),
            }
          : prev
      );
      await loadAll();
      flash("Variant deleted");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Products & Variants</h1>
          <p className="text-sm text-gray-500">
            {filtered.length} shown of {products.length} products
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing(emptyProductForm())}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          New Product
        </button>
      </div>

      {toast && (
        <div className="fixed bottom-5 right-5 z-[10100] px-4 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-medium shadow-lg">
          {toast}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex justify-between items-center gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, code, collection..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-xl border border-gray-200 bg-white"
        >
          <option value="all">All Status</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
        <select
          value={collectionFilter}
          onChange={(e) => setCollectionFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-xl border border-gray-200 bg-white"
        >
          <option value="">All Collections</option>
          {collections.map((c) => (
            <option key={c.documentId} value={c.documentId}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Product Table */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-sm text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading products...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Collection</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4">Variants</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((p) => {
                  const thumb = p.imgSrc?.url || p.imgHover?.url || null;
                  const stk = totalStock(p.size_stocks);
                  return (
                    <tr key={p.documentId} className="hover:bg-gray-50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <div className="w-11 h-14 rounded-lg overflow-hidden bg-gray-100 border border-gray-200 shrink-0">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={p.title}
                                className="w-full h-full object-cover object-top"
                              />
                            ) : null}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 truncate max-w-[240px]">
                              {p.title}
                            </p>
                            <p className="text-[11px] text-gray-500 truncate">
                              {p.product_code || p.documentId}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-gray-600">
                        {p.collection?.name || "—"}
                      </td>
                      <td className="py-3 px-4 font-medium text-gray-900 whitespace-nowrap">
                        Rs. {Number(p.price || 0).toLocaleString()}
                        {p.oldPrice ? (
                          <span className="block text-[11px] text-gray-400 line-through">
                            Rs. {Number(p.oldPrice).toLocaleString()}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                            stk <= 0
                              ? "bg-red-50 text-red-700"
                              : stk <= 5
                              ? "bg-amber-50 text-amber-800"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {stk}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-gray-600">
                        {Array.isArray(p.product_variants) ? p.product_variants.length : 0}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => togglePublishProduct(p)}
                          className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${
                            p.publishedAt
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                          }`}
                        >
                          {p.publishedAt ? (
                            <>
                              <Eye className="w-3 h-3" /> Published
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3" /> Draft
                            </>
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => copyShareLink(p.documentId)}
                          className="p-2 rounded-lg text-gray-600 hover:bg-gray-200"
                          title="Copy share link (Instagram Story / Meta)"
                          aria-label="Copy product link"
                        >
                          <Link2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="p-2 rounded-lg text-gray-600 hover:bg-gray-200"
                          aria-label="Edit product"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p)}
                          className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                          aria-label="Delete product"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-gray-500">
                      No matching products.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Product Editor Modal */}
      {editing && (
        <div className="fixed inset-0 z-[10020] bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white w-full max-w-4xl max-h-[92vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">
                {editing.documentId ? "Edit Product" : "Create Product"}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-2 rounded-xl hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="flex-1 overflow-y-auto p-5 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="text-xs font-semibold text-gray-700 uppercase">Title *</label>
                  <input
                    required
                    type="text"
                    value={editing.title}
                    onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 uppercase">Price (NPR)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editing.price}
                    onChange={(e) => setEditing({ ...editing, price: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 uppercase">Old Price (NPR)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editing.oldPrice}
                    onChange={(e) => setEditing({ ...editing, oldPrice: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 uppercase">Discount %</label>
                  <input
                    type="number"
                    value={editing.discountPercentage}
                    onChange={(e) => setEditing({ ...editing, discountPercentage: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 uppercase">Collection</label>
                  <select
                    value={editing.collectionDocId}
                    onChange={(e) => setEditing({ ...editing, collectionDocId: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200 bg-white"
                  >
                    <option value="">None</option>
                    {collections.map((c) => (
                      <option key={c.documentId} value={c.documentId}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 uppercase">Product Code</label>
                  <input
                    type="text"
                    value={editing.product_code}
                    onChange={(e) => setEditing({ ...editing, product_code: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 uppercase">Weight (kg)</label>
                  <input
                    type="text"
                    value={editing.weight}
                    onChange={(e) => setEditing({ ...editing, weight: e.target.value })}
                    placeholder="e.g. 0.6"
                    className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200"
                  />
                </div>
                <div className="md:col-span-2 flex flex-wrap gap-5 pt-1">
                  {[
                    ["published", "Published (visible on store)"],
                    ["isActive", "Active"],
                    ["isOnSale", "On Sale"],
                    ["hotSale", "Hot Sale"],
                  ].map(([key, label]) => (
                    <label key={key} className="inline-flex items-center gap-2 text-sm text-gray-700">
                      <input
                        type="checkbox"
                        checked={Boolean(editing[key])}
                        onChange={(e) => setEditing({ ...editing, [key]: e.target.checked })}
                        className="rounded border-gray-300 text-red-700 focus:ring-red-500"
                      />
                      {label}
                    </label>
                  ))}
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs font-semibold text-gray-700 uppercase">
                    Description (one line per paragraph)
                  </label>
                  <textarea
                    rows={5}
                    value={editing.descriptionText}
                    onChange={(e) => setEditing({ ...editing, descriptionText: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
                <SizeStockEditor
                  value={editing.sizeEntries}
                  onChange={(sizeEntries) => setEditing({ ...editing, sizeEntries })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <MediaField
                  label="Main Image (imgSrc)"
                  value={editing.imgSrc}
                  onChange={(v) => setEditing({ ...editing, imgSrc: v })}
                />
                <MediaField
                  label="Hover Image (imgHover)"
                  value={editing.imgHover}
                  onChange={(v) => setEditing({ ...editing, imgHover: v })}
                />
                <MediaField
                  label="Color Swatch"
                  value={editing.color}
                  onChange={(v) => setEditing({ ...editing, color: v })}
                />
              </div>

              <MediaField
                label="Gallery Images"
                multiple
                value={editing.gallery}
                onChange={(v) => setEditing({ ...editing, gallery: v || [] })}
              />

              {/* Inline Variants Manager */}
              {editing.documentId && (
                <div className="pt-4 border-t border-gray-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                      <Layers className="w-4 h-4 text-red-700" />
                      Variants ({editing.variants?.length || 0})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setVariantEditing(emptyVariantForm(editing.documentId))}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Variant
                    </button>
                  </div>

                  {(editing.variants || []).length === 0 ? (
                    <p className="text-xs text-gray-500">No variants linked yet.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(editing.variants || []).map((v) => (
                        <div
                          key={v.documentId}
                          className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-200 bg-gray-50"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-10 h-12 rounded-lg overflow-hidden bg-gray-200 shrink-0">
                              {v.imgSrc?.url ? (
                                <img
                                  src={v.imgSrc.url}
                                  alt={v.title}
                                  className="w-full h-full object-cover object-top"
                                />
                              ) : null}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-gray-900 truncate">
                                {v.title}
                              </p>
                              <p className="text-[11px] text-gray-500">
                                Stock: {totalStock(v.size_stocks)} · {v.publishedAt ? "Published" : "Draft"}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => copyShareLink(editing.documentId, v.documentId)}
                              className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-700"
                              title="Copy variant link (Instagram Story / Meta)"
                              aria-label="Copy variant link"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditVariant(v, editing.documentId)}
                              className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-700"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteVariant(v)}
                              className="p-1.5 rounded-lg hover:bg-red-100 text-red-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="sticky bottom-0 bg-white pt-3 pb-1 border-t border-gray-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-medium text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {saving ? "Saving..." : "Save Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Variant Editor Modal */}
      {variantEditing && (
        <div className="fixed inset-0 z-[10040] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white w-full max-w-2xl max-h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">
                {variantEditing.documentId ? "Edit Variant" : "New Variant"}
              </h3>
              <button
                type="button"
                onClick={() => setVariantEditing(null)}
                className="p-2 rounded-xl hover:bg-gray-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveVariant} className="flex-1 overflow-y-auto p-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-gray-700 uppercase">Variant Title *</label>
                  <input
                    required
                    type="text"
                    value={variantEditing.title}
                    onChange={(e) => setVariantEditing({ ...variantEditing, title: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 uppercase">Variant Code</label>
                  <input
                    type="text"
                    value={variantEditing.product_code}
                    onChange={(e) =>
                      setVariantEditing({ ...variantEditing, product_code: e.target.value })
                    }
                    className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap gap-5">
                  {[
                    ["published", "Published"],
                    ["isActive", "Active"],
                    ["isDefault", "Default Variant"],
                  ].map(([key, label]) => (
                    <label key={key} className="inline-flex items-center gap-2 text-sm text-gray-700">
                      <input
                        type="checkbox"
                        checked={Boolean(variantEditing[key])}
                        onChange={(e) =>
                          setVariantEditing({ ...variantEditing, [key]: e.target.checked })
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
                <SizeStockEditor
                  value={variantEditing.sizeEntries}
                  onChange={(sizeEntries) =>
                    setVariantEditing({ ...variantEditing, sizeEntries })
                  }
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <MediaField
                  label="Main Image"
                  value={variantEditing.imgSrc}
                  onChange={(v) => setVariantEditing({ ...variantEditing, imgSrc: v })}
                />
                <MediaField
                  label="Hover Image"
                  value={variantEditing.imgHover}
                  onChange={(v) => setVariantEditing({ ...variantEditing, imgHover: v })}
                />
                <MediaField
                  label="Color Swatch"
                  value={variantEditing.color}
                  onChange={(v) => setVariantEditing({ ...variantEditing, color: v })}
                />
              </div>

              <MediaField
                label="Gallery"
                multiple
                value={variantEditing.gallery}
                onChange={(v) => setVariantEditing({ ...variantEditing, gallery: v || [] })}
              />

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setVariantEditing(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={variantSaving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-red-700 text-white text-sm font-semibold"
                >
                  {variantSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Save Variant
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
