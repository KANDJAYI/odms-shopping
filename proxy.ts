import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Ne s'exécute que sur les pages liées à un compte : la boutique publique
// est servie depuis le cache, sans aller-retour vers Supabase.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();
  const { pathname } = request.nextUrl;
  const isAuthPage = pathname === "/connexion" || pathname === "/inscription";

  // Les cookies de session rafraîchis doivent suivre la redirection.
  const redirectTo = (path: string, params?: Record<string, string>) => {
    const url = new URL(path, request.url);
    Object.entries(params ?? {}).forEach(([k, v]) => url.searchParams.set(k, v));
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  };

  if (!user && !isAuthPage) return redirectTo("/connexion", { redirect: pathname });
  if (!user) return response;

  const { data: profile } = await supabase.from("profiles").select("role, is_active").eq("id", user.id).maybeSingle();
  if (profile?.role === "customer" && profile.is_active === false) {
    await supabase.auth.signOut({ scope: "local" });
    return redirectTo("/connexion", { error: "bloque" });
  }
  if (isAuthPage) {
    const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";
    return redirectTo(isAdmin ? "/admin/dashboard" : "/compte");
  }
  return response;
}

export const config = {
  matcher: ["/compte/:path*", "/admin/:path*", "/connexion", "/inscription"],
};
