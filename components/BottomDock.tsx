"use client";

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

const dockItems = [
  { role: "home", icon: Home, label: "Home" },
  { role: "acceptance", icon: Inbox, label: "Accessioning" },
  { role: "macro", icon: Scissors, label: "Macro" },
  { role: "micro", icon: RectangleHorizontal, label: "Lab" },
  { role: "coordinator", icon: Users, label: "Coord" },
  { role: "pathologist", icon: Microscope, label: "Pathologist" },
  { role: "billing", icon: Receipt, label: "Billing" },
  { role: "office", icon: ClipboardList, label: "Office" },
] as const;

function isRoleActive(role: string, pathname: string): boolean {
  switch (role) {
    case "home":
      return pathname === "/";
    case "acceptance":
      return pathname.startsWith("/acceptance");
    case "macro":
      return pathname.startsWith("/macro");
    case "micro":
      return pathname.startsWith("/micro");
    case "coordinator":
      return pathname.startsWith("/coordinator");
    case "pathologist":
      return pathname.startsWith("/diagnosis");
    case "billing":
      return pathname.startsWith("/billing");
    case "office":
      return pathname.startsWith("/office");
    default:
      return false;
  }
}

export function BottomDock() {
  const pathname = usePathname();
  if (pathname.startsWith("/login") || pathname.startsWith("/seed")) return null;

  return (
    <nav
      className="grid shrink-0 grid-cols-8 border-t border-zinc-800 bg-zinc-950 px-1 py-1 print:hidden"
      aria-label="Role navigation"
    >
      {dockItems.map(({ role, icon: Icon, label }) => {
        const active = isRoleActive(role, pathname);
        const href = {
          home: "/",
          acceptance: "/acceptance",
          macro: "/macro",
          micro: "/micro",
          coordinator: "/coordinator",
          pathologist: "/diagnosis",
          billing: "/billing",
          office: "/office",
        }[role];

        return (
          <Link
            key={role}
            href={href}
            title={label}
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
