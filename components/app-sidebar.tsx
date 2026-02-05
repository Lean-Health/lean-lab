"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileCheck,
  Microscope,
  Scissors,
  Stethoscope,
  QrCode,
  Users,
} from "lucide-react";

import { cn } from "@/lib/utils";

const stations = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/acceptance", label: "Acceptance Station", icon: QrCode },
  { href: "/macro", label: "Macro Station", icon: Scissors },
  { href: "/micro", label: "Micro Station", icon: Microscope },
  { href: "/diagnosis", label: "Diagnostic Workstation", icon: Stethoscope },
  { href: "/coordinator", label: "Coordinator", icon: Users },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex h-full w-56 flex-col border-r border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex h-14 items-center border-b border-zinc-200 px-4 dark:border-zinc-800">
        <span className="font-semibold text-zinc-900 dark:text-zinc-50">
          Lean Lab
        </span>
      </div>
      <nav className="flex-1 space-y-0.5 p-2">
        {stations.map(({ href, label, icon: Icon }) => {
          const isActive =
            pathname === href ||
            (href !== "/" && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
              )}
            >
              <Icon className="size-4 shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
