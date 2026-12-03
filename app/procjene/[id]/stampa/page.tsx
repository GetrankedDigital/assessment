import { notFound, redirect } from "next/navigation";
import { trenutniKorisnik } from "@/lib/supabase/server";
import { normalizuj } from "@/lib/obracun";
import type { Zakljucak } from "@/lib/zakljucak";
import Stampa from "@/components/Stampa";

export const dynamic = "force-dynamic";

// Samo izvještaj (zaključak) – ovu stranicu server otvara u Chrome-u i pretvara u PDF.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, user, profil } = await trenutniKorisnik();
  if (!user) redirect("/prijava");
  if (!profil) redirect("/procjene");
  const [{ data: p }, { data: z }] = await Promise.all([
    sb.from("procjene").select("id,stanje").eq("id", id).maybeSingle(),
    sb.from("zakljucci").select("podaci").eq("procjena_id", id).maybeSingle(),
  ]);
  if (!p) notFound();
  return <Stampa S={normalizuj(p.stanje)} zak={(z?.podaci as Zakljucak) || null} />;
}
