"use client";

import { useCallback, useEffect, useState } from "react";
import { Upload, Search, X, Check, Loader2 } from "lucide-react";
import { adminFetch } from "./adminApi";

export default function MediaPickerModal({
  open,
  multiple = false,
  initialSelected = [],
  onClose,
  onSelect,
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [error, setError] = useState("");
  const [selectedMap, setSelectedMap] = useState(() => new Map());

  useEffect(() => {
    if (!open) return;
    const map = new Map();
    for (const f of initialSelected || []) {
      if (f?.id) map.set(f.id, f);
    }
    setSelectedMap(map);
  }, [open, initialSelected]);

  const loadMedia = useCallback(async (q = "", p = 1) => {
    setLoading(true);
    setError("");
    try {
      const json = await adminFetch(
        `/api/admin/media?q=${encodeURIComponent(q)}&page=${p}&pageSize=30`
      );
      setItems(json.data || []);
      setPage(json.meta?.pagination?.page || p);
      setPageCount(json.meta?.pagination?.pageCount || 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      loadMedia(query, 1);
    }, 200);
    return () => clearTimeout(timer);
  }, [open, query, loadMedia]);

  const handleUpload = async (e) => {
    const fileList = Array.from(e.target.files || []);
    if (fileList.length === 0) return;
    setUploading(true);
    setError("");
    try {
      const fd = new FormData();
      for (const f of fileList) fd.append("files", f);
      const json = await adminFetch("/api/admin/media", { method: "POST", body: fd });
      const created = json.data || [];
      setItems((prev) => [...created, ...prev]);
      setSelectedMap((prev) => {
        const next = multiple ? new Map(prev) : new Map();
        for (const f of created) {
          next.set(f.id, f);
          if (!multiple) break;
        }
        return next;
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const toggleItem = (item) => {
    setSelectedMap((prev) => {
      if (!multiple) {
        if (prev.has(item.id)) return new Map();
        return new Map([[item.id, item]]);
      }
      const next = new Map(prev);
      if (next.has(item.id)) next.delete(item.id);
      else next.set(item.id, item);
      return next;
    });
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[10050] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-4xl max-h-[88vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-gray-900">
              R2 Media Library {multiple ? "(Multi-Select)" : "(Single)"}
            </h3>
            <p className="text-xs text-gray-500">
              Upload straight to Cloudflare R2 or select existing files
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-gray-500 hover:bg-gray-100"
            aria-label="Close media library"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-gray-100 flex flex-wrap items-center gap-3 bg-gray-50">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search filename or URL..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-900 text-white text-sm font-medium cursor-pointer hover:bg-gray-800 transition-colors">
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            <span>{uploading ? "Uploading..." : "Upload to R2"}</span>
            <input
              type="file"
              accept="image/*,video/*,.glb"
              multiple={multiple}
              onChange={handleUpload}
              className="hidden"
              disabled={uploading}
            />
          </label>
        </div>

        {error && (
          <div className="mx-5 mt-3 px-3 py-2 rounded-xl bg-red-50 text-red-700 text-xs border border-red-200">
            {error}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5">
          {loading && items.length === 0 ? (
            <div className="flex items-center justify-center py-16 text-gray-500 text-sm gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading media from Neon...
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-16 text-gray-500 text-sm">
              No files found. Upload images to R2 above.
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {items.map((item) => {
                const isSelected = selectedMap.has(item.id);
                const isImage = (item.mime || "").startsWith("image/");
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleItem(item)}
                    className={`group relative rounded-xl overflow-hidden border text-left transition-all ${
                      isSelected
                        ? "border-red-600 ring-2 ring-red-500/40 shadow-sm"
                        : "border-gray-200 hover:border-gray-400"
                    }`}
                  >
                    <div className="aspect-square bg-gray-100 flex items-center justify-center overflow-hidden">
                      {isImage ? (
                        <img
                          src={item.url}
                          alt={item.name || "Media"}
                          className="w-full h-full object-cover object-top"
                          loading="lazy"
                        />
                      ) : (
                        <span className="text-[11px] font-semibold uppercase text-gray-600 px-2 text-center">
                          {(item.ext || "file").replace(".", "")}
                        </span>
                      )}
                    </div>
                    {isSelected && (
                      <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                    )}
                    <div className="px-2 py-1.5 bg-white">
                      <p className="text-[11px] text-gray-700 truncate font-medium">
                        {item.name || item.hash}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-gray-200 flex items-center justify-between gap-3 bg-gray-50">
          <div className="flex items-center gap-2 text-xs text-gray-600">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => loadMedia(query, page - 1)}
              className="px-2.5 py-1 rounded-lg border border-gray-200 bg-white disabled:opacity-40"
            >
              Prev
            </button>
            <span>
              Page {page} / {pageCount}
            </span>
            <button
              type="button"
              disabled={page >= pageCount || loading}
              onClick={() => loadMedia(query, page + 1)}
              className="px-2.5 py-1 rounded-lg border border-gray-200 bg-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const picked = Array.from(selectedMap.values());
                onSelect(multiple ? picked : picked[0] || null);
                onClose();
              }}
              className="px-4 py-2 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800"
            >
              Use Selected ({selectedMap.size})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
