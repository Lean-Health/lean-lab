"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Home, LayoutDashboard, Microscope, List, User, Inbox, BarChart3, Search } from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_KEY_PATHOLOGIST = "currentPathologistName";

const STORAGE_KEY_MACRO = "lastMacroCaseId";
const STORAGE_KEY_MICRO = "lastMicroCaseId";
const STORAGE_KEY_DIAGNOSIS = "lastDiagnosisCaseId";

type ActiveRole = "acceptance" | "macro" | "micro" | "pathologist" | "coordinator" | null;

function inferRoleFromPathname(pathname: string): ActiveRole {
  if (pathname.startsWith("/acceptance")) return "acceptance";
  if (pathname.startsWith("/macro")) return "macro";
  if (pathname.startsWith("/micro")) return "micro";
  if (pathname.startsWith("/diagnosis") || pathname.startsWith("/pathologist"))
    return "pathologist";
  if (pathname.startsWith("/coordinator")) return "coordinator";
  return null;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function CoordinatorNavLinks({ pathname }: { pathname: string }) {
  const searchParams = useSearchParams();
  const view = searchParams?.get("view") || "desk";
  const linkBase =
    "flex h-10 w-10 items-center justify-center rounded-xl text-zinc-400 transition-all duration-200 hover:bg-zinc-100 hover:text-zinc-900";
  const activeLink =
    "bg-zinc-900 text-zinc-50 ring-2 ring-zinc-300/80 shadow-[0_0_12px_rgba(0,0,0,0.08)] hover:bg-zinc-900";

  return (
    <>
      <Link
        href="/coordinator"
        className={cn(
          linkBase,
          pathname === "/coordinator" && (view === "desk" || !view) && activeLink
        )}
        title="Assignment Desk"
      >
        <Inbox className="size-5" />
      </Link>
      <Link
        href="/coordinator?view=analytics"
        className={cn(
          linkBase,
          pathname === "/coordinator" && view === "analytics" && activeLink
        )}
        title="Analytics & KPIs"
      >
        <BarChart3 className="size-5" />
      </Link>
      <Link
        href="/coordinator?view=explorer"
        className={cn(
          linkBase,
          pathname === "/coordinator" && view === "explorer" && activeLink
        )}
        title="Case Explorer"
      >
        <Search className="size-5" />
      </Link>
    </>
  );
}

export function RoleBasedSidebar() {
  const pathname = usePathname();
  const activeRole = inferRoleFromPathname(pathname);
  const [lastMacroCaseId, setLastMacroCaseId] = useState<string | null>(null);
  const [lastMicroCaseId, setLastMicroCaseId] = useState<string | null>(null);
  const [lastDiagnosisCaseId, setLastDiagnosisCaseId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const readMacro = () => setLastMacroCaseId(localStorage.getItem(STORAGE_KEY_MACRO));
    const readMicro = () => setLastMicroCaseId(localStorage.getItem(STORAGE_KEY_MICRO));
    const readDiagnosis = () => {
      const id = localStorage.getItem(STORAGE_KEY_DIAGNOSIS) ?? localStorage.getItem("lastActiveCaseId");
      setLastDiagnosisCaseId(id);
    };
    const readUser = () => setUserName(localStorage.getItem(STORAGE_KEY_PATHOLOGIST));
    readMacro();
    readMicro();
    readDiagnosis();
    readUser();
    window.addEventListener("lastMacroCaseIdUpdated", readMacro);
    window.addEventListener("lastMicroCaseIdUpdated", readMicro);
    window.addEventListener("lastDiagnosisCaseIdUpdated", readDiagnosis);
    window.addEventListener("currentPathologistNameUpdated", readUser);
    window.addEventListener("storage", readUser);
    return () => {
      window.removeEventListener("lastMacroCaseIdUpdated", readMacro);
      window.removeEventListener("lastMicroCaseIdUpdated", readMicro);
      window.removeEventListener("lastDiagnosisCaseIdUpdated", readDiagnosis);
      window.removeEventListener("currentPathologistNameUpdated", readUser);
      window.removeEventListener("storage", readUser);
    };
  }, [pathname]);

  const linkBase =
    "flex h-10 w-10 items-center justify-center rounded-xl text-zinc-400 transition-all duration-200 hover:bg-zinc-100 hover:text-zinc-900";
  const activeLink =
    "bg-zinc-900 text-zinc-50 ring-2 ring-zinc-300/80 shadow-[0_0_12px_rgba(0,0,0,0.08)] hover:bg-zinc-900";

  return (
    <nav
      className="fixed inset-y-0 left-0 z-50 flex w-20 flex-col items-center justify-between border-r border-zinc-200 bg-white pb-6 pt-4 print:hidden"
      aria-label="Role navigation"
    >
      {/* Top: Home (first item) */}
      <Link
        href="/"
        className={cn(
          linkBase,
          pathname === "/" && activeLink
        )}
        title="Home"
      >
        <Home className="size-5" />
      </Link>

      {/* Role-specific links */}
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        {activeRole === "acceptance" ? (
          <Link
            href="/acceptance"
            className={cn(
              linkBase,
              pathname === "/acceptance" && activeLink
            )}
            title="Accessioning"
          >
            <LayoutDashboard className="size-5" />
          </Link>
        ) : activeRole === "macro" ? (
          <>
            <Link
              href="/macro"
              className={cn(
                linkBase,
                pathname === "/macro" && activeLink
              )}
              title="Macro Overview"
            >
              <LayoutDashboard className="size-5" />
            </Link>
            {lastMacroCaseId && (
              <Link
                href={`/macro/${lastMacroCaseId}`}
                className={cn(
                  linkBase,
                  pathname === `/macro/${lastMacroCaseId}` && activeLink
                )}
                title="Current Case"
              >
                <Microscope className="size-5" />
              </Link>
            )}
          </>
        ) : activeRole === "micro" ? (
          <>
            <Link
              href="/micro"
              className={cn(
                linkBase,
                pathname === "/micro" && activeLink
              )}
              title="Lab"
            >
              <List className="size-5" />
            </Link>
            {lastMicroCaseId && (
              <Link
                href={`/micro/${lastMicroCaseId}`}
                className={cn(
                  linkBase,
                  pathname === `/micro/${lastMicroCaseId}` && activeLink
                )}
                title="Current Case"
              >
                <Microscope className="size-5" />
              </Link>
            )}
          </>
        ) : activeRole === "pathologist" ? (
          <>
            <Link
              href="/diagnosis"
              className={cn(
                linkBase,
                pathname === "/diagnosis" && activeLink
              )}
              title="My Dashboard"
            >
              <LayoutDashboard className="size-5" />
            </Link>
            {lastDiagnosisCaseId && (
              <Link
                href={`/diagnosis/${lastDiagnosisCaseId}`}
                className={cn(
                  linkBase,
                  pathname === `/diagnosis/${lastDiagnosisCaseId}` && activeLink
                )}
                title="Current Cockpit"
              >
                <Microscope className="size-5" />
              </Link>
            )}
          </>
        ) : activeRole === "coordinator" ? (
          <CoordinatorNavLinks pathname={pathname} />
        ) : null}
      </div>

      {/* Bottom: User Profile */}
      <div className="flex flex-col items-center gap-2">
        {userName ? (
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-100 text-xs font-semibold text-zinc-700"
            title={userName}
          >
            {getInitials(userName)}
          </div>
        ) : (
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-dashed border-zinc-300 text-zinc-400"
            title="No user selected"
          >
            <User className="size-4" />
          </div>
        )}
      </div>
    </nav>
  );
}
