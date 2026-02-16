"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Inbox,
  Scissors,
  RectangleHorizontal,
  Users,
  Microscope,
  Receipt,
} from "lucide-react";
import { cn } from "@/lib/utils";

const dockItems = [
  { role: "acceptance", icon: Inbox, label: "Acceptance" },
  { role: "macro", icon: Scissors, label: "Macro" },
  { role: "micro", icon: RectangleHorizontal, label: "Micro" },
  { role: "coordinator", icon: Users, label: "Coord" },
  { role: "pathologist", icon: Microscope, label: "Pathologist" },
  { role: "billing", icon: Receipt, label: "Billing" },
] as const;

const VALID_ROLES = [
  "acceptance",
  "macro",
  "micro",
  "coordinator",
  "pathologist",
  "billing",
] as const;

function isRoleActive(
  role: string,
  pathname: string,
  searchRole: string | null
): boolean {
  // 1. If role param is present and valid, use it exclusively
  if (searchRole && VALID_ROLES.includes(searchRole as (typeof VALID_ROLES)[number])) {
    return role === searchRole;
  }

  // 2. Fallback: infer from pathname when no role param
  switch (role) {
    case "acceptance":
      return pathname === "/acceptance" || (pathname === "/dashboard" && searchRole === "acceptance");
    case "macro":
      return pathname === "/macro";
    case "micro":
      return pathname === "/micro" || pathname === "/";
    case "coordinator":
      return pathname === "/coordinator";
    case "pathologist":
      return (
        pathname.startsWith("/pathologist") ||
        pathname.startsWith("/diagnosis")
      );
    case "billing":
      return false;
    default:
      return false;
  }
}

export function BottomDock() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchRole = searchParams.get("role");

  return (
    <nav
      className="fixed bottom-6 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-white/10 bg-zinc-900/90 px-2 py-2 shadow-2xl backdrop-blur-2xl"
      aria-label="Role navigation"
    >
      {dockItems.map(({ role, icon: Icon, label }) => {
        const active = isRoleActive(role, pathname, searchRole);
        const href =
          role === "pathologist"
            ? "/pathologist/dashboard"
            : role === "acceptance"
              ? "/acceptance"
              : `/dashboard?role=${role}`;

        return (
          <Link
            key={role}
            href={href}
            className={cn(
              "group relative flex flex-col items-center gap-0.5 rounded-xl px-3 py-2 transition-transform duration-200 hover:scale-110",
              active
                ? "scale-110 bg-blue-500/30 text-white ring-2 ring-blue-400/60"
                : "text-zinc-300 hover:bg-white/10 hover:text-white"
            )}
            title={label}
          >
            <Icon className={cn("size-5", active && "drop-shadow-[0_0_6px_rgba(96,165,250,0.8)]")} />
            <span className="text-[10px] font-medium">{label}</span>
            {/* Tooltip on hover */}
            <span className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 rounded-md bg-zinc-800 px-2 py-1 text-xs text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100">
              {label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
