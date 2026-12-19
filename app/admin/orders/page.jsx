"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, Edit3, X, Loader2, Save, ExternalLink } from "lucide-react";
import { adminFetch } from "@/components/admin/cms/adminApi";

const RATE_FIELDS = [
  "from_0_to_0_5",
  "from_0_5_to_1",
  "from_1_to_1_5",
  "from_1_5_to_2",
  "from_2_to_2_5",
  "from_2_5_to_3",
  "from_3_to_3_5",
  "from_3_5_to_4",
  "from_4_to_4_5",
  "from_4_5_to_5",
  "from_5_to_5_5",
  "from_5_5_to_6",
  "from_6_to_6_5",
  "from_6_5_to_7",
  "from_7_to_7_5",
  "from_7_5_to_8",
  "from_8_to_8_5",
  "from_8_5_to_9",
  "from_9_to_9_5",
  "from_9_5_to_10",
  "from_10_to_20",
  "from_20_to_30",
  "from_30_to_50",
  "from_50_to_100",
];

export default function AdminOrdersShippingPage() {
  const [tab, setTab] = useState("orders");
  const [bags, setBags] = useState([]);
  const [rates, setRates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [search, setSearch] = useState("");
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
      const [bRes, rRes] = await Promise.all([
        adminFetch("/api/admin/entities/user-bags?populate=user_datum&pagination[pageSize]=200&sort=updatedAt:desc"),
        adminFetch("/api/admin/entities/shipping-rates?pagination[pageSize]=300&sort=country_name:asc"),
      ]);
      setBags(bRes.data || []);
      setRates(rRes.data || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredBags = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bags.filter((b) => {
      if (!q) return true;
      const hay = `${b.Name || ""} ${b.documentId || ""} ${b.user_datum?.email || ""} ${JSON.stringify(b.user_orders || "")} ${JSON.stringify(b.cod || "")}`.toLowerCase();
      return hay.includes(q);
    });
  }, [bags, search]);

  const filteredRates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rates.filter((r) => {
      if (!q) return true;
      return `${r.country_name || ""} ${r.country_code || ""} ${r.service_type || ""}`.toLowerCase().includes(q);
    });
  }, [rates, search]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (editing.kind === "bag") {
        let parsedTracking = null;
        if (editing.trackingInfoText.trim()) {
          parsedTracking = JSON.parse(editing.trackingInfoText);
        }
        await adminFetch(`/api/admin/entities/user-bags/${editing.documentId}`, {
          method: "PUT",
          body: JSON.stringify({
            data: {
              Name: editing.Name.trim() || null,
              order_tracking: editing.order_tracking.trim() || null,
              trackingInfo: parsedTracking,
            },
          }),
        });
      } else {
        const data = {
          country_name: editing.country_name.trim(),
          country_code: editing.country_code.trim(),
          service_type: editing.service_type.trim() || null,
          weight_limit: editing.weight_limit === "" ? null : Number(editing.weight_limit),
        };
        for (const f of RATE_FIELDS) {
          data[f] = editing[f] === "" ? null : Number(editing[f]);
        }
        await adminFetch(`/api/admin/entities/shipping-rates/${editing.documentId}`, {
          method: "PUT",
          body: JSON.stringify({ data }),
        });
      }
      setEditing(null);
      await loadAll();
      flash("Saved");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Orders & Shipping Rates</h1>
          <p className="text-sm text-gray-500">
            Quick raw records editor — use full Order Management for invoices & NCM
          </p>
        </div>
        <Link
          href="/dashboard/orders"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold"
        >
          <span>Full Order Dashboard</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      {toast && <div className="fixed bottom-5 right-5 z-[10100] px-4 py-2.5 rounded-xl bg-gray-900 text-white text-sm shadow-lg">{toast}</div>}
      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {[
            ["orders", `Orders / Bags (${bags.length})`],
            ["rates", `Shipping Rates (${rates.length})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold border ${
                tab === key ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-700 border-gray-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tab === "orders" ? "Search customer, email, txn..." : "Search country..."}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-gray-200 bg-white"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading...
        </div>
      ) : tab === "orders" ? (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="py-3 px-4">Customer / Bag</th>
                <th className="py-3 px-4">Payments</th>
                <th className="py-3 px-4">COD</th>
                <th className="py-3 px-4">Tracking</th>
                <th className="py-3 px-4 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredBags.slice(0, 100).map((b) => {
                const payCount = Array.isArray(b.user_orders?.payments) ? b.user_orders.payments.length : 0;
                const codCount = Array.isArray(b.cod) ? b.cod.length : 0;
                return (
                  <tr key={b.documentId} className="hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-gray-900">{b.Name || "Customer"}</p>
                      <p className="text-xs text-gray-500">{b.user_datum?.email || b.documentId}</p>
                    </td>
                    <td className="py-3 px-4 text-gray-600">{payCount}</td>
                    <td className="py-3 px-4 text-gray-600">{codCount}</td>
                    <td className="py-3 px-4 text-xs text-gray-600">{b.order_tracking || "—"}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            kind: "bag",
                            documentId: b.documentId,
                            Name: b.Name || "",
                            order_tracking: b.order_tracking || "",
                            trackingInfoText: b.trackingInfo ? JSON.stringify(b.trackingInfo, null, 2) : "",
                            paymentsPreview: JSON.stringify({ user_orders: b.user_orders, cod: b.cod }, null, 2),
                          })
                        }
                        className="p-2 rounded-lg hover:bg-gray-200"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="py-3 px-4">Country</th>
                <th className="py-3 px-4">Service</th>
                <th className="py-3 px-4">0–0.5 kg</th>
                <th className="py-3 px-4">0.5–1 kg</th>
                <th className="py-3 px-4">1–1.5 kg</th>
                <th className="py-3 px-4 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredRates.map((r) => (
                <tr key={r.documentId} className="hover:bg-gray-50">
                  <td className="py-3 px-4 font-semibold text-gray-900">
                    {r.country_name} <span className="text-xs text-gray-500">({r.country_code})</span>
                  </td>
                  <td className="py-3 px-4 text-gray-600">{r.service_type || "—"}</td>
                  <td className="py-3 px-4">{r.from_0_to_0_5 ?? "—"}</td>
                  <td className="py-3 px-4">{r.from_0_5_to_1 ?? "—"}</td>
                  <td className="py-3 px-4">{r.from_1_to_1_5 ?? "—"}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        const obj = {
                          kind: "rate",
                          documentId: r.documentId,
                          country_name: r.country_name || "",
                          country_code: r.country_code || "",
                          service_type: r.service_type || "",
                          weight_limit: r.weight_limit ?? "",
                        };
                        for (const f of RATE_FIELDS) obj[f] = r[f] ?? "";
                        setEditing(obj);
                      }}
                      className="p-2 rounded-lg hover:bg-gray-200"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-[10020] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">
                {editing.kind === "bag" ? `Edit Bag (${editing.documentId})` : `Edit Shipping Rate (${editing.country_name})`}
              </h2>
              <button type="button" onClick={() => setEditing(null)} className="p-1.5 rounded-lg hover:bg-gray-100"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
              {editing.kind === "bag" ? (
                <>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Customer Name</label>
                    <input type="text" value={editing.Name} onChange={(e) => setEditing({ ...editing, Name: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Order Tracking Code</label>
                    <input type="text" value={editing.order_tracking} onChange={(e) => setEditing({ ...editing, order_tracking: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">trackingInfo (JSON)</label>
                    <textarea rows={4} value={editing.trackingInfoText} onChange={(e) => setEditing({ ...editing, trackingInfoText: e.target.value })} className="mt-1 w-full px-3 py-2 text-xs font-mono rounded-xl border border-gray-200" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 uppercase">Payments & COD (Read-only)</label>
                    <pre className="mt-1 p-3 rounded-xl bg-gray-50 border border-gray-200 text-[11px] overflow-x-auto max-h-56">
                      {editing.paymentsPreview}
                    </pre>
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="col-span-2">
                      <label className="text-xs font-semibold text-gray-700 uppercase">Country</label>
                      <input type="text" value={editing.country_name} onChange={(e) => setEditing({ ...editing, country_name: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-700 uppercase">Code</label>
                      <input type="text" value={editing.country_code} onChange={(e) => setEditing({ ...editing, country_code: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-700 uppercase">Service</label>
                      <input type="text" value={editing.service_type} onChange={(e) => setEditing({ ...editing, service_type: e.target.value })} className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-gray-200" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {RATE_FIELDS.map((f) => (
                      <div key={f}>
                        <label className="text-[11px] font-semibold text-gray-600">{f.replace("from_", "").replace(/_to_/g, "–").replace(/_/g, ".")}</label>
                        <input
                          type="number"
                          step="0.01"
                          value={editing[f]}
                          onChange={(e) => setEditing({ ...editing, [f]: e.target.value })}
                          className="mt-1 w-full px-2.5 py-1.5 text-sm rounded-lg border border-gray-200"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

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
