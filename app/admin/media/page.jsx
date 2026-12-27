"use client";

import { useCallback, useEffect, useState } from "react";
import { Upload, Search, Trash2, Copy, Check, Loader2, Pencil, X, Save } from "lucide-react";
import { adminFetch } from "@/components/admin/cms/adminApi";

export default function AdminMediaPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadMedia = useCallback(async (q = "", p = 1) => {
    setLoading(true);
    setError("");
    try {
      const json = await adminFetch(`/api/admin/media?q=${encodeURIComponent(q)}&page=${p}&pageSize=36`);
      setItems(json.data || []);
      setPage(json.meta?.pagination?.page || p);
      setPageCount(json.meta?.pagination?.pageCount || 1);
      setTotal(json.meta?.pagination?.total || 0);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => loadMedia(query, 1), 200);
    return () => clearTimeout(t);
  }, [query, loadMedia]);

  const handleUpload = async (e) => {
    const list = Array.from(e.target.files || []);
    if (!list.length) return;
    setUploading(true);
    setError("");
    try {
      const fd = new FormData();
      for (const f of list) fd.append("files", f);
      await adminFetch("/api/admin/media", { method: "POST", body: fd });
      await loadMedia(query, 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleDelete = async (item) => {
    if (!confirm(`Delete "${item.name}" from R2 & database?`)) return;
    try {
      await adminFetch(`/api/admin/media?id=${item.id}`, { method: "DELETE" });
      await loadMedia(query, page);
    } catch (err) {
      setError(err.message);
    }
  };

  const copyUrl = async (item) => {
    await navigator.clipboard.writeText(item.url);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const openEdit = (item) => {
    setEditing({
      id: item.id,
      url: item.url,
      name: item.name || "",
      alternativeText: item.alternativeText || "",
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) {
      setError("Filename cannot be empty.");
      return;
    }
    setSavingEdit(true);
    setError("");
    try {
      const json = await adminFetch("/api/admin/media", {
        method: "PATCH",
        body: JSON.stringify({
          id: editing.id,
          name: editing.name.trim(),
          alternativeText: editing.alternativeText.trim(),
        }),
      });
      const updated = json.data;
      setItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setEditing(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">R2 Media Library</h1>
          <p className="text-sm text-gray-500">{total} files in Neon + Cloudflare R2</p>
        </div>
        <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold cursor-pointer">
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          <span>{uploading ? "Uploading to R2..." : "Upload Files"}</span>
          <input
            type="file"
            accept="image/*,video/*,.glb"
            multiple
            disabled={uploading}
            onChange={handleUpload}
            className="hidden"
          />
        </label>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search filename, URL, mime..."
          className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-gray-200 bg-white"
        />
      </div>

      {loading && items.length === 0 ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading media...
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {items.map((item) => {
            const isImg = (item.mime || "").startsWith("image/");
            return (
              <div key={item.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col">
                <a href={item.url} target="_blank" rel="noreferrer" className="aspect-square bg-gray-100 overflow-hidden flex items-center justify-center">
                  {isImg ? (
                    <img src={item.url} alt={item.name} className="w-full h-full object-cover object-top" loading="lazy" />
                  ) : (
                    <span className="text-xs font-semibold uppercase text-gray-600">{(item.ext || "file").replace(".", "")}</span>
                  )}
                </a>
                <div className="p-2 flex flex-col gap-1.5 flex-1 justify-between">
                  <div>
                    <p className="text-[11px] font-medium text-gray-900 truncate" title={item.name}>
                      {item.name}
                    </p>
                    {item.alternativeText ? (
                      <p className="text-[10px] text-emerald-700 truncate" title={item.alternativeText}>
                        Label: {item.alternativeText}
                      </p>
                    ) : null}
                    <p className="text-[10px] text-gray-500">{item.size ? `${item.size} KB` : ""}</p>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => copyUrl(item)}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-[10px] font-semibold text-gray-700"
                    >
                      {copiedId === item.id ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                      {copiedId === item.id ? "Copied" : "Copy"}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-700"
                      aria-label="Edit media label"
                      title="Edit filename / swatch label"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-red-700"
                      aria-label="Delete file"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between pt-2 text-xs text-gray-600">
        <span>Page {page} of {pageCount}</span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1} onClick={() => loadMedia(query, page - 1)} className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white disabled:opacity-40">Prev</button>
          <button type="button" disabled={page >= pageCount} onClick={() => loadMedia(query, page + 1)} className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white disabled:opacity-40">Next</button>
        </div>
      </div>

      {editing && (
        <div className="fixed inset-0 z-[10040] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">Edit Media Details</h2>
              <button type="button" onClick={() => setEditing(null)} className="p-1.5 rounded-lg hover:bg-gray-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              <div>
                <label className="text-xs font-semibold text-gray-700 uppercase">Filename</label>
                <input
                  required
                  type="text"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 uppercase">Alt / Swatch Label</label>
                <input
                  type="text"
                  value={editing.alternativeText}
                  onChange={(e) => setEditing({ ...editing, alternativeText: e.target.value })}
                  placeholder="e.g. Light Blue"
                  className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500"
                />
                <p className="mt-1 text-[11px] text-gray-500">
                  Used as the storefront color swatch pill label without changing the R2 file URL.
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl border border-gray-200 text-sm">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {savingEdit ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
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
