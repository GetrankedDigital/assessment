import { NextResponse } from "next/server";
import { trenutniKorisnik } from "@/lib/supabase/server";
import { generisiOblast, generisiOpsti, GreskaAI, MODEL } from "@/lib/ai";
import { hashStanja, normalizuj } from "@/lib/obracun";
import { ocjenaOblasti, prazanZak, statusZak, ukupnaOcjena, type Zakljucak } from "@/lib/zakljucak";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

type Tijelo = { korak?: "pocetak" | "oblast" | "opsti"; oblast?: number };

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { sb, user, profil } = await trenutniKorisnik();
  if (!user || !profil) return NextResponse.json({ greska: "Niste prijavljeni." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as Tijelo;

  const { data: proc, error } = await sb.from("procjene").select("id,stanje").eq("id", id).maybeSingle();
  if (error || !proc) return NextResponse.json({ greska: "Procjena ne postoji ili nemate pristup." }, { status: 404 });
  const S = normalizuj(proc.stanje);

  const azurirajStatus = async () => {
    const { data } = await sb.from("zakljucci").select("podaci").eq("procjena_id", id).maybeSingle();
    const z = (data?.podaci || null) as Zakljucak | null;
    await sb.from("procjene").update({ zak_status: statusZak(z) }).eq("id", id);
    return z;
  };

  try {
    if (body.korak === "pocetak") {
      const z: Zakljucak = { ...prazanZak(), hash: hashStanja(S), generatedAt: new Date().toISOString(), generatedBy: user.id, model: MODEL };
      const { error: e } = await sb.from("zakljucci").upsert({ procjena_id: id, podaci: z, updated_by: user.id, updated_at: new Date().toISOString() });
      if (e) throw new GreskaAI(e.message, 500);
      await sb.from("procjene").update({ zak_status: "" }).eq("id", id);
      return NextResponse.json({ ok: true, zakljucak: z });
    }

    if (body.korak === "oblast") {
      const n = Number(body.oblast);
      if (!(n >= 1 && n <= 10)) return NextResponse.json({ greska: "Neispravna oblast." }, { status: 400 });
      const rez = await generisiOblast(S, n);
      const { error: e } = await sb.rpc("zak_set", { pid: id, putanja: ["oblasti", String(n)], vrijednost: rez });
      if (e) throw new GreskaAI(e.message, 500);
      await azurirajStatus();
      return NextResponse.json({ ok: true, oblast: rez });
    }

    if (body.korak === "opsti") {
      const { data } = await sb.from("zakljucci").select("podaci").eq("procjena_id", id).maybeSingle();
      const z = (data?.podaci || prazanZak()) as Zakljucak;
      const tekst = await generisiOpsti(S, z);
      const opsti = { tekst, at: new Date().toISOString() };
      const { error: e } = await sb.rpc("zak_set", { pid: id, putanja: ["opsti"], vrijednost: opsti });
      if (e) throw new GreskaAI(e.message, 500);
      const zz = await azurirajStatus();
      if (zz) {
        const og: (number | null)[] = [];
        for (let k = 1; k <= 10; k++) og.push(ocjenaOblasti(S, k, zz));
        await sb.from("zakljucak_verzije").insert({ procjena_id: id, podaci: zz, ukupna_ocjena: ukupnaOcjena(og), ocjene_oblasti: og, napomena: "generisano" });
      }
      return NextResponse.json({ ok: true, opsti });
    }
    return NextResponse.json({ greska: "Nepoznat korak." }, { status: 400 });
  } catch (e) {
    const g = e instanceof GreskaAI ? e : new GreskaAI(String(e));
    return NextResponse.json({ greska: g.message }, { status: g.status });
  }
}
