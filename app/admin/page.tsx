import { redirect } from "next/navigation";
import Zaglavlje from "@/components/Zaglavlje";
import Korisnici from "@/components/Korisnici";
import { trenutniKorisnik } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const { sb, user, profil } = await trenutniKorisnik();
  if (!user) redirect("/prijava");
  if (!profil || profil.uloga !== "admin") redirect("/procjene");
  const { data } = await sb.from("profiles").select("id,email,ime,uloga,created_at").order("created_at");
  return (
    <>
      <Zaglavlje podnaslov="Korisnici i uloge" ime={profil.ime || profil.email} admin />
      <div className="wrap">
        <Korisnici pocetni={data || []} mojId={user.id} />
      </div>
    </>
  );
}
