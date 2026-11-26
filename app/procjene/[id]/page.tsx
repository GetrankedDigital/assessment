import { notFound, redirect } from "next/navigation";
import Procjena from "@/components/Procjena";
import { trenutniKorisnik } from "@/lib/supabase/server";
import { normalizuj } from "@/lib/obracun";
import type { Zakljucak } from "@/lib/zakljucak";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, user, profil } = await trenutniKorisnik();
  if (!user) redirect("/prijava");
  if (!profil) redirect("/procjene");
  const [{ data: p }, { data: z }] = await Promise.all([
    sb.from("procjene").select("id,stanje,updated_at").eq("id", id).maybeSingle(),
    sb.from("zakljucci").select("podaci").eq("procjena_id", id).maybeSingle(),
  ]);
  if (!p) notFound();
  return (
    <Procjena
      id={p.id}
      pocetno={normalizuj(p.stanje)}
      updatedAt={p.updated_at}
      zakPocetni={(z?.podaci as Zakljucak) || null}
      mojId={user.id}
      ime={profil.ime || profil.email}
      admin={profil.uloga === "admin"}
    />
  );
}
