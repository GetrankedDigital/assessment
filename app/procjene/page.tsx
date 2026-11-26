import { redirect } from "next/navigation";
import Zaglavlje from "@/components/Zaglavlje";
import Lista from "@/components/Lista";
import { trenutniKorisnik } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const { sb, user, profil } = await trenutniKorisnik();
  if (!user) redirect("/prijava");
  if (!profil) {
    return (
      <>
        <Zaglavlje ime={user.email || ""} />
        <div className="wrap">
          <div className="banner err">Vaš nalog nije član tima. Obratite se administratoru.</div>
        </div>
      </>
    );
  }
  const { data, error } = await sb
    .from("procjene")
    .select("id,banka,objekat,datum,procjenitelj,progress,zak_status,created_by,updated_at")
    .order("updated_at", { ascending: false })
    .limit(500);
  return (
    <>
      <Zaglavlje ime={profil.ime || profil.email} admin={profil.uloga === "admin"} />
      <div className="wrap">
        {error && <div className="banner err">Greška baze: {error.message}</div>}
        <Lista pocetna={data || []} mojId={user.id} admin={profil.uloga === "admin"} />
      </div>
    </>
  );
}
