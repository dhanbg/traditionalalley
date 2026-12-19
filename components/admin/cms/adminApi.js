export async function adminFetch(url, options = {}) {
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers || {}),
  };

  const res = await fetch(url, {
    ...options,
    headers,
    cache: "no-store",
  });

  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!res.ok) {
    const msg =
      json?.error?.message ||
      (typeof json?.error === "string" ? json.error : null) ||
      `Request failed (${res.status})`;
    throw new Error(msg);
  }

  return json;
}

export function blocksToText(input) {
  if (!input) return "";
  if (typeof input === "string") return input;
  if (Array.isArray(input)) {
    return input
      .map((block) => {
        if (typeof block === "string") return block;
        if (Array.isArray(block?.children)) {
          return block.children.map((c) => c?.text || "").join("");
        }
        return block?.text || "";
      })
      .join("\n");
  }
  if (typeof input === "object") {
    return input.value || input.text || input.description || JSON.stringify(input);
  }
  return "";
}

export function textToBlocks(text) {
  const clean = String(text || "").replace(/\r\n/g, "\n");
  if (!clean.trim()) return null;
  return clean.split("\n").map((line) => ({
    type: "paragraph",
    children: [{ type: "text", text: line }],
  }));
}

export function parseSizeStocksToEntries(raw) {
  if (!raw) return [];
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (Array.isArray(parsed)) {
    return parsed
      .filter((it) => it && typeof it === "object")
      .map((it) => ({
        size: String(it.size || "").trim(),
        qty: Number(it.quantity ?? it.qty ?? 0) || 0,
      }))
      .filter((e) => e.size);
  }
  if (parsed && typeof parsed === "object") {
    return Object.entries(parsed).map(([size, qty]) => ({
      size: String(size).trim(),
      qty: Number(qty) || 0,
    }));
  }
  return [];
}

export function entriesToSizeStocksObject(entries) {
  const out = {};
  for (const row of entries || []) {
    const key = String(row.size || "").trim();
    if (!key) continue;
    const n = Number(row.qty);
    out[key] = Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  }
  return out;
}

export function totalStock(raw) {
  return parseSizeStocksToEntries(raw).reduce((sum, e) => sum + (Number(e.qty) || 0), 0);
}

export function slugify(str) {
  return String(str || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function toDatetimeLocal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
