"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

import {
  LayoutDashboard,
  Wallet,
  FileText,
  FileBox,
  FileKey,
  Database
} from "lucide-react";

const navItems = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: <LayoutDashboard className="w-5 h-5" />,
  },
  {
    label: "Saldo Awal",
    href: "/saldo-awal",
    icon: <Wallet className="w-5 h-5" />,
  },
  {
    label: "Laporan Cukai CK4C",
    href: "/production",
    icon: <FileText className="w-5 h-5" />,
  },
  {
    label: "CSCK 1 TIS 60 gram",
    href: "/reports/csck1/tis-60",
    icon: <FileBox className="w-5 h-5" />,
  },
  {
    label: "CSCK 1 TIS 75 gram",
    href: "/reports/csck1/tis-75",
    icon: <FileBox className="w-5 h-5" />,
  },
  {
    label: "CSCK 1 SKT",
    href: "/reports/csck1/skt",
    icon: <FileBox className="w-5 h-5" />,
  },
  {
    label: "CSCK 9 TIS 75 gram",
    href: "/reports/csck9/tis-75",
    icon: <FileText className="w-5 h-5" />,
  },
  {
    label: "CSCK 9 TIS 60 gram",
    href: "/reports/csck9/tis-60",
    icon: <FileText className="w-5 h-5" />,
  },
  {
    label: "CSCK 9 SKT",
    href: "/reports/csck9/skt",
    icon: <FileText className="w-5 h-5" />,
  },
  {
    label: "CSCK 3",
    href: "/reports/csck3",
    icon: <FileKey className="w-5 h-5" />,
  },
  {
    label: "Data Master",
    href: "#",
    icon: <Database className="w-5 h-5" />,
    children: [
      { label: "Data Merek", href: "/master/variants" },
      { label: "Data Perusahaan", href: "/settings" }
    ]
  }
];

interface SidebarProps {
  onClose?: () => void;
}

function Sidebar({ onClose }: SidebarProps) {
  const pathname = usePathname();
  const [expandedGroup, setExpandedGroup] = useState<string | null>(
    navItems.find((item) => item.children?.some((c) => pathname.startsWith(c.href)))?.label ?? null
  );

  async function handleSignOut() {
    await signOut();
    window.location.href = "/login";
  }

  return (
    <aside className="flex flex-col h-full w-64 bg-[hsl(var(--card))] border-r border-[hsl(var(--border))]">
      {/* Logo */}
      <div className="p-4 border-b border-[hsl(var(--border))]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-100 border border-blue-200 flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V19.5a2.25 2.25 0 002.25 2.25h.75" />
            </svg>
          </div>
          <div>
            <div className="font-bold text-sm text-gray-900">CKPro</div>
            <div className="text-xs text-[hsl(var(--muted-foreground))]">Sistem Cukai</div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map((item) => {
          const isActive = item.href !== "#" && pathname.startsWith(item.href);
          const isGroupActive = item.children?.some((c) => pathname.startsWith(c.href));

          if (item.children) {
            return (
              <div key={item.label}>
                <button
                  onClick={() => setExpandedGroup(expandedGroup === item.label ? null : item.label)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                    isGroupActive
                      ? "text-gray-900 bg-gray-100"
                      : "text-gray-500 hover:text-gray-900 hover:bg-gray-100"
                  )}
                  aria-expanded={expandedGroup === item.label}
                >
                  <span className={isGroupActive ? "text-blue-600" : ""}>{item.icon}</span>
                  <span className="flex-1 text-left">{item.label}</span>
                  <svg
                    className={cn("w-4 h-4 transition-transform", expandedGroup === item.label ? "rotate-90" : "")}
                    fill="none" viewBox="0 0 24 24" stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
                {expandedGroup === item.label && (
                  <div className="ml-4 mt-1 space-y-1 border-l border-gray-200 pl-3">
                    {item.children.map((child) => (
                      <Link
                        key={child.href}
                        href={child.href}
                        onClick={onClose}
                        className={cn(
                          "block px-3 py-1.5 rounded-lg text-sm transition-colors",
                          pathname.startsWith(child.href)
                            ? "text-blue-600 bg-blue-50"
                            : "text-gray-500 hover:text-gray-900 hover:bg-gray-100"
                        )}
                      >
                        {child.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                isActive
                  ? "text-gray-900 bg-gray-100"
                  : "text-gray-500 hover:text-gray-900 hover:bg-gray-100"
              )}
            >
              <span className={isActive ? "text-blue-600" : ""}>{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Sign out */}
      <div className="p-3 border-t border-[hsl(var(--border))]">
        <button
          id="signout-btn"
          onClick={handleSignOut}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm
                     text-[hsl(var(--muted-foreground))] hover:text-red-400 hover:bg-red-500/10
                     transition-colors"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          Keluar
        </button>
      </div>
    </aside>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-[hsl(var(--background))]">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      )}

      {/* Sidebar — desktop: always visible, mobile: slide-in */}
      <div
        className={cn(
          "fixed inset-y-0 left-0 z-40 transition-transform duration-300 lg:relative lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <Sidebar onClose={() => setSidebarOpen(false)} />
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile topbar */}
        <header className="lg:hidden flex items-center gap-3 px-4 py-3 border-b border-[hsl(var(--border))] bg-[hsl(var(--card))]">
          <button
            id="mobile-menu-btn"
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-lg hover:bg-[hsl(var(--secondary))] transition-colors"
            aria-label="Buka menu"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <span className="font-semibold text-sm">CKPro</span>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  );
}
