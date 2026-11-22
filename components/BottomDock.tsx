"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Inbox,
  Scissors,
  RectangleHorizontal,
  Users,
  Microscope,
  Receipt,
  ClipboardList,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { isRole, roleCanOpen, type Role } from "@/core/domain/foundation";

const dockItems = [
  { path: "/", icon: Home, label: "Home", short: "Home" },
  { path: "/acceptance", icon: Inbox, label: "Accessioning", short: "Cases" },
  { path: "/macro", icon: Scissors, label: "Macro", short: "Macro" },
  { path: "/micro", icon: RectangleHorizontal, label: "Lab", short: "Lab" },
  { path: "/coordinator", icon: Users, label: "Coord", short: "Coord" },
  { path: "/diagnosis", icon: Microscope, label: "Pathologist", short: "Path" },
  { path: "/billing", icon: Receipt, label: "Billing", short: "Bill" },
  { path: "/office", icon: ClipboardList, label: "Office", short: "Office" },
] as const;

function isActive(path: string, pathname: string): boolean {
  if (path === "/") return pathname === "/";
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function BottomDock() {
  const pathname = usePathname();
  const [role, setRole] = useState<Role | null>(null);

  useEffect(() => {
    if (pathname.startsWith("/login") || pathname.startsWith("/seed")) return;
    let ignore = false;
    fetch("/api/session")
      .then((response) => response.json())
      .then((body) => {
        if (ignore) return;
        const next = body.session?.role;
        setRole(typeof next === "string" && isRole(next) ? next : null);
      })
      .catch(() => {
        if (!ignore) setRole(null);
      });
    return () => {
      ignore = true;
    };
  }, [pathname]);

  if (pathname.startsWith("/login") || pathname.startsWith("/seed")) return null;

  return (
    <nav
      className="z-40 grid w-full min-w-0 shrink-0 grid-cols-8 border-t border-zinc-800 bg-zinc-950 px-0.5 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] print:hidden"
      aria-label="Role navigation"
    >
      {dockItems.map(({ path, icon: Icon, label, short }) => {
        const active = isActive(path, pathname);
        const allowed = role ? roleCanOpen(role, path) : path === "/";
        const itemClass = "flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 text-center";
        const caption = (
          <>
            <Icon className="size-5 shrink-0" />
            <span className="w-full truncate text-[9px] font-medium leading-none sm:hidden">{short}</span>
            <span className="hidden w-full truncate text-[11px] font-medium leading-none sm:inline">{label}</span>
          </>
        );
        if (!allowed) {
          return (
            <span
              key={path}
              title="Not for this role"
              aria-disabled="true"
              className={cn(itemClass, "cursor-not-allowed text-zinc-700")}
            >
              {caption}
            </span>
          );
        }
        return (
          <Link
            key={path}
            href={path}
            title={label}
            aria-current={active ? "page" : undefined}
            className={cn(
              itemClass,
              "text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100",
              active && "bg-blue-600 text-white hover:bg-blue-600 hover:text-white"
            )}
          >
            {caption}
          </Link>
        );
      })}
    </nav>
  );
}
