import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";

// Link iz email pozivnice / reseta lozinke: /auth/confirm?token_hash=...&type=invite|recovery&next=/postavi-lozinku
export async function GET(request: NextRequest) {
  const u = request.nextUrl;
  const token_hash = u.searchParams.get("token_hash");
  const type = u.searchParams.get("type") as EmailOtpType | null;
  const next = u.searchParams.get("next") || "/postavi-lozinku";
  const dest = request.nextUrl.clone();
  dest.search = "";
  if (token_hash && type) {
    const sb = await supabaseServer();
    const { error } = await sb.auth.verifyOtp({ type, token_hash });
    if (!error) {
      dest.pathname = next.startsWith("/") ? next : "/postavi-lozinku";
      return NextResponse.redirect(dest);
    }
  }
  dest.pathname = "/prijava";
  dest.searchParams.set("greska", "Link je istekao ili je već iskorišćen. Zatražite novi.");
  return NextResponse.redirect(dest);
}
