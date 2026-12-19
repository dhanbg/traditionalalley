"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Edit3, Trash2, X, Loader2, Save } from "lucide-react";
import { adminFetch, slugify } from "@/components/admin/cms/adminApi";
import MediaField from "@/components/admin/cms/MediaField";

export default function AdminCollectionsPage() {
  const [tab, setTab] = useState("collections");
  const [collections, setCollections] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const flash = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [cRes, catRes] = await Promise.all([
        adminFetch("/api/admin/entities/collections?populate=*&pagination[pageSize]=200&sort=name:asc"),
        adminFetch("/api/admin/entities/categories?populate=*&pagination[pageSize]=200&sort=title:asc"),
      ]);
      setCollections(cRes.data || []);
      setCategories(catRes.data || []);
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
      if (editing.kind === "collection") {
        const payload = {
          data: {
            name: editing.name.trim(),
            slug: editing.slug.trim() || slugify(editing.name),
            category: editing.categoryDocId || null,
            image: editing.image?.id || null,
            publishedAt: editing.published ? new Date().toISOString() : null,
          },
        };
        if (editing.documentId) {
          await adminFetch(`/api/admin/entities/collections/${editing.documentId}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          });
        } else {
          await adminFetch("/api/admin/entities/collections", {
            method: "POST",
            body: JSON.stringify(payload),
          });
        }
      } else {
        const payload = {
          data: {
            title: editing.title.trim(),
            alt: editing.alt.trim() || null,
            imgWidth: editing.imgWidth === "" ? null : Number(editing.imgWidth),
            imgHeight: editing.imgHeight === "" ? null : Number(editing.imgHeight),
            delay: editing.delay.trim() || null,
            imgSrc: (editing.imgSrc || []).map((f) => f.id).filter(Boolean),
            publishedAt: editing.published ? new Date().toISOString() : null,
          },
        };
        if (editing.documentId) {
          await adminFetch(`/api/admin/entities/categories/${editing.documentId}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          });
        } else {
          await adminFetch("/api/admin/entities/categories", {
            method: "POST",
            body: JSON.stringify(payload),
          });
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
    const label = kind === "collections" ? item.name : item.title;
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
          <h1 className="text-2xl font-bold text-gray-900">Collections & Categories</h1>
          <p className="text-sm text-gray-500">
            Organize storefront navigation and collection images
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing(
              tab === "collections"
                ? { kind: "collection", documentId: null, name: "", slug: "", categoryDocId: "", image: null, published: true }
                : { kind: "category", documentId: null, title: "", alt: "", imgWidth: "", imgHeight: "", delay: "", imgSrc: [], published: true }
            )
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold"
        >
          <Plus className="w-4 h-4" />
          New {tab === "collections" ? "Collection" : "Category"}
        </button>
      </div>

      {toast && (
        <div className="fixed bottom-5 right-5 z-[10100] px-4 py-2.5 rounded-xl bg-gray-900 text-white text-sm shadow-lg">
          {toast}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="flex gap-2">
        {["collections", "categories"].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold capitalize border ${
              tab === t
                ? "bg-gray-900 text-white border-gray-900"
                : "bg-white text-gray-700 border-gray-200"
            }`}
          >
            {t} ({t === "collections" ? collections.length : categories.length})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading...
        </div>
      ) : tab === "collections" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {collections.map((c) => (
            <div key={c.documentId} className="bg-white rounded-2xl border border-gray-200 p-4 flex gap-3 items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 h-14 rounded-xl bg-gray-100 overflow-hidden shrink-0 border border-gray-200">
                  {c.image?.url ? <img src={c.image.url} alt={c.name} className="w-full h-full object-cover" /> : null}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900 truncate">{c.name}</p>
                  <p className="text-xs text-gray-500 truncate">/{c.slug} · {c.category?.title || "Uncategorized"}</p>
                  <span className={`inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${c.publishedAt ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"}`}>
                    {c.publishedAt ? "Published" : "Draft"}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditing({ kind: "collection", documentId: c.documentId, name: c.name || "", slug: c.slug || "", categoryDocId: c.category?.documentId || "", image: c.image || null, published: Boolean(c.publishedAt) })}
                  className="p-2 rounded-lg hover:bg-gray-100"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => handleDelete("collections", c)} className="p-2 rounded-lg hover:bg-red-50 text-red-700">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat) => (
            <div key={cat.documentId} className="bg-white rounded-2xl border border-gray-200 p-4 flex gap-3 items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 h-14 rounded-xl bg-gray-100 overflow-hidden shrink-0 border border-gray-200">
                  {cat.imgSrc?.[0]?.url ? <img src={cat.imgSrc[0].url} alt={cat.title} className="w-full h-full object-cover" /> : null}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900 truncate">{cat.title}</p>
                  <p className="text-xs text-gray-500 truncate">{cat.collections?.length || 0} collections</p>
                  <span className={`inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${cat.publishedAt ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"}`}>
                    {cat.publishedAt ? "Published" : "Draft"}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditing({ kind: "category", documentId: cat.documentId, title: cat.title || "", alt: cat.alt || "", imgWidth: cat.imgWidth ?? "", imgHeight: cat.imgHeight ?? "", delay: cat.delay || "", imgSrc: Array.isArray(cat.imgSrc) ? cat.imgSrc : [], published: Boolean(cat.publishedAt) })}
                  className="p-2 rounded-lg hover:bg-gray-100"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => handleDelete("categories", cat)} className="p-2 rounded-lg hover:bg-red-50 text-red-700">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-[10020] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">
                {editing.documentId ? "Edit" : "New"} {editing.kind === "collection" ? "Collection" : "Category"}
              </h2>
              <button type="button" onClick={() => setEditing(null)} className="p-1.5 rounded-lg hover:bg-gray-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
              {editing.kind === "collection" ? (
                <>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Name *</label>
                    <input
                      required
                      type="text"
                      value={editing.name}
                      onChange={(e) => setEditing({ ...editing, name: e.target.value, slug: editing.documentId ? editing.slug : slugify(e.target.value) })}
                      className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Slug *</label>
                    <input
                      required
                      type="text"
                      value={editing.slug}
                      onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Category</label>
                    <select
                      value={editing.categoryDocId}
                      onChange={(e) => setEditing({ ...editing, categoryDocId: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200 bg-white"
                    >
                      <option value="">None</option>
                      {categories.map((cat) => (
                        <option key={cat.documentId} value={cat.documentId}>{cat.title}</option>
                      ))}
                    </select>
                  </div>
                  <MediaField label="Collection Image" value={editing.image} onChange={(v) => setEditing({ ...editing, image: v })} />
                </>
              ) : (
                <>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Title *</label>
                    <input
                      required
                      type="text"
                      value={editing.title}
                      onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Alt Text</label>
                    <input type="text" value={editing.alt} onChange={(e) => setEditing({ ...editing, alt: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-gray-700 uppercase">Width</label>
                      <input type="number" value={editing.imgWidth} onChange={(e) => setEditing({ ...editing, imgWidth: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-700 uppercase">Height</label>
                      <input type="number" value={editing.imgHeight} onChange={(e) => setEditing({ ...editing, imgHeight: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-700 uppercase">Delay</label>
                      <input type="text" value={editing.delay} onChange={(e) => setEditing({ ...editing, delay: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                    </div>
                  </div>
                  <MediaField label="Category Images" multiple value={editing.imgSrc} onChange={(v) => setEditing({ ...editing, imgSrc: v || [] })} />
                </>
              )}

              <label className="inline-flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={editing.published} onChange={(e) => setEditing({ ...editing, published: e.target.checked })} />
                Published
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-200">
                <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl border border-gray-200 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-red-700 text-white text-sm font-semibold">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
