"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  UserPlus,
  CalendarCheck,
  Wallet,
  GraduationCap,
  Megaphone,
  Sparkles,
  Settings,
  Heart,
  UserCircle,
  Briefcase,
  Bus,
  BedDouble,
  BookOpen,
  Workflow,
  CalendarDays,
  Wrench,
  ClipboardList,
  LucideProps,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavItem, NavIconName } from "@/lib/nav-config";

// Icon registry — all icons resolved client-side from serializable string names
const ICON_MAP: Record<NavIconName, React.ComponentType<LucideProps>> = {
  LayoutDashboard,
  Users,
  UserPlus,
  CalendarCheck,
  Wallet,
  GraduationCap,
  Megaphone,
  Sparkles,
  Settings,
  Heart,
  UserCircle,
  Briefcase,
  Bus,
  BedDouble,
  BookOpen,
  Workflow,
  CalendarDays,
  Wrench,
  ClipboardList,
};

export function Sidebar({ items, institutionName }: { items: NavItem[]; institutionName: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  // Warm the primary routes in the background during idle time for instant tab switching
  useEffect(() => {
    const warmRoutes = () => {
      items.slice(0, 6).forEach((item) => {
        router.prefetch(item.href);
      });
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === "function") {
      const id = w.requestIdleCallback(warmRoutes);
      return () => w.cancelIdleCallback?.(id);
    }
    const t = setTimeout(warmRoutes, 400);
    return () => clearTimeout(t);
  }, [items, router]);

  return (
    <aside 
      className={cn(
        "hidden shrink-0 flex-col border-r border-slate-200 bg-white text-slate-800 md:flex transition-all duration-300",
        isCollapsed ? "w-16" : "w-64"
      )}
    >
      <div className="flex h-16 items-center gap-3 px-4 overflow-hidden pt-1">
        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-blue-600 text-white shadow-sm transition-all",
            isCollapsed && "size-8"
          )}
        >
          <GraduationCap className="size-5" />
        </div>
        {!isCollapsed && (
          <div className="min-w-0 flex-1 flex flex-col justify-center">
            <p className="truncate text-[17px] font-bold tracking-tight text-slate-900 leading-tight">
              EDUOS AI
            </p>
            <p className="truncate text-[10px] text-slate-500 font-medium">{institutionName}</p>
          </div>
        )}
      </div>

      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2 py-3 overflow-x-hidden [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-200 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-slate-300">
        {items.map((item) => {
          const effectivePath = pendingHref ?? pathname;
          const active = item.href === "/dashboard" ? effectivePath === item.href : effectivePath.startsWith(item.href);
          const isPending = pendingHref === item.href && pathname !== item.href;
          const Icon = ICON_MAP[item.icon];
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              onMouseEnter={() => router.prefetch(item.href)}
              onFocus={() => router.prefetch(item.href)}
              onClick={() => {
                if (pathname !== item.href) setPendingHref(item.href);
              }}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-100 active:scale-[0.98] cursor-pointer",
                active
                  ? "bg-gradient-to-r from-indigo-50 to-blue-50/80 text-indigo-700 font-semibold shadow-2xs ring-1 ring-indigo-100"
                  : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900",
                isPending && "opacity-80",
                isCollapsed && "justify-center px-0"
              )}
              title={isCollapsed ? item.label : undefined}
            >
              <Icon className={cn("size-4 shrink-0", isPending && "animate-pulse")} />
              {!isCollapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {!isCollapsed && (
        <div className="px-4 pb-4">
          <div className="bg-blue-50/50 rounded-xl p-4 flex flex-col gap-2 relative overflow-hidden">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-blue-100 rounded-full text-blue-700">
                <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M15.05 5A5 5 0 0 1 19 8.95M15.05 1A9 9 0 0 1 23 8.94m-1 7.98v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
              </div>
              <p className="text-sm font-bold text-blue-900">Need Help?</p>
            </div>
            <p className="text-xs text-blue-700/80">Get support from our team</p>
          </div>
        </div>
      )}

      <div className="border-t border-slate-100 px-3 py-3 flex items-center justify-between">
        {!isCollapsed && (
          <p className="truncate text-[10px] uppercase tracking-wider font-semibold text-slate-400 pl-1">Powered by EduOS</p>
        )}
        <button 
          onClick={() => setIsCollapsed(!isCollapsed)}
          className={cn(
            "p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors",
            isCollapsed && "mx-auto"
          )}
        >
          {isCollapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
        </button>
      </div>
    </aside>
  );
}
