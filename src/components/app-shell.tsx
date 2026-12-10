"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { LayoutDashboard, Refrigerator, ShoppingCart, CookingPot, CalendarDays, Clock, ChartNoAxesCombined, Settings, Menu, X, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory", icon: Refrigerator },
  { href: "/grocery", label: "Groceries", icon: ShoppingCart },
  { href: "/recipes", label: "Recipes", icon: CookingPot },
  { href: "/planner", label: "Meal plan", icon: CalendarDays },
  { href: "/expiration", label: "Freshness", icon: Clock },
  { href: "/analytics", label: "Analytics", icon: ChartNoAxesCombined },
];

function NavLinks({ path, onPick }: { path: string; onPick?: () => void }) {
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map((n) => {
        const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
        const Icon = n.icon;
        return (
          <Link key={n.href} href={n.href} onClick={onPick} aria-current={active ? "page" : undefined}
            className={cn("flex items-center gap-3 px-3 py-3 rounded-2xl text-[17px] transition-colors min-h-[52px]",
              active ? "font-semibold text-[var(--fg)] bg-[var(--sage-soft)] md:bg-transparent" : "text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--bg-muted)]")}>
            <Icon size={22} strokeWidth={1.6} className={active ? "text-[var(--sage)]" : ""} />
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
    <button onClick={toggle} className="flex items-center gap-3 px-3 py-3 rounded-2xl text-[15px] text-[var(--fg-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--fg)] w-full min-h-[48px]">
      <Moon size={20} strokeWidth={1.6} className="theme-light-label" />
      <Sun size={20} strokeWidth={1.6} className="theme-dark-label" />
      <span className="theme-light-label">Dark mode</span>
      <span className="theme-dark-label">Light mode</span>
    </button>
  );
}

/** Today's date, re-read every minute so a wall-mounted tablet never shows yesterday. */
const subscribeMinute = (cb: () => void) => { const t = setInterval(cb, 60_000); return () => clearInterval(t); };
const formatToday = () => new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }).replace(/^(\w+) /, "$1, ");
function useToday() {
  return useSyncExternalStore(subscribeMinute, formatToday, () => "");
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const dateStr = useToday();

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <header className="sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur">
        <div className="flex items-center justify-between gap-4 px-5 md:px-8 h-[76px] md:h-[96px] max-w-[1600px] mx-auto">
          <div className="flex items-center gap-2">
            <button onClick={() => setOpen(!open)} className="md:hidden p-2.5 -ml-2 rounded-xl hover:bg-[var(--bg-muted)]" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>
              {open ? <X size={24} /> : <Menu size={24} />}
            </button>
            <Link href="/" className="font-semibold tracking-[-0.02em] text-[28px] md:text-[44px] leading-none text-[var(--sage-dark)]">KitchenOS</Link>
          </div>
          <div className="flex items-center gap-3 md:gap-4">
            <div className="hidden sm:block text-[15px] md:text-[18px] text-[var(--fg-muted)]" suppressHydrationWarning>{dateStr}</div>
            <Link href="/settings" className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--sage-dark)] hover:bg-[var(--bg-muted)]" aria-label="Settings">
              <Settings size={24} strokeWidth={1.7} />
            </Link>
          </div>
        </div>
        {open && (
          <div className="md:hidden border-y border-[var(--border)] bg-[var(--bg-card)] px-4 py-3">
            <NavLinks path={path} onPick={() => setOpen(false)} />
            <div className="mt-2 pt-2 border-t border-[var(--border)]"><ThemeButton /></div>
          </div>
        )}
      </header>

      <div className="flex max-w-[1600px] mx-auto">
        <aside className="hidden md:flex md:flex-col md:w-[200px] lg:w-[230px] shrink-0 sticky top-[96px] h-[calc(100vh-96px)] pl-5 pr-2 pb-6">
          <div className="flex-1 overflow-y-auto"><NavLinks path={path} /></div>
          <ThemeButton />
        </aside>
        <main className="flex-1 min-w-0 px-5 md:pl-4 md:pr-8 pb-28 md:pb-10 pt-2">
          {children}
        </main>
      </div>

      {/* Phones: bottom navigation with the most-used sections; the menu button has the rest. */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-card)]/95 backdrop-blur border-t border-[var(--border)] grid grid-cols-5 pb-[env(safe-area-inset-bottom)]">
        {NAV.filter((n) => ["/", "/inventory", "/grocery", "/recipes", "/expiration"].includes(n.href)).map((n) => {
          const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
          const Icon = n.icon;
          return (
            <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
              className={cn("flex flex-col items-center justify-center gap-1 h-[64px] text-[11px]", active ? "text-[var(--sage)] font-semibold" : "text-[var(--fg-muted)]")}>
              <Icon size={22} strokeWidth={1.6} />
              <span>{n.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
