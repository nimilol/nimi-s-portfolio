// Runs before every /admin request: refreshes the login cookie and sends anyone
// who is not the admin email to /admin/login.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const OPEN = ["/admin/login", "/admin/reset"];

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isOpen = OPEN.includes(path);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  const admin = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  if (!url || !key || !admin) return isOpen ? NextResponse.next() : NextResponse.redirect(new URL("/admin/login", request.url));

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(list, headers) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  const isAdmin = data.user?.email?.toLowerCase() === admin;

  if (!isAdmin && !isOpen) return NextResponse.redirect(new URL("/admin/login", request.url));
  if (isAdmin && path === "/admin/login") return NextResponse.redirect(new URL("/admin", request.url));
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}

export const config = { matcher: ["/admin", "/admin/:path*"] };
