"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users,
  Radio,
  Search,
  RefreshCw,
  LogOut,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { adminFetch } from "@/components/admin/cms/adminApi";

function formatDevice(ua) {
  if (!ua) return "Unknown device";
  const s = String(ua);
  const os = /iPhone|iPad|iOS/i.test(s)
    ? "iOS"
    : /Android/i.test(s)
    ? "Android"
    : /Windows/i.test(s)
    ? "Windows"
    : /Mac OS X/i.test(s)
    ? "macOS"
    : /Linux/i.test(s)
    ? "Linux"
    : "Device";
  const browser = /Edg\//i.test(s)
    ? "Edge"
    : /Chrome\//i.test(s)
    ? "Chrome"
    : /Safari\//i.test(s)
    ? "Safari"
    : /Firefox\//i.test(s)
    ? "Firefox"
    : "Browser";
  return `${browser} · ${os}`;
}

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString();
}

export default function AdminUsersPage() {
  const [tab, setTab] = useState("sessions");
  const [data, setData] = useState({ counts: {}, sessions: [], users: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [toast, setToast] = useState("");

  const flash = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const json = await adminFetch("/api/admin/users");
      setData(json);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRevoke = async (sessionId, email) => {
    if (!confirm(`Log out active session for ${email}?`)) return;
    try {
      await adminFetch(`/api/admin/users?sessionId=${encodeURIComponent(sessionId)}`, {
        method: "DELETE",
      });
      await load();
      flash("Session revoked");
    } catch (e) {
      setError(e.message);
    }
  };

  const filteredSessions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data.sessions || []).filter((s) => {
      if (!q) return true;
      return `${s.email || ""} ${s.name || ""} ${s.ip_address || ""}`.toLowerCase().includes(q);
    });
  }, [data.sessions, query]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data.users || []).filter((u) => {
      if (sourceFilter !== "all" && u.source !== sourceFilter) return false;
      if (!q) return true;
      return `${u.email || ""} ${u.name || ""} ${u.providers || ""}`.toLowerCase().includes(q);
    });
  }, [data.users, query, sourceFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Users & Live Sessions</h1>
          <p className="text-sm text-gray-500">
            Powered by Neon Auth (`neon_auth.session` + `neon_auth.user`) with legacy account bridge
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-sm font-semibold text-gray-700"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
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

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-gray-500">Active Sessions</p>
            <p className="text-3xl font-bold text-emerald-700 mt-1">
              {data.counts?.activeSessions ?? "—"}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <Radio className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-gray-500">Neon Auth Users</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">
              {data.counts?.neonUsers ?? "—"}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-red-50 text-red-700 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-gray-500">Legacy (Not Yet Migrated)</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">
              {data.counts?.legacyOnly ?? "—"}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-gray-100 text-gray-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("sessions")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold border ${
              tab === "sessions"
                ? "bg-gray-900 text-white border-gray-900"
                : "bg-white text-gray-700 border-gray-200"
            }`}
          >
            Live Sessions ({filteredSessions.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("users")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold border ${
              tab === "users"
                ? "bg-gray-900 text-white border-gray-900"
                : "bg-white text-gray-700 border-gray-200"
            }`}
          >
            All Users ({filteredUsers.length})
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {tab === "users" && (
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="px-3 py-2 text-sm rounded-xl border border-gray-200 bg-white"
            >
              <option value="all">All Sources</option>
              <option value="neon_auth">Neon Auth</option>
              <option value="legacy">Legacy Only</option>
            </select>
          )}
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, IP..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-gray-200 bg-white"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-x-auto">
        {loading && (data.users || []).length === 0 ? (
          <div className="py-16 flex items-center justify-center gap-2 text-sm text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading Neon Auth data...
          </div>
        ) : tab === "sessions" ? (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Device</th>
                <th className="py-3 px-4">IP</th>
                <th className="py-3 px-4">Last Seen</th>
                <th className="py-3 px-4">Expires</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredSessions.map((s) => (
                <tr key={s.id} className="hover:bg-gray-50">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      {s.image ? (
                        <img src={s.image} alt="" className="w-8 h-8 rounded-full object-cover" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-600">
                          {(s.email || "?")[0].toUpperCase()}
                        </div>
                      )}
                      <div>
                        <p className="font-semibold text-gray-900">{s.name || s.email}</p>
                        <p className="text-xs text-gray-500">{s.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-gray-600">{formatDevice(s.user_agent)}</td>
                  <td className="py-3 px-4 text-xs text-gray-600 font-mono">{s.ip_address || "—"}</td>
                  <td className="py-3 px-4 text-xs text-gray-600">{formatDate(s.updated_at)}</td>
                  <td className="py-3 px-4 text-xs text-gray-600">{formatDate(s.expires_at)}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleRevoke(s.id, s.email)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Revoke
                    </button>
                  </td>
                </tr>
              ))}
              {filteredSessions.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-500">
                    No active Neon Auth sessions yet. Once users sign in after this deploy, they appear here in real time.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Provider</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Last Active</th>
                <th className="py-3 px-4">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredUsers.map((u) => (
                <tr key={`${u.source}-${u.id}`} className="hover:bg-gray-50">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      {u.image ? (
                        <img src={u.image} alt="" className="w-8 h-8 rounded-full object-cover" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-600">
                          {(u.email || "?")[0].toUpperCase()}
                        </div>
                      )}
                      <div>
                        <p className="font-semibold text-gray-900">{u.name || u.email}</p>
                        <p className="text-xs text-gray-500">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs font-medium text-gray-700 capitalize">
                    {u.providers}
                  </td>
                  <td className="py-3 px-4">
                    {u.source === "neon_auth" ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                        <CheckCircle2 className="w-3 h-3" /> Neon Auth
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800">
                        <Clock className="w-3 h-3" /> Legacy (auto-migrates on login)
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs text-gray-600">{formatDate(u.lastActive)}</td>
                  <td className="py-3 px-4 text-xs text-gray-600">{formatDate(u.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
