import { createClient } from "@/lib/supabase/server";
import { safeRedirect } from "@/lib/utils/safe-redirect";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      const { data: profile } = await supabase
        .from("profiles").select("role, first_name, last_name, avatar_url").eq("id", data.user.id).maybeSingle();

      // Un compte Google complète le nom et la photo encore absents du profil.
      const meta = data.user.user_metadata as Record<string, string | undefined>;
      const [first, ...rest] = (meta.full_name ?? meta.name ?? "").split(" ");
      const updates = Object.fromEntries(Object.entries({
        first_name: profile?.first_name ? null : meta.given_name ?? first,
        last_name: profile?.last_name ? null : meta.family_name ?? rest.join(" "),
        avatar_url: profile?.avatar_url ? null : meta.avatar_url ?? meta.picture,
      }).filter(([, value]) => value));
      if (profile && Object.keys(updates).length) await supabase.from("profiles").update(updates).eq("id", data.user.id);

      if (next) return NextResponse.redirect(new URL(safeRedirect(next), origin));

      const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";
      return NextResponse.redirect(new URL(isAdmin ? "/admin/dashboard" : "/compte", origin));
    }
  }

  return NextResponse.redirect(new URL("/connexion?error=callback", origin));
}
