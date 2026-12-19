"use client";

import "../globals.css";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Sparkles,
  Tag,
  ShoppingBag,
  ImageIcon,
  Users,
  BarChart3,
  ExternalLink,
  Menu,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/products", label: "Products & Variants", icon: Package },
  { href: "/admin/collections", label: "Collections & Categories", icon: FolderTree },
  { href: "/admin/top-picks", label: "New Arrivals", icon: Sparkles },
  { href: "/admin/marketing", label: "Coupons & Offers", icon: Tag },
  { href: "/admin/orders", label: "Orders & Shipping", icon: ShoppingBag },
  { href: "/admin/users", label: "Users & Sessions", icon: Users },
  { href: "/admin/media", label: "Media Library (R2)", icon: ImageIcon },
];

export default function AdminCmsLayout({ children }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const isActive = (item) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-40 bg-white border-b border-gray-200 px-3 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="p-2 rounded-xl bg-gray-100 text-gray-700"
            aria-label="Open admin navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-sm text-gray-900 truncate">
            Traditional Alley CMS
          </span>
        </div>
        <Link
          href="/dashboard/orders"
          className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-gray-100 text-gray-700"
        >
          Analytics
        </Link>
      </header>

      {/* Backdrop */}
      {menuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky lg:top-0 lg:h-screen inset-y-0 left-0 z-50 w-72 bg-white border-r border-gray-200 flex flex-col transform transition-transform duration-200 ${
          menuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="p-4 border-b border-gray-200 flex items-center justify-between gap-2">
          <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full overflow-hidden border border-gray-200 bg-black shrink-0">
              <Image
                src="/talogo.png"
                alt="Traditional Alley"
                width={36}
                height={36}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-gray-900 truncate">
                Traditional Alley
              </div>
              <div className="text-[11px] font-medium text-red-700">
                Drizzle + R2 CMS
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-gray-500 hover:bg-gray-100"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? "bg-red-50 text-red-900 border border-red-200 font-semibold"
                    : "text-gray-700 hover:bg-gray-100 border border-transparent"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-red-700" : "text-gray-500"}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-gray-200 bg-gray-50 space-y-2">
          <Link
            href="/dashboard/orders"
            className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-medium text-gray-700 hover:border-red-200 hover:text-red-700"
          >
            <span className="flex items-center gap-2">
              <BarChart3 className="w-3.5 h-3.5" />
              Orders & Analytics
            </span>
          </Link>
          <Link
            href="/"
            target="_blank"
            className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-medium text-gray-700 hover:border-red-200 hover:text-red-700"
          >
            <span>View Live Store</span>
            <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
          </Link>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
        {children}
      </main>
    </div>
  );
}
