"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Package,
  FolderTree,
  Sparkles,
  Tag,
  ShoppingBag,
  ImageIcon,
  ArrowRight,
  Loader2,
  Database,
} from "lucide-react";
import { adminFetch } from "@/components/admin/cms/adminApi";

export default function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminFetch("/api/admin/summary")
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const s = data?.stats || {};

  const cards = [
    {
      label: "Products",
      value: s.products_published ?? "—",
      sub: `${s.products_total ?? 0} total · ${s.variants_total ?? 0} variants`,
      href: "/admin/products",
      icon: Package,
    },
    {
      label: "Collections & Categories",
      value: s.collections_total ?? "—",
      sub: `${s.categories_total ?? 0} categories`,
      href: "/admin/collections",
      icon: FolderTree,
    },
    {
      label: "New Arrivals Sets",
      value: s.top_picks_total ?? "—",
      sub: "Home page top-picks",
      href: "/admin/top-picks",
      icon: Sparkles,
    },
    {
      label: "Active Coupons & Offers",
      value: s.coupons_active ?? "—",
      sub: `${s.offers_active ?? 0} active offers`,
      href: "/admin/marketing",
      icon: Tag,
    },
    {
      label: "Orders / User Bags",
      value: s.orders_total ?? "—",
      sub: `${s.shipping_rates_total ?? 0} shipping zones`,
      href: "/admin/orders",
      icon: ShoppingBag,
    },
    {
      label: "R2 Media Files",
      value: s.media_total ?? "—",
      sub: "Stored in Cloudflare R2",
      href: "/admin/media",
      icon: ImageIcon,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Store Admin</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Direct PostgreSQL (Neon) + Cloudflare R2 management — no Strapi needed.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          <Database className="w-3.5 h-3.5" />
          <span>Backend: drizzle-neon</span>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-gray-500 py-12">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading live stats from Neon...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.href}
                href={card.href}
                className="group bg-white rounded-2xl border border-gray-200 p-5 hover:border-red-300 hover:shadow-sm transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      {card.label}
                    </p>
                    <p className="text-3xl font-bold text-gray-900 mt-1">
                      {card.value}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">{card.sub}</p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-red-50 text-red-700 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center gap-1 text-xs font-semibold text-red-700 group-hover:translate-x-0.5 transition-transform">
                  <span>Open manager</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
