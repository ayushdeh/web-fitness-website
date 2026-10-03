"use client";

import { Award, Flag, Footprints, House, Megaphone, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { SnowCap } from "@/components/kit/glyphs";

const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/race", label: "Race", icon: Flag },
  { href: "/feed", label: "Feed", icon: Megaphone },
  { href: "/badges", label: "Badges", icon: Award },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Desktop: nav pills in the brand bar. */
export function NavPills() {
  const pathname = usePathname();
  return (
    <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
      {[...TABS, { href: "/rules", label: "Rules", icon: Flag }].map((tab) => {
        const active = isActive(pathname, tab.href);
        return (
          <Link key={tab.href} href={tab.href} aria-current={active ? "page" : undefined} className={`label rounded-full border-2 px-4 py-2 ${active ? "border-edge bg-arcade text-paper" : "border-transparent text-text hover:border-edge"}`}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Phones: the fixed tab bar, with the raised coin in the middle for logging steps. */
export function TabBar({ snow }: { snow: boolean }) {
  const pathname = usePathname();
  const tab = (t: (typeof TABS)[number]) => {
    const active = isActive(pathname, t.href);
    const Glyph = t.icon;
    return (
      <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className="flex min-h-14 flex-1 flex-col items-center justify-center gap-1">
        <span className={`flex h-8 w-8 items-center justify-center rounded-full border-2 ${active ? "border-edge bg-arcade text-paper" : "border-transparent text-text-2"}`}>
          <Glyph size={18} strokeWidth={2.5} aria-hidden="true" />
        </span>
        <span className={`label !text-[10px] ${active ? "text-text" : "text-text-2"}`}>{t.label}</span>
      </Link>
    );
  };
  const logActive = isActive(pathname, "/sync");
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t-[3px] border-edge bg-card pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Main">
      {snow && <SnowCap className="!-top-2 !h-4" />}
      <div className="mx-auto flex max-w-[560px] items-end px-2">
        {TABS.slice(0, 2).map(tab)}
        <Link href="/sync" aria-current={logActive ? "page" : undefined} className="flex flex-1 flex-col items-center gap-1 pb-[5px]">
          {/* Raised above the bar, and above the snow drift that sits on the bar's top edge. */}
          <span className="relative z-[3] -mt-6 flex h-[60px] w-[60px] items-center justify-center rounded-full border-[3px] border-ink bg-jackpot text-ink shadow-[0_4px_0_#17132a] active:translate-y-1 active:shadow-none">
            <Footprints size={26} strokeWidth={2.5} aria-hidden="true" />
          </span>
          <span className="label !text-[10px] text-text">Log</span>
        </Link>
        {TABS.slice(2).map(tab)}
      </div>
    </nav>
  );
}
