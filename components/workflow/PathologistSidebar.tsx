"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutGrid, FolderOpen, Search, User } from "lucide-react";

import { cn } from "@/lib/utils";

export function PathologistSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const isOnPathologistDashboard = pathname.startsWith("/pathologist");
  const isOnDiagnosis = pathname.startsWith("/diagnosis");

  const handleResumeCase = () => {
    const lastId = localStorage.getItem("lastActiveCaseId");
    if (lastId) {
      router.push("/diagnosis/" + lastId);
    } else {
      alert("Nessun caso recente trovato");
    }
  };

  return (
    <nav
      className="fixed inset-y-0 left-0 z-50 flex w-20 flex-col items-center justify-between border-r border-zinc-200 bg-white pb-6 pt-4"
      aria-label="Pathologist navigation"
    >
      {/* Top Logo / Home */}
      <Link
        href="/"
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-white text-xs font-semibold tracking-tight text-zinc-900 shadow-sm"
        title="Home"
      >
        LL
      </Link>

      {/* Middle Actions */}
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <Link
          href="/pathologist/dashboard"
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900",
            isOnPathologistDashboard &&
              "bg-zinc-900 text-zinc-50 shadow-sm hover:bg-zinc-900"
          )}
          title="Dashboard"
        >
          <LayoutGrid className="size-5" />
        </Link>

        <button
          type="button"
          onClick={handleResumeCase}
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900",
            isOnDiagnosis &&
              "bg-blue-600 text-white shadow-sm hover:bg-blue-600"
          )}
          title="My Case"
        >
          <FolderOpen className="size-5" />
        </button>

        <button
          type="button"
          className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
          title="Search"
        >
          <Search className="size-5" />
        </button>
      </div>

      {/* Bottom Avatar */}
      <button
        type="button"
        className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 shadow-sm"
        title="Pathologist"
      >
        <User className="size-5" />
      </button>
    </nav>
  );
}

