"use client";

import { Plus, Trash2 } from "lucide-react";

const PRESET_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "Free Size"];

export default function SizeStockEditor({ value = [], onChange }) {
  const entries = Array.isArray(value) ? value : [];

  const updateRow = (idx, patch) => {
    const next = entries.map((r, i) => (i === idx ? { ...r, ...patch } : r));
    onChange(next);
  };

  const addRow = (sizeName = "") => {
    if (sizeName && entries.some((e) => e.size.toLowerCase() === sizeName.toLowerCase())) {
      return;
    }
    onChange([...entries, { size: sizeName, qty: 0 }]);
  };

  const removeRow = (idx) => {
    const next = [...entries];
    next.splice(idx, 1);
    onChange(next);
  };

  const total = entries.reduce((sum, r) => sum + (Number(r.qty) || 0), 0);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
          Size Stocks
        </label>
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
          Total: {total}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PRESET_SIZES.map((sz) => {
          const exists = entries.some((e) => e.size.toLowerCase() === sz.toLowerCase());
          return (
            <button
              key={sz}
              type="button"
              disabled={exists}
              onClick={() => addRow(sz)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-gray-200 bg-white hover:bg-gray-100 disabled:opacity-40 disabled:cursor-default"
            >
              + {sz}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => addRow("")}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-gray-900 text-white hover:bg-gray-800"
        >
          <Plus className="w-3 h-3" /> Custom
        </button>
      </div>

      {entries.length === 0 ? (
        <p className="text-xs text-gray-500 py-2">No sizes added yet.</p>
      ) : (
        <div className="space-y-1.5">
          {entries.map((row, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={row.size}
                onChange={(e) => updateRow(idx, { size: e.target.value })}
                placeholder="Size (e.g. M)"
                className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500"
              />
              <input
                type="number"
                min="0"
                value={row.qty}
                onChange={(e) => updateRow(idx, { qty: e.target.value === "" ? "" : Math.max(0, Number(e.target.value)) })}
                placeholder="Qty"
                className="w-24 px-3 py-1.5 text-sm rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500"
              />
              <button
                type="button"
                onClick={() => removeRow(idx)}
                className="p-2 rounded-lg text-gray-400 hover:text-red-700 hover:bg-red-50"
                aria-label="Remove size"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
