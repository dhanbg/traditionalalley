"use client";

import { useState } from "react";
import { ImagePlus, X, ArrowLeft, ArrowRight } from "lucide-react";
import MediaPickerModal from "./MediaPickerModal";

export default function MediaField({
  label,
  value,
  onChange,
  multiple = false,
  helper,
}) {
  const [pickerOpen, setPickerOpen] = useState(false);

  const items = multiple
    ? Array.isArray(value)
      ? value.filter(Boolean)
      : []
    : value
    ? [value]
    : [];

  const removeAt = (idx) => {
    if (!multiple) {
      onChange(null);
      return;
    }
    const next = [...items];
    next.splice(idx, 1);
    onChange(next);
  };

  const move = (idx, dir) => {
    if (!multiple) return;
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [el] = next.splice(idx, 1);
    next.splice(target, 0, el);
    onChange(next);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
          {label}
        </label>
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-medium text-gray-800 transition-colors"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span>{items.length ? (multiple ? "Add / Change" : "Replace") : "Choose / Upload"}</span>
        </button>
      </div>
      {helper && <p className="text-[11px] text-gray-500">{helper}</p>}

      {items.length === 0 ? (
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="w-full py-4 border border-dashed border-gray-300 rounded-xl bg-gray-50 hover:bg-gray-100 text-xs text-gray-500 transition-colors"
        >
          No media selected — click to upload to R2 or pick from library
        </button>
      ) : (
        <div className={`grid gap-2 ${multiple ? "grid-cols-3 sm:grid-cols-4" : "grid-cols-1 max-w-[140px]"}`}>
          {items.map((file, idx) => (
            <div
              key={`${file.id || idx}-${idx}`}
              className="relative group rounded-xl overflow-hidden border border-gray-200 bg-gray-100"
            >
              <div className="aspect-square">
                {file.url && (!file.mime || file.mime.startsWith("image/")) ? (
                  <img
                    src={file.url}
                    alt={file.name || label}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[11px] text-gray-600 font-semibold px-2 text-center">
                    {file.name || "File"}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeAt(idx)}
                className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-red-700"
                aria-label="Remove media"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              {multiple && items.length > 1 && (
                <div className="absolute bottom-1 inset-x-1 flex justify-between opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    className="w-6 h-6 rounded-full bg-white/90 text-gray-800 flex items-center justify-center disabled:opacity-30 shadow"
                    aria-label="Move left"
                  >
                    <ArrowLeft className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => move(idx, 1)}
                    className="w-6 h-6 rounded-full bg-white/90 text-gray-800 flex items-center justify-center disabled:opacity-30 shadow"
                    aria-label="Move right"
                  >
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <MediaPickerModal
        open={pickerOpen}
        multiple={multiple}
        initialSelected={items}
        onClose={() => setPickerOpen(false)}
        onSelect={(picked) => onChange(picked)}
      />
    </div>
  );
}
