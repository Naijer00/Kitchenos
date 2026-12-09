"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LayoutDashboard, Refrigerator, ShoppingCart, CookingPot, CalendarDays, Clock, ChartNoAxesCombined, Settings, Menu, X, Leaf } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory", icon: Refrigerator },
  { href: "/grocery", label: "Groceries", icon: ShoppingCart },
  { href: "/recipes", label: "Recipes", icon: CookingPot },
  { href: "/planner", label: "Meal Plan", icon: CalendarDays },
  { href: "/expiration", label: "Freshness", icon: Clock },
  { href: "/analytics", label: "Analytics", icon: ChartNoAxesCombined },
];

function NavLinks({ path, onPick }: { path: string; onPick?: () => void }) {
  return (
    <nav className="flex flex-col gap-1.5 px-4 py-4">
      {NAV.map((n) => {
        const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
        const Icon = n.icon;
        return (
          <Link key={n.href} href={n.href} onClick={onPick}
            className={cn("flex items-center gap-3 px-3.5 py-3 rounded-2xl text-[15px] font-medium transition-colors min-h-[48px]",
              active ? "bg-[#E7EEE6] text-[#344B3B]" : "text-[#6F726D] hover:bg-[#F1F0EB] hover:text-[#344B3B]")}>
            <Icon size={20} strokeWidth={1.8} className={active ? "text-[#41694E]" : "text-[#7A7D78]"} />
            <span>{n.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function ThemeButton() {
  const toggle = () => {
    const isDark = document.documentElement.classList.toggle("dark");
    localStorage.setItem("kos-theme", isDark ? "dark" : "light");
  };
  return (
    <button onClick={toggle} className="flex items-center gap-3 px-3.5 py-3 rounded-2xl text-[14px] text-[#6F726D] hover:bg-[#F1F0EB] w-full min-h-[48px]">
      <Settings size={18} />
      <span className="theme-light-label">Dark mode</span>
      <span className="theme-dark-label">Light mode</span>
    </button>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const now = new Date();
  const dateStr = now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long" });
  const timeStr = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="min-h-screen flex bg-[var(--bg)]">
      <aside className="hidden lg:flex lg:w-[250px] xl:w-[280px] lg:flex-col border-r border-[var(--border)] bg-[#FBFAF7] sticky top-0 h-screen">
        <div className="px-6 py-6 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#E7EEE6] text-[#41694E] flex items-center justify-center"><Leaf size={20} strokeWidth={1.8} /></div>
          <div>
            <div className="font-semibold tracking-tight text-[20px] text-[#344B3B]">KitchenOS</div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto"><NavLinks path={path} /></div>
        <div className="p-4 border-t border-[var(--border)] space-y-1">
          <Link href="/settings" className="flex items-center gap-3 px-3.5 py-3 rounded-2xl text-[14px] text-[#6F726D] hover:bg-[#F1F0EB] min-h-[48px]"><Settings size={18}/>Settings</Link>
          <ThemeButton />
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between px-5 md:px-8 h-[72px] border-b border-[var(--border)] bg-[rgba(246,245,239,0.92)] backdrop-blur">
          <div className="flex items-center gap-3">
            <button onClick={() => setOpen(!open)} className="lg:hidden p-2.5 -ml-2 rounded-xl hover:bg-[var(--bg-muted)]" aria-label="Menu">
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
            <div className="lg:hidden flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#E7EEE6] text-[#41694E] flex items-center justify-center"><Leaf size={16} /></div>
              <span className="font-semibold text-[#344B3B]">KitchenOS</span>
            </div>
            <div className="hidden lg:block text-[15px] text-[#777970]">Household kitchen</div>
          </div>
          <div className="flex items-center gap-4 md:gap-6">
            <div className="text-right">
              <div className="text-[14px] font-medium text-[#344B3B]">{dateStr}</div>
              <div className="text-[13px] text-[#777970]">{timeStr}</div>
            </div>
            <Link href="/settings" className="w-10 h-10 rounded-xl border border-[var(--border)] bg-white flex items-center justify-center text-[#6F726D] hover:bg-[var(--bg-muted)]" aria-label="Settings">
              <Settings size={18} />
            </Link>
          </div>
        </header>

        {open && (
          <div className="lg:hidden border-b border-[var(--border)] bg-[#FBFAF7]">
            <NavLinks path={path} onPick={() => setOpen(false)} />
            <div className="px-4 pb-4 space-y-1">
              <Link href="/settings" onClick={() => setOpen(false)} className="flex items-center gap-3 px-3.5 py-3 rounded-2xl text-[14px] text-[#6F726D] hover:bg-[#F1F0EB]"><Settings size={18}/>Settings</Link>
              <ThemeButton />
            </div>
          </div>
        )}

        <main className="flex-1 p-5 md:p-8 max-w-[1600px] w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
