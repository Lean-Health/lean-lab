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
  { path: "/", icon: Home, label: "Home" },
  { path: "/acceptance", icon: Inbox, label: "Accessioning" },
  { path: "/macro", icon: Scissors, label: "Macro" },
  { path: "/micro", icon: RectangleHorizontal, label: "Lab" },
  { path: "/coordinator", icon: Users, label: "Coord" },
  { path: "/diagnosis", icon: Microscope, label: "Pathologist" },
  { path: "/billing", icon: Receipt, label: "Billing" },
  { path: "/office", icon: ClipboardList, label: "Office" },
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
      className="grid shrink-0 grid-cols-8 border-t border-zinc-800 bg-zinc-950 px-1 py-1 print:hidden"
      aria-label="Role navigation"
    >
      {dockItems.map(({ path, icon: Icon, label }) => {
        const active = isActive(path, pathname);
        const allowed = role ? roleCanOpen(role, path) : path === "/";
        if (!allowed) {
          return (
            <span
              key={path}
              title="Not for this role"
              aria-disabled="true"
              className="flex min-h-14 cursor-not-allowed flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-center text-[10px] font-medium leading-tight text-zinc-700 sm:text-[11px]"
            >
              <Icon className="size-5 shrink-0" />
              <span className="max-w-full">{label}</span>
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
              "flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-center text-[10px] font-medium leading-tight text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100 sm:text-[11px]",
              active && "bg-blue-600 text-white hover:bg-blue-600 hover:text-white"
            )}
          >
            <Icon className="size-5 shrink-0" />
            <span className="max-w-full">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
