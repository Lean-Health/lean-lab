import { NextResponse, type NextRequest } from "next/server";
import { isRole, roleCanOpen } from "@/core/domain/foundation";
import { openSession, SESSION_COOKIE } from "@/core/auth/session";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/demo-forms") ||
    pathname.startsWith("/demo-slides") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  const session = await openSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (pathname === "/login" || pathname.startsWith("/api/session") || pathname.startsWith("/api/lab") || pathname.startsWith("/api/delivery")) {
    if (session && pathname === "/login") {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  if (!session || !isRole(session.role)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  if (!roleCanOpen(session.role, pathname)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "This role cannot open that." }, { status: 403 });
    }
    const home = new URL(session.role === "technician" ? "/micro" : "/", request.url);
    home.searchParams.set("denied", "1");
    return NextResponse.redirect(home);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
