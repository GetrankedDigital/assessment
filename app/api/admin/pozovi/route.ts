import { NextResponse } from "next/server";
import { supabaseAdmin, trenutniKorisnik } from "@/lib/supabase/server";

// Admin poziva procjenitelja emailom ili ga kreira sa privremenom lozinkom.
export async function POST(req: Request) {
  const { profil } = await trenutniKorisnik();
  if (!profil || profil.uloga !== "admin") return NextResponse.json({ greska: "Samo admin može dodavati korisnike." }, { status: 403 });
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ greska: "Na serveru nije podešen SUPABASE_SERVICE_ROLE_KEY." }, { status: 500 });
  const body = (await req.json().catch(() => ({}))) as { email?: string; ime?: string; lozinka?: string };
  const email = String(body.email || "").trim().toLowerCase();
  const ime = String(body.ime || "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ greska: "Neispravan email." }, { status: 400 });
  const admin = supabaseAdmin();
  if (body.lozinka) {
    if (String(body.lozinka).length < 10) return NextResponse.json({ greska: "Lozinka mora imati najmanje 10 znakova." }, { status: 400 });
    const { error } = await admin.auth.admin.createUser({ email, password: String(body.lozinka), email_confirm: true, user_metadata: { ime } });
    if (error) return NextResponse.json({ greska: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, nacin: "lozinka" });
  }
  const site = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;
  const { error } = await admin.auth.admin.inviteUserByEmail(email, { data: { ime }, redirectTo: site + "/postavi-lozinku" });
  if (error) return NextResponse.json({ greska: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, nacin: "email" });
}

export async function PATCH(req: Request) {
  const { profil, sb } = await trenutniKorisnik();
  if (!profil || profil.uloga !== "admin") return NextResponse.json({ greska: "Samo admin." }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as { id?: string; uloga?: string };
  if (!body.id || !["admin", "procjenitelj"].includes(String(body.uloga))) return NextResponse.json({ greska: "Neispravan zahtjev." }, { status: 400 });
  if (body.id === profil.id) return NextResponse.json({ greska: "Ne možete mijenjati sopstvenu ulogu." }, { status: 400 });
  const { error } = await sb.from("profiles").update({ uloga: body.uloga }).eq("id", body.id);
  if (error) return NextResponse.json({ greska: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
