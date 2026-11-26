import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

/** Klijent u ime prijavljenog korisnika (poštuje RLS). */
export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // poziv iz Server Component-a – sesiju osvježava proxy
        }
      },
    },
  });
}

/** Administratorski klijent – SAMO na serveru, samo za pozivanje korisnika. */
export function supabaseAdmin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function trenutniKorisnik() {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) return { sb, user: null, profil: null };
  const { data: profil } = await sb.from("profiles").select("id,email,ime,uloga").eq("id", data.user.id).maybeSingle();
  return { sb, user: data.user, profil: profil as { id: string; email: string; ime: string; uloga: "admin" | "procjenitelj" } | null };
}
